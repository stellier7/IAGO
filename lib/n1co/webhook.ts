import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export interface N1coWebhookEvent {
  type: string;
  subscriptionId: string | null;
  orderId: string | null;
  orderReference: string | null;
  description: string | null;
  metadata: Record<string, unknown>;
}

export interface SubscriptionWebhookDetails {
  kind: "confirm" | "payment" | "cancel";
  type: string;
  subscriptionId: string | null;
  orderId: string | null;
  orderReference: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  amountCents: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  cancellationReason: string | null;
  planKey: string | null;
  billingCycle: string | null;
  subscriptionLinkId: string | null;
}

export type WebhookAction =
  | { kind: "ignore"; type: string }
  | SubscriptionWebhookDetails;

export function signWebhookBody(secret: string, rawBody: string): string {
  return createHmac("sha256", secret).update(rawBody).digest("base64");
}

export function verifyWebhookSignature(
  secret: string,
  rawBody: string,
  header: string | null,
): boolean {
  if (!secret || !header) {
    return false;
  }
  const expected = Buffer.from(signWebhookBody(secret, rawBody));
  const received = Buffer.from(header.trim());
  if (expected.length !== received.length) {
    return false;
  }
  return timingSafeEqual(expected, received);
}

export function payloadHash(rawBody: string): string {
  return createHash("sha256").update(rawBody).digest("hex");
}

export function dedupKey(eventIdHeader: string | null, rawBody: string): string {
  const header = eventIdHeader?.trim();
  if (header) {
    return header;
  }
  return `hash:${payloadHash(rawBody)}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

export function usdToCents(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return null;
  }
  return Math.round(amount * 100);
}

function meta(metadata: Record<string, unknown>, key: string): string | null {
  return asString(metadata[key]);
}

export function parseWebhookEvent(value: unknown): N1coWebhookEvent | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const type = asString(record.type);
  if (!type) {
    return null;
  }
  const metadata = asRecord(record.metadata) ?? {};
  return {
    type,
    subscriptionId: asString(record.subscriptionId) ?? meta(metadata, "SubscriptionId"),
    orderId: asString(record.orderId) ?? meta(metadata, "OrderId"),
    orderReference: asString(record.orderReference) ?? meta(metadata, "OrderReference"),
    description: asString(record.description),
    metadata,
  };
}

function subscriptionDetails(
  kind: SubscriptionWebhookDetails["kind"],
  event: N1coWebhookEvent,
): SubscriptionWebhookDetails {
  const metadata = event.metadata;
  return {
    kind,
    type: event.type,
    subscriptionId: event.subscriptionId,
    orderId: event.orderId,
    orderReference: event.orderReference,
    customerName: meta(metadata, "BuyerName") ?? meta(metadata, "customerName"),
    customerEmail: meta(metadata, "BuyerEmail") ?? meta(metadata, "customerEmail"),
    customerPhone: meta(metadata, "BuyerPhone") ?? meta(metadata, "customerPhone"),
    amountCents: usdToCents(meta(metadata, "SubscriptionPrice")),
    periodStart: meta(metadata, "SubscriptionStartDate"),
    periodEnd: meta(metadata, "SubscriptionEndDate"),
    cancellationReason: meta(metadata, "CancellationReason"),
    planKey: meta(metadata, "planKey"),
    billingCycle: meta(metadata, "billingCycle"),
    subscriptionLinkId: meta(metadata, "SubscriptionLinkId"),
  };
}

export function classifyWebhook(event: N1coWebhookEvent): WebhookAction {
  switch (event.type) {
    case "SubscriptionConfirmation":
      return subscriptionDetails("confirm", event);
    case "SubscriptionPayment":
      return subscriptionDetails("payment", event);
    case "SubscriptionCancelled":
      return subscriptionDetails("cancel", event);
    default:
      return { kind: "ignore", type: event.type };
  }
}
