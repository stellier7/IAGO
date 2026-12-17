import { NextResponse } from "next/server";
import { isDatabaseConfigured, insertCheckoutSession, updateCheckoutSession } from "@/lib/db/billing";
import { requestOrigin } from "@/lib/http/origin";
import { cleanEmail, cleanPersonName, cleanPhone } from "@/lib/n1co/customer";
import { createSubscriptionLinkOrder, N1coApiError } from "@/lib/n1co/client";
import { billingModeFromEnv } from "@/lib/n1co/config";
import { buildOrderMetadata } from "@/lib/n1co/payloads";
import { createOrderReference } from "@/lib/n1co/reference";
import { isAllowedN1coPaymentUrl } from "@/lib/n1co/urls";
import {
  PLAN_AMOUNTS,
  readPlanSelection,
  readSubscriptionLinkId,
  subscriptionLinkEnvName,
} from "@/lib/pricing/amounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CheckoutBody {
  planKey?: unknown;
  billingCycle?: unknown;
  customerName?: unknown;
  customerEmail?: unknown;
  customerPhone?: unknown;
}

function previewPath(input: {
  planKey: string;
  billingCycle: string;
  orderReference: string;
  customerName: string | null;
  customerEmail: string | null;
}): string {
  const params = new URLSearchParams({
    plan: input.planKey,
    cycle: input.billingCycle,
    ref: input.orderReference,
    source: "self_serve",
  });
  if (input.customerName) {
    params.set("name", input.customerName);
  }
  if (input.customerEmail) {
    params.set("email", input.customerEmail);
  }
  return `/checkout/preview?${params.toString()}`;
}

export async function POST(request: Request): Promise<Response> {
  let body: CheckoutBody;
  try {
    body = (await request.json()) as CheckoutBody;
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
  const customerPhone = cleanPhone(body.customerPhone);
  if (body.customerEmail && !customerEmail) {
    return NextResponse.json(
      { error: "invalid_email", message: "El email no parece válido." },
      { status: 400 },
    );
  }

  const { planKey, billingCycle } = selection.selection;
  const mode = billingModeFromEnv();
  const orderReference = createOrderReference();
  const origin = requestOrigin(request);

  if (mode === "preview") {
    const path = previewPath({
      planKey,
      billingCycle,
      orderReference,
      customerName,
      customerEmail,
    });
    const paymentLinkUrl = `${origin}${path}`;
    if (isDatabaseConfigured()) {
      try {
        await insertCheckoutSession({
          orderReference,
          planKey,
          billingCycle,
          source: "self_serve",
          customerName,
          customerEmail,
          customerPhone,
          paymentLinkUrl,
          subscriptionLinkId: null,
          n1coOrderId: null,
          status: "preview",
        });
      } catch (error) {
        console.error("[n1co] Failed to store preview checkout session:", error);
        return NextResponse.json(
          { error: "database_unavailable", message: "No pudimos guardar la sesión de checkout." },
          { status: 503 },
        );
      }
    }
    return NextResponse.json({ mode, orderReference, paymentLinkUrl, planKey, billingCycle });
  }

  if (!customerName || !customerEmail) {
    return NextResponse.json(
      {
        error: "customer_required",
        message: "Necesitamos tu nombre y email para abrir la suscripción en n1co.",
      },
      { status: 400 },
    );
  }

  const subscriptionLinkId = readSubscriptionLinkId(planKey, billingCycle);
  if (!subscriptionLinkId) {
    const envName = subscriptionLinkEnvName(planKey, billingCycle);
    return NextResponse.json(
      {
        error: "missing_subscription_link",
        message: `Falta ${envName}. Corre npm run n1co:setup-plans y pega el id en Vercel.`,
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
        source: "self_serve",
        customerName,
        customerEmail,
        customerPhone,
        paymentLinkUrl: null,
        subscriptionLinkId: String(subscriptionLinkId),
        n1coOrderId: null,
        status: "pending",
      });
    } catch (error) {
      console.error("[n1co] Failed to store checkout session:", error);
      return NextResponse.json(
        { error: "database_unavailable", message: "No pudimos guardar la sesión de checkout." },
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
        source: "self_serve",
        customerName,
        customerEmail,
        customerPhone,
      }),
    });
    if (!order.paymentLinkUrl || !isAllowedN1coPaymentUrl(order.paymentLinkUrl)) {
      throw new N1coApiError(502, "Subscription order did not return an n1co payment URL.");
    }
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: order.paymentLinkUrl,
        n1coOrderId: order.orderId === null ? null : String(order.orderId),
        status: "pending",
      });
    }
    return NextResponse.json({
      mode,
      orderReference: order.orderReference ?? orderReference,
      paymentLinkUrl: order.paymentLinkUrl,
      planKey,
      billingCycle,
      setupFeeUsd: PLAN_AMOUNTS[planKey].setupFeeUsd,
    });
  } catch (error) {
    console.error("[n1co] Checkout order failed:", error instanceof N1coApiError ? error.detail : error);
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: null,
        n1coOrderId: null,
        status: "failed",
      }).catch((updateError) => {
        console.error("[n1co] Failed to mark checkout session failed:", updateError);
      });
    }
    return NextResponse.json(
      {
        error: "n1co_request_failed",
        message: "n1co no pudo abrir el checkout. Intenta de nuevo en unos minutos.",
      },
      { status: 502 },
    );
  }
}
