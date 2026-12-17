import { NextResponse } from "next/server";
import {
  isDatabaseConfigured,
  insertCheckoutSession,
  updateCheckoutSession,
} from "@/lib/db/billing";
import { requestOrigin } from "@/lib/http/origin";
import { resolveAdminLinkAccess } from "@/lib/n1co/access";
import { cleanEmail, cleanPersonName } from "@/lib/n1co/customer";
import { createSubscriptionLinkOrder, N1coApiError } from "@/lib/n1co/client";
import { isN1coConfigured } from "@/lib/n1co/config";
import { buildOrderMetadata } from "@/lib/n1co/payloads";
import { createOrderReference } from "@/lib/n1co/reference";
import { isAllowedN1coPaymentUrl } from "@/lib/n1co/urls";
import {
  PLAN_AMOUNTS,
  cycleNoun,
  formatUsd,
  readPlanSelection,
  readSubscriptionLinkId,
  recurringUsd,
  subscriptionLinkEnvName,
} from "@/lib/pricing/amounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LinkBody {
  planKey?: unknown;
  billingCycle?: unknown;
  customerName?: unknown;
  customerEmail?: unknown;
}

function whatsappText(input: {
  customerName: string;
  displayName: string;
  priceLabel: string;
  setupFee: string;
  url: string;
}): string {
  return [
    `Hola ${input.customerName}, te comparto el enlace para la suscripción ${input.displayName} (${input.priceLabel}).`,
    `Este enlace cobra solo la suscripción recurrente en n1co. El pago único de desarrollo (${input.setupFee}) se coordina aparte.`,
    input.url,
  ].join("\n\n");
}

export async function POST(request: Request): Promise<Response> {
  const access = resolveAdminLinkAccess({
    adminSecret: process.env.ADMIN_SECRET,
    n1coConfigured: isN1coConfigured(),
    authorizationHeader: request.headers.get("authorization"),
  });
  if (!access.ok) {
    const message =
      access.error === "admin_secret_required"
        ? "Configura ADMIN_SECRET antes de generar enlaces reales de n1co."
        : "La clave de administrador no coincide.";
    return NextResponse.json({ error: access.error, message }, { status: access.status });
  }

  let body: LinkBody;
  try {
    body = (await request.json()) as LinkBody;
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "El cuerpo de la solicitud no es JSON." },
      { status: 400 },
    );
  }

  const selection = readPlanSelection({
    plan: typeof body.planKey === "string" ? body.planKey : null,
    cycle: typeof body.billingCycle === "string" ? body.billingCycle : null,
  });
  if (!selection.ok) {
    return NextResponse.json({ error: "invalid_plan", message: selection.error }, { status: 400 });
  }
  const customerName = cleanPersonName(body.customerName);
  const customerEmail = cleanEmail(body.customerEmail);
  if (!customerName || !customerEmail) {
    return NextResponse.json(
      {
        error: "customer_required",
        message: "Escribe el nombre y el email del cliente.",
      },
      { status: 400 },
    );
  }

  const { planKey, billingCycle } = selection.selection;
  const plan = PLAN_AMOUNTS[planKey];
  const orderReference = createOrderReference();
  const origin = requestOrigin(request);
  const priceLabel = `${formatUsd(recurringUsd(plan, billingCycle))}/${cycleNoun(billingCycle)}`;
  const setupFee = formatUsd(plan.setupFeeUsd);

  if (access.mode === "preview") {
    const params = new URLSearchParams({
      plan: planKey,
      cycle: billingCycle,
      ref: orderReference,
      source: "custom_link",
      name: customerName,
      email: customerEmail,
    });
    const paymentLinkUrl = `${origin}/checkout/preview?${params.toString()}`;
    if (isDatabaseConfigured()) {
      try {
        await insertCheckoutSession({
          orderReference,
          planKey,
          billingCycle,
          source: "custom_link",
          customerName,
          customerEmail,
          customerPhone: null,
          paymentLinkUrl,
          subscriptionLinkId: null,
          n1coOrderId: null,
          status: "preview",
        });
      } catch (error) {
        console.error("[n1co] Failed to store preview custom link:", error);
        return NextResponse.json(
          { error: "database_unavailable", message: "No pudimos guardar el enlace." },
          { status: 503 },
        );
      }
    }
    const text = whatsappText({
      customerName,
      displayName: plan.displayName,
      priceLabel,
      setupFee,
      url: paymentLinkUrl,
    });
    return NextResponse.json({
      mode: "preview",
      orderReference,
      paymentLinkUrl,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
      whatsappText: text,
    });
  }

  const subscriptionLinkId = readSubscriptionLinkId(planKey, billingCycle);
  if (!subscriptionLinkId) {
    return NextResponse.json(
      {
        error: "missing_subscription_link",
        message: `Falta ${subscriptionLinkEnvName(planKey, billingCycle)}. Corre npm run n1co:setup-plans.`,
      },
      { status: 503 },
    );
  }

  if (isDatabaseConfigured()) {
    try {
      await insertCheckoutSession({
        orderReference,
        planKey,
        billingCycle,
        source: "custom_link",
        customerName,
        customerEmail,
        customerPhone: null,
        paymentLinkUrl: null,
        subscriptionLinkId: String(subscriptionLinkId),
        n1coOrderId: null,
        status: "pending",
      });
    } catch (error) {
      console.error("[n1co] Failed to store custom link session:", error);
      return NextResponse.json(
        { error: "database_unavailable", message: "No pudimos guardar el enlace." },
        { status: 503 },
      );
    }
  }

  try {
    const order = await createSubscriptionLinkOrder({
      subscriptionLinkId,
      orderReference,
      metadata: buildOrderMetadata({
        planKey,
        billingCycle,
        source: "custom_link",
        customerName,
        customerEmail,
        customerPhone: null,
      }),
    });
    if (!order.paymentLinkUrl || !isAllowedN1coPaymentUrl(order.paymentLinkUrl)) {
      throw new N1coApiError(502, "Custom link did not return an n1co payment URL.");
    }
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: order.paymentLinkUrl,
        n1coOrderId: order.orderId === null ? null : String(order.orderId),
        status: "pending",
      });
    }
    const text = whatsappText({
      customerName,
      displayName: plan.displayName,
      priceLabel,
      setupFee,
      url: order.paymentLinkUrl,
    });
    return NextResponse.json({
      mode: "live",
      orderReference: order.orderReference ?? orderReference,
      paymentLinkUrl: order.paymentLinkUrl,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
      whatsappText: text,
    });
  } catch (error) {
    console.error("[n1co] Custom link failed:", error instanceof N1coApiError ? error.detail : error);
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: null,
        n1coOrderId: null,
        status: "failed",
      }).catch((updateError) => {
        console.error("[n1co] Failed to mark custom link session failed:", updateError);
      });
    }
    return NextResponse.json(
      {
        error: "n1co_request_failed",
        message: "n1co no pudo crear el enlace. Revisa las credenciales y el id del plan.",
      },
      { status: 502 },
    );
  }
}
