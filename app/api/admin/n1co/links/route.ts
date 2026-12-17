import { NextResponse } from "next/server";
import {
  isDatabaseConfigured,
  insertCheckoutSession,
  updateCheckoutSession,
} from "@/lib/db/billing";
import { requestOrigin } from "@/lib/http/origin";
import { resolveAdminLinkAccess } from "@/lib/n1co/access";
import {
  createCustomSubscriptionOrder,
  createOneTimePaymentLink,
  createSubscriptionLinkOrder,
  N1coApiError,
} from "@/lib/n1co/client";
import { isCheckoutApiConfigured, isN1coConfigured, readLocationId } from "@/lib/n1co/config";
import { parseAdminLinkRequest, type AdminLinkSpec, type AdminOneTimeSpec, type AdminSubscriptionSpec } from "@/lib/n1co/link-request";
import {
  buildWhatsappMessage,
  linkDeliveryMode,
  previewCheckoutUrl,
  whatsappShareUrl,
  type IssuedLink,
} from "@/lib/n1co/messages";
import { buildOrderMetadata } from "@/lib/n1co/payloads";
import { createOrderReference } from "@/lib/n1co/reference";
import { isAllowedN1coPaymentUrl } from "@/lib/n1co/urls";
import {
  cycleNoun,
  formatPayPreview,
  n1coCycleType,
  readSubscriptionLinkId,
  SUBSCRIPTION_TERMS,
  subscriptionLinkEnvName,
  type BillingCycle,
} from "@/lib/pricing/amounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function amountLabel(amountUsd: number, cycle: BillingCycle | null): string {
  const preview = formatPayPreview(amountUsd);
  if (!cycle) {
    return preview;
  }
  return `${preview} / ${cycleNoun(cycle)}`;
}

function metadataFor(
  spec: AdminLinkSpec,
  planKey: string,
  billingCycle: string,
  charge: "recurring" | "one_time",
): Array<{ name: string; value: string }> {
  return [
    ...buildOrderMetadata({
      planKey,
      billingCycle,
      source: "custom_link",
      customerName: spec.customerName,
      customerEmail: spec.customerEmail,
      customerPhone: null,
    }),
    { name: "charge", value: charge },
    ...(spec.description ? [{ name: "description", value: spec.description }] : []),
  ];
}

function returnUrls(origin: string): { successUrl: string; cancelUrl: string } {
  return {
    successUrl: process.env.N1CO_SUCCESS_URL?.trim() || `${origin}/welcome`,
    cancelUrl: process.env.N1CO_CANCEL_URL?.trim() || `${origin}/pricing`,
  };
}

async function storeSession(input: {
  orderReference: string;
  planKey: string;
  billingCycle: string;
  customerName: string;
  customerEmail: string;
  paymentLinkUrl: string | null;
  subscriptionLinkId: string | null;
  n1coOrderId: string | null;
  status: string;
}): Promise<void> {
  if (!isDatabaseConfigured()) {
    return;
  }
  await insertCheckoutSession({
    orderReference: input.orderReference,
    planKey: input.planKey,
    billingCycle: input.billingCycle,
    source: "custom_link",
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: null,
    paymentLinkUrl: input.paymentLinkUrl,
    subscriptionLinkId: input.subscriptionLinkId,
    n1coOrderId: input.n1coOrderId,
    status: input.status,
  });
}

export async function POST(request: Request): Promise<Response> {
  const v3 = isN1coConfigured();
  const checkoutApi = isCheckoutApiConfigured();
  const access = resolveAdminLinkAccess({
    adminSecret: process.env.ADMIN_SECRET,
    n1coConfigured: v3,
    checkoutApiConfigured: checkoutApi,
    authorizationHeader: request.headers.get("authorization"),
  });
  if (!access.ok) {
    const message =
      access.error === "admin_secret_required"
        ? "Configura ADMIN_SECRET antes de generar enlaces reales de n1co."
        : "La clave de administrador no coincide.";
    return NextResponse.json({ error: access.error, message }, { status: access.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "El cuerpo de la solicitud no es JSON." },
      { status: 400 },
    );
  }

  const parsed = parseAdminLinkRequest(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: "invalid_request", message: parsed.error }, { status: 400 });
  }

  const spec = parsed.spec;
  const origin = requestOrigin(request);
  const delivery = linkDeliveryMode({ kind: spec.kind, v3, checkoutApi });
  const subscriptionRef = createOrderReference();
  const oneTimeRef = spec.kind === "onetime" ? createOrderReference() : `${subscriptionRef}_setup`;

  try {
    const links =
      delivery === "preview"
        ? await issuePreviewLinks(spec, origin, subscriptionRef, oneTimeRef)
        : await issueLiveLinks(spec, origin, subscriptionRef, oneTimeRef);
    const whatsappText = buildWhatsappMessage({
      customerName: spec.customerName,
      kind: spec.kind,
      links,
    });
    const primary = links[0];
    if (!primary) {
      throw new Error("No links were issued.");
    }
    return NextResponse.json({
      mode: delivery,
      kind: spec.kind,
      orderReference: primary.orderReference,
      paymentLinkUrl: primary.url,
      links,
      whatsappText,
      whatsappUrl: whatsappShareUrl(whatsappText),
    });
  } catch (error) {
    const message =
      error instanceof LinkRequestError
        ? error.message
        : "n1co no pudo crear el enlace. Revisa las credenciales y vuelve a intentar.";
    const status = error instanceof LinkRequestError ? error.status : 502;
    console.error("[n1co] Admin link failed:", error instanceof N1coApiError ? error.detail : error);
    return NextResponse.json({ error: "n1co_request_failed", message }, { status });
  }
}

class LinkRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function issuePreviewLinks(
  spec: AdminLinkSpec,
  origin: string,
  subscriptionRef: string,
  oneTimeRef: string,
): Promise<IssuedLink[]> {
  const links: IssuedLink[] = [];
  if (spec.oneTime) {
    links.push(
      await previewLink(spec, origin, spec.oneTime, oneTimeRef, "one_time", "none"),
    );
  }
  if (spec.subscription) {
    links.push(
      await previewSubscriptionLink(
        spec,
        origin,
        spec.subscription,
        subscriptionRef,
        spec.kind === "subscription" && !spec.custom ? "setup_separate" : "none",
      ),
    );
  }
  return links;
}

async function previewLink(
  spec: AdminLinkSpec,
  origin: string,
  item: AdminOneTimeSpec,
  orderReference: string,
  charge: "one_time",
  note: "setup_separate" | "none",
): Promise<IssuedLink> {
  const url = previewCheckoutUrl(origin, {
    charge,
    title: item.title,
    amountUsd: item.amountUsd,
    cycle: null,
    planKey: item.planKey,
    custom: spec.custom,
    note,
    orderReference,
    customerName: spec.customerName,
    customerEmail: spec.customerEmail,
  });
  await storeSession({
    orderReference,
    planKey: item.planKey,
    billingCycle: "once",
    customerName: spec.customerName,
    customerEmail: spec.customerEmail,
    paymentLinkUrl: url,
    subscriptionLinkId: null,
    n1coOrderId: null,
    status: "preview",
  }).catch((error) => {
    console.error("[n1co] Failed to store preview link:", error);
    throw new LinkRequestError(503, "No pudimos guardar el enlace.");
  });
  return {
    role: item.role,
    label: item.title,
    url,
    amountLabel: amountLabel(item.amountUsd, null),
    charge,
    orderReference,
  };
}

async function previewSubscriptionLink(
  spec: AdminLinkSpec,
  origin: string,
  item: AdminSubscriptionSpec,
  orderReference: string,
  note: "setup_separate" | "none",
): Promise<IssuedLink> {
  const url = previewCheckoutUrl(origin, {
    charge: "recurring",
    title: item.title,
    amountUsd: item.amountUsd,
    cycle: item.billingCycle,
    planKey: item.planKey,
    custom: spec.custom,
    note,
    orderReference,
    customerName: spec.customerName,
    customerEmail: spec.customerEmail,
  });
  await storeSession({
    orderReference,
    planKey: item.planKey,
    billingCycle: item.billingCycle,
    customerName: spec.customerName,
    customerEmail: spec.customerEmail,
    paymentLinkUrl: url,
    subscriptionLinkId: null,
    n1coOrderId: null,
    status: "preview",
  }).catch((error) => {
    console.error("[n1co] Failed to store preview subscription link:", error);
    throw new LinkRequestError(503, "No pudimos guardar el enlace.");
  });
  return {
    role: "subscription",
    label: item.title,
    url,
    amountLabel: amountLabel(item.amountUsd, item.billingCycle),
    charge: "recurring",
    orderReference,
  };
}

async function issueLiveLinks(
  spec: AdminLinkSpec,
  origin: string,
  subscriptionRef: string,
  oneTimeRef: string,
): Promise<IssuedLink[]> {
  const links: IssuedLink[] = [];
  if (spec.oneTime) {
    links.push(await liveOneTimeLink(spec, origin, spec.oneTime, oneTimeRef));
  }
  if (spec.subscription) {
    links.push(await liveSubscriptionLink(spec, origin, spec.subscription, subscriptionRef));
  }
  return links;
}

