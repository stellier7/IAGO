import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { getSql, isDatabaseConfigured, sql } from "@/lib/db/client";
import { isBillingCycle, isPlanKey } from "@/lib/pricing/amounts";
import type { SubscriptionWebhookDetails } from "@/lib/n1co/webhook";

const PLACEHOLDER_EMAIL_DOMAIN = "placeholder.iagodigital.invalid";

export { isDatabaseConfigured };

export interface CheckoutSessionInput {
  orderReference: string;
  planKey: string;
  billingCycle: string;
  source: "self_serve" | "custom_link";
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  paymentLinkUrl: string | null;
  subscriptionLinkId: string | null;
  n1coOrderId: string | null;
  status: string;
}

export async function insertCheckoutSession(input: CheckoutSessionInput): Promise<void> {
  await sql`
    INSERT INTO checkout_sessions (
      id,
      order_reference,
      plan_key,
      billing_cycle,
      source,
      customer_name,
      customer_email,
      customer_phone,
      payment_link_url,
      subscription_link_id,
      n1co_order_id,
      status,
      updated_at
    )
    VALUES (
      ${randomUUID()},
      ${input.orderReference},
      ${input.planKey},
      ${input.billingCycle},
      ${input.source},
      ${input.customerName},
      ${input.customerEmail},
      ${input.customerPhone},
      ${input.paymentLinkUrl},
      ${input.subscriptionLinkId},
      ${input.n1coOrderId},
      ${input.status},
      NOW()
    )
  `;
}

export async function updateCheckoutSession(input: {
  orderReference: string;
  paymentLinkUrl: string | null;
  n1coOrderId: string | null;
  status: string;
}): Promise<void> {
  await sql`
    UPDATE checkout_sessions
    SET
      payment_link_url = COALESCE(${input.paymentLinkUrl}, payment_link_url),
      n1co_order_id = COALESCE(${input.n1coOrderId}, n1co_order_id),
      status = ${input.status},
      updated_at = NOW()
    WHERE order_reference = ${input.orderReference}
  `;
}

interface CheckoutLookup {
  id: string;
  plan_key: string;
  billing_cycle: string;
  status: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
}

async function findCheckout(orderReference: string | null): Promise<CheckoutLookup | null> {
  if (!orderReference) {
    return null;
  }
  const rows = await sql`
    SELECT
      id,
      plan_key,
      billing_cycle,
      status,
      customer_name,
      customer_email,
      customer_phone
    FROM checkout_sessions
    WHERE order_reference = ${orderReference}
    LIMIT 1
  `;
  return (rows[0] as CheckoutLookup | undefined) ?? null;
}

function parseTimestamp(value: string | null): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function clip(value: string | null, max: number): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, max);
}

async function upsertCustomer(input: {
  email: string;
  name: string | null;
  phone: string | null;
}): Promise<string> {
  const email = input.email.trim().toLowerCase();
  const rows = await sql`
    INSERT INTO customers (id, email, email_normalized, name, phone, updated_at)
    VALUES (
      ${randomUUID()},
      ${email},
      ${email},
      ${input.name},
      ${input.phone},
      NOW()
    )
    ON CONFLICT (email_normalized) DO UPDATE SET
      name = COALESCE(EXCLUDED.name, customers.name),
      phone = COALESCE(EXCLUDED.phone, customers.phone),
      updated_at = NOW()
    RETURNING id
  `;
  const id = (rows[0] as { id: string } | undefined)?.id;
  if (!id) {
    throw new Error("Customer upsert did not return an id.");
  }
  return id;
}