async function liveOneTimeLink(
  spec: AdminLinkSpec,
  origin: string,
  item: AdminOneTimeSpec,
  orderReference: string,
): Promise<IssuedLink> {
  const urls = returnUrls(origin);
  const description =
    spec.description ??
    `${item.title}. Pago único. No incluye una suscripción recurrente.`;
  await storeSession({
    orderReference,
    planKey: item.planKey,
    billingCycle: "once",
    customerName: spec.customerName,
    customerEmail: spec.customerEmail,
    paymentLinkUrl: null,
    subscriptionLinkId: null,
    n1coOrderId: null,
    status: "pending",
  }).catch((error) => {
    console.error("[n1co] Failed to store one-time session:", error);
    throw new LinkRequestError(503, "No pudimos guardar el enlace.");
  });
  try {
    const created = await createOneTimePaymentLink({
      orderReference,
      name: item.title,
      description,
      amount: item.amountUsd,
      successUrl: urls.successUrl,
      cancelUrl: urls.cancelUrl,
      locationCode: process.env.N1CO_LOCATION_CODE,
      metadata: metadataFor(spec, item.planKey, "once", "one_time"),
    });
    if (!isAllowedN1coPaymentUrl(created.url)) {
      throw new N1coApiError(502, "One-time link did not return an n1co payment URL.");
    }
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: created.url,
        n1coOrderId: created.orderId,
        status: "pending",
      });
    }
    return {
      role: item.role,
      label: item.title,
      url: created.url,
      amountLabel: amountLabel(item.amountUsd, null),
      charge: "one_time",
      orderReference,
    };
  } catch (error) {
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: null,
        n1coOrderId: null,
        status: "failed",
      }).catch(() => undefined);
    }
    throw error;
  }
}

async function liveSubscriptionLink(
  spec: AdminLinkSpec,
  origin: string,
  item: AdminSubscriptionSpec,
  orderReference: string,
): Promise<IssuedLink> {
  const urls = returnUrls(origin);
  const description =
    spec.description ??
    `Suscripción ${item.title}. El pago único de desarrollo no está incluido.`;
  const useCatalog = !spec.custom;
  const catalogLinkId = useCatalog ? readSubscriptionLinkId(item.planKey, item.billingCycle) : null;
  if (useCatalog && !catalogLinkId) {
    throw new LinkRequestError(
      503,
      `Falta ${subscriptionLinkEnvName(item.planKey, item.billingCycle)}. Corre npm run n1co:setup-plans.`,
    );
  }
  const locationId = useCatalog ? null : readLocationId();
  if (!useCatalog && !locationId) {
    throw new LinkRequestError(
      503,
      "Falta N1CO_LOCATION_ID para crear una suscripción con precio personalizado.",
    );
  }

  await storeSession({
    orderReference,
    planKey: item.planKey,
    billingCycle: item.billingCycle,
    customerName: spec.customerName,
    customerEmail: spec.customerEmail,
    paymentLinkUrl: null,
    subscriptionLinkId: catalogLinkId ? String(catalogLinkId) : null,
    n1coOrderId: null,
    status: "pending",
  }).catch((error) => {
    console.error("[n1co] Failed to store subscription session:", error);
    throw new LinkRequestError(503, "No pudimos guardar el enlace.");
  });

  try {
    const metadata = metadataFor(spec, item.planKey, item.billingCycle, "recurring");
    const order = useCatalog
      ? await createSubscriptionLinkOrder({
          subscriptionLinkId: catalogLinkId as number,
          orderReference,
          metadata,
        })
      : (
          await createCustomSubscriptionOrder({
            name: item.title,
            description,
            amount: item.amountUsd,
            billingCycleType: n1coCycleType(item.billingCycle),
            locationId: locationId as number,
            successUrl: urls.successUrl,
            cancelUrl: urls.cancelUrl,
            termsAndConditions: SUBSCRIPTION_TERMS,
            orderReference,
            metadata,
          })
        ).order;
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
    return {
      role: "subscription",
      label: item.title,
      url: order.paymentLinkUrl,
      amountLabel: amountLabel(item.amountUsd, item.billingCycle),
      charge: "recurring",
      orderReference: order.orderReference ?? orderReference,
    };
  } catch (error) {
    if (isDatabaseConfigured()) {
      await updateCheckoutSession({
        orderReference,
        paymentLinkUrl: null,
        n1coOrderId: null,
        status: "failed",
      }).catch(() => undefined);
    }
    if (error instanceof LinkRequestError) {
      throw error;
    }
    throw error;
  }
}