function statusFor(kind: SubscriptionWebhookDetails["kind"]): string {
  switch (kind) {
    case "confirm":
      return "confirmed";
    case "payment":
      return "active";
    case "cancel":
      return "cancelled";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function resolvePlanKey(value: string | null, fallback: string | null): string {
  if (isPlanKey(value)) {
    return value;
  }
  if (isPlanKey(fallback)) {
    return fallback;
  }
  return "unknown";
}

function resolveCycle(value: string | null, fallback: string | null): string {
  if (isBillingCycle(value)) {
    return value;
  }
  if (isBillingCycle(fallback)) {
    return fallback;
  }
  return "unknown";
}

function toJson(value: unknown): postgres.JSONValue {
  return JSON.parse(JSON.stringify(value)) as postgres.JSONValue;
}

export async function recordWebhookEvent(input: {
  eventId: string;
  eventType: string;
  payloadHash: string;
  payload: unknown;
  status: string;
}): Promise<"new" | "duplicate"> {
  const rows = await sql`
    INSERT INTO webhook_events (id, event_id, event_type, payload_hash, payload, status)
    VALUES (
      ${randomUUID()},
      ${input.eventId},
      ${input.eventType},
      ${input.payloadHash},
      ${getSql().json(toJson(input.payload))},
      ${input.status}
    )
    ON CONFLICT (event_id) DO NOTHING
    RETURNING id
  `;
  return rows.length > 0 ? "new" : "duplicate";
}

export async function deleteWebhookEvent(eventId: string): Promise<void> {
  await sql`DELETE FROM webhook_events WHERE event_id = ${eventId}`;
}

export async function applySubscriptionWebhook(
  action: SubscriptionWebhookDetails,
): Promise<void> {
  if (!action.subscriptionId) {
    return;
  }

  const checkout = await findCheckout(action.orderReference);
  const email =
    clip(action.customerEmail, 320) ??
    clip(checkout?.customer_email ?? null, 320) ??
    `n1co-sub-${action.subscriptionId}@${PLACEHOLDER_EMAIL_DOMAIN}`;
  const name = clip(action.customerName, 120) ?? clip(checkout?.customer_name ?? null, 120);
  const phone = clip(action.customerPhone, 40) ?? clip(checkout?.customer_phone ?? null, 40);
  const customerId = await upsertCustomer({ email, name, phone });
  const status = statusFor(action.kind);
  const allowReactivate = action.kind === "payment";
  const planKey = resolvePlanKey(action.planKey, checkout?.plan_key ?? null);
  const billingCycle = resolveCycle(action.billingCycle, checkout?.billing_cycle ?? null);
  const periodStart = parseTimestamp(action.periodStart);
  const periodEnd = parseTimestamp(action.periodEnd);
  const reason = action.kind === "cancel" ? clip(action.cancellationReason, 500) : null;

  const rows = await sql`
    INSERT INTO subscriptions (
      id,
      customer_id,
      n1co_subscription_id,
      plan_key,
      billing_cycle,
      status,
      subscription_link_id,
      checkout_session_id,
      amount_cents,
      currency,
      current_period_start,
      current_period_end,
      cancellation_reason,
      updated_at
    )
    VALUES (
      ${randomUUID()},
      ${customerId},
      ${action.subscriptionId},
      ${planKey},
      ${billingCycle},
      ${status},
      ${action.subscriptionLinkId},
      ${checkout?.id ?? null},
      ${action.amountCents},
      ${"USD"},
      ${periodStart},
      ${periodEnd},
      ${reason},
      NOW()
    )
    ON CONFLICT (n1co_subscription_id) DO UPDATE SET
      customer_id = EXCLUDED.customer_id,
      status = CASE
        WHEN ${allowReactivate} THEN EXCLUDED.status
        WHEN subscriptions.status = 'cancelled' AND EXCLUDED.status <> 'cancelled'
          THEN subscriptions.status
        ELSE EXCLUDED.status
      END,
      plan_key = CASE
        WHEN subscriptions.plan_key = 'unknown' THEN EXCLUDED.plan_key
        ELSE subscriptions.plan_key
      END,
      billing_cycle = CASE
        WHEN subscriptions.billing_cycle = 'unknown' THEN EXCLUDED.billing_cycle
        ELSE subscriptions.billing_cycle
      END,
      subscription_link_id = COALESCE(EXCLUDED.subscription_link_id, subscriptions.subscription_link_id),
      checkout_session_id = COALESCE(EXCLUDED.checkout_session_id, subscriptions.checkout_session_id),
      amount_cents = COALESCE(EXCLUDED.amount_cents, subscriptions.amount_cents),
      current_period_start = COALESCE(EXCLUDED.current_period_start, subscriptions.current_period_start),
      current_period_end = COALESCE(EXCLUDED.current_period_end, subscriptions.current_period_end),
      cancellation_reason = COALESCE(EXCLUDED.cancellation_reason, subscriptions.cancellation_reason),
      updated_at = NOW()
    RETURNING id
  `;
  const subscriptionId = (rows[0] as { id: string } | undefined)?.id ?? null;

  if (action.kind === "payment" && subscriptionId) {
    await sql`
      INSERT INTO payments (
        id,
        subscription_id,
        checkout_session_id,
        n1co_order_id,
        order_reference,
        amount_cents,
        currency,
        status,
        paid_at
      )
      VALUES (
        ${randomUUID()},
        ${subscriptionId},
        ${checkout?.id ?? null},
        ${action.orderId},
        ${action.orderReference},
        ${action.amountCents},
        ${"USD"},
        ${"paid"},
        NOW()
      )
      ON CONFLICT (n1co_order_id) DO NOTHING
    `;
  }

  if (checkout && action.orderReference) {
    const nextStatus =
      action.kind === "payment" ? "paid" : action.kind === "cancel" ? "cancelled" : "confirmed";
    if (!(checkout.status === "paid" && nextStatus !== "paid")) {
      await updateCheckoutSession({
        orderReference: action.orderReference,
        paymentLinkUrl: null,
        n1coOrderId: action.orderId,
        status: nextStatus,
      });
    }
  }
}

export interface ReconcileRow {
  id: string;
  n1co_subscription_id: string;
  status: string;
}

export async function listSubscriptionsToReconcile(): Promise<ReconcileRow[]> {
  const rows = await sql`
    SELECT id, n1co_subscription_id, status
    FROM subscriptions
    WHERE n1co_subscription_id IS NOT NULL
      AND status IN ('active', 'pending', 'confirmed')
    ORDER BY updated_at ASC
    LIMIT 200
  `;
  return rows as unknown as ReconcileRow[];
}

export async function updateSubscriptionFromRemote(input: {
  id: string;
  status: string;
  amountCents: number | null;
  currency: string | null;
  periodStart: Date | null;
  periodEnd: Date | null;
}): Promise<void> {
  await sql`
    UPDATE subscriptions
    SET
      status = ${input.status},
      amount_cents = COALESCE(${input.amountCents}, amount_cents),
      currency = COALESCE(${input.currency}, currency),
      current_period_start = COALESCE(${input.periodStart}, current_period_start),
      current_period_end = COALESCE(${input.periodEnd}, current_period_end),
      updated_at = NOW()
    WHERE id = ${input.id}
  `;
}
