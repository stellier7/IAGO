import { getAccessToken } from "@/lib/n1co/get-token";
import { n1coBaseUrl, resolveN1coEnvironment } from "@/lib/n1co/config";
import { buildCheckoutLinkPayload, buildPaymentLinkPayload, checkoutApiBaseUrl } from "@/lib/n1co/checkout-link";
import {
  buildPlanPayload,
  buildSubscriptionLinkPayload,
  buildSubscriptionOrderPayload,
  type PlanPayloadInput,
} from "@/lib/n1co/payloads";

/**
 * Server-only n1co Integration API v3 client.
 * Access tokens stay in memory on the server and are never sent to the browser.
 */

export class N1coApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(`n1co request failed (${status})`);
    this.name = "N1coApiError";
    this.status = status;
    this.detail = detail.slice(0, 500);
  }
}

export interface N1coPlan {
  planId: number;
  name: string | null;
  paymentLinkUrl: string | null;
}

export interface N1coSubscriptionLink {
  id: number;
}

export interface N1coSubscriptionOrder {
  orderId: number | null;
  orderReference: string | null;
  paymentLinkUrl: string | null;
}

export interface N1coCustomerSummary {
  name: string | null;
  email: string | null;
  phone: string | null;
}

export interface N1coSubscription {
  subscriptionId: number;
  planId: number;
  subscriptionStatus: string | null;
  amount: number | null;
  currencyCode: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  billingCycleType: string | null;
  customer: N1coCustomerSummary | null;
}

export interface N1coSubscriptionOrderSummary {
  orderId: number | null;
  orderStatus: string | null;
  total: number | null;
  createdDate: string | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asNullableString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value;
  }
  return null;
}

function asNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

async function n1coFetch(path: string, init: { method: string; body?: unknown }): Promise<unknown> {
  const token = await getAccessToken();
  const base = n1coBaseUrl(resolveN1coEnvironment(process.env.N1CO_ENVIRONMENT));
  const response = await fetch(`${base}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const text = await response.text();
  if (!response.ok) {
    throw new N1coApiError(response.status, text);
  }
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new N1coApiError(response.status, "Response was not JSON.");
  }
}

export async function createPlan(input: PlanPayloadInput): Promise<N1coPlan> {
  const payload = await n1coFetch("/Plans", {
    method: "POST",
    body: buildPlanPayload(input),
  });
  const record = asRecord(payload);
  const planId = asNullableNumber(record?.planId);
  if (!record || planId === null) {
    throw new N1coApiError(200, "Plan response did not include planId.");
  }
  const paymentLink = asRecord(record.paymentLink);
  return {
    planId,
    name: asNullableString(record.name),
    paymentLinkUrl: asNullableString(paymentLink?.linkUrl),
  };
}

export async function createSubscriptionLink(
  input: PlanPayloadInput & { successUrl: string; cancelUrl: string },
): Promise<N1coSubscriptionLink> {
  const payload = await n1coFetch("/SubscriptionLinks", {
    method: "POST",
    body: buildSubscriptionLinkPayload(input),
  });
  const record = asRecord(payload);
  const id = asNullableNumber(record?.id);
  if (id === null) {
    throw new N1coApiError(200, "Subscription link response did not include id.");
  }
  return { id };
}

export async function createCustomSubscriptionOrder(input: {
  name: string;
  description: string;
  amount: number;
  billingCycleType: "Month" | "Year";
  locationId: number;
  successUrl: string;
  cancelUrl: string;
  termsAndConditions: string;
  orderReference: string;
  metadata: Array<{ name: string; value: string }>;
}): Promise<{ subscriptionLinkId: number; order: N1coSubscriptionOrder }> {
  const link = await createSubscriptionLink({
    name: input.name,
    description: input.description,
    amount: input.amount,
    billingCycleType: input.billingCycleType,
    locationId: input.locationId,
    termsAndConditions: input.termsAndConditions,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
  });
  const order = await createSubscriptionLinkOrder({
    subscriptionLinkId: link.id,
    orderReference: input.orderReference,
    metadata: input.metadata,
  });
  return { subscriptionLinkId: link.id, order };
}

export interface OneTimePaymentLink {
  url: string;
  orderId: string | null;
}

export async function createOneTimePaymentLink(input: {
  orderReference: string;
  name: string;
  description: string;
  amount: number;
  successUrl: string;
  cancelUrl: string;
  metadata: Array<{ name: string; value: string }>;
  locationCode?: string | null;
}): Promise<OneTimePaymentLink> {
  const checkoutKey = process.env.N1CO_CHECKOUT_API_KEY?.trim();
  if (checkoutKey) {
    return createCheckoutApiLink(checkoutKey, input);
  }
  const payload = await n1coFetch("/PaymentLinks", {
    method: "POST",
    body: buildPaymentLinkPayload({
      name: input.name,
      description: input.description,
      amount: input.amount,
      locationCode: input.locationCode,
    }),
  });
  const url = asNullableString(asRecord(payload)?.url);
  if (!url) {
    throw new N1coApiError(200, "Payment link response did not include url.");
  }
  return { url, orderId: null };
}

async function createCheckoutApiLink(
  apiKey: string,
  input: {
    orderReference: string;
    name: string;
    description: string;
    amount: number;
    successUrl: string;
    cancelUrl: string;
    metadata: Array<{ name: string; value: string }>;
  },
): Promise<OneTimePaymentLink> {
  const environment = resolveN1coEnvironment(process.env.N1CO_ENVIRONMENT);
  const response = await fetch(`${checkoutApiBaseUrl(environment)}/paymentlink/checkout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(
      buildCheckoutLinkPayload({
        orderReference: input.orderReference,
        orderName: input.name,
        orderDescription: input.description,
        amount: input.amount,
        successUrl: input.successUrl,
        cancelUrl: input.cancelUrl,
        metadata: input.metadata,
      }),
    ),
    cache: "no-store",
  });
  const text = await response.text();
  if (!response.ok) {
    throw new N1coApiError(response.status, text);
  }
  let payload: unknown = null;
  try {
    payload = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    throw new N1coApiError(response.status, "Checkout link response was not JSON.");
  }
  const record = asRecord(payload);
  const url = asNullableString(record?.paymentLinkUrl);
  if (!url) {
    throw new N1coApiError(response.status, "Checkout link response did not include paymentLinkUrl.");
  }
  const orderId = asNullableNumber(record?.orderId);
  return { url, orderId: orderId === null ? null : String(orderId) };
}

export async function createSubscriptionLinkOrder(input: {
  subscriptionLinkId: number;
  orderReference: string;
  metadata: Array<{ name: string; value: string }>;
}): Promise<N1coSubscriptionOrder> {
  const payload = await n1coFetch("/SubscriptionLinks/Order", {
    method: "POST",
    body: buildSubscriptionOrderPayload(input),
  });
  const record = asRecord(payload);
  return {
    orderId: asNullableNumber(record?.orderId),
    orderReference: asNullableString(record?.orderReference),
    paymentLinkUrl: asNullableString(record?.paymentLinkUrl),
  };
}

function readCustomer(value: unknown): N1coCustomerSummary | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  return {
    name: asNullableString(record.name),
    email: asNullableString(record.email),
    phone: asNullableString(record.phone),
  };
}

export async function getSubscription(subscriptionId: string): Promise<N1coSubscription> {
  const payload = await n1coFetch(`/Subscriptions/${encodeURIComponent(subscriptionId)}`, {
    method: "GET",
  });
  const record = asRecord(payload);
  const id = asNullableNumber(record?.subscriptionId);
  const planId = asNullableNumber(record?.planId);
  if (!record || id === null || planId === null) {
    throw new N1coApiError(200, "Subscription response did not include subscriptionId.");
  }
  return {
    subscriptionId: id,
    planId,
    subscriptionStatus: asNullableString(record.subscriptionStatus),
    amount: asNullableNumber(record.amount),
    currencyCode: asNullableString(record.currencyCode),
    currentPeriodStart: asNullableString(record.currentPeriodStart),
    currentPeriodEnd: asNullableString(record.currentPeriodEnd),
    billingCycleType: asNullableString(record.billingCycleType),
    customer: readCustomer(record.customer),
  };
}

export async function getSubscriptionOrders(
  subscriptionId: string,
): Promise<N1coSubscriptionOrderSummary[]> {
  const payload = await n1coFetch(
    `/Subscriptions/${encodeURIComponent(subscriptionId)}/orders`,
    { method: "GET" },
  );
  if (!Array.isArray(payload)) {
    return [];
  }
  return payload.flatMap((item) => {
    const record = asRecord(item);
    if (!record) {
      return [];
    }
    return [
      {
        orderId: asNullableNumber(record.orderId),
        orderStatus: asNullableString(record.orderStatus),
        total: asNullableNumber(record.total),
        createdDate: asNullableString(record.createdDate),
      },
    ];
  });
}

export async function cancelSubscription(
  subscriptionId: string,
  reason: string,
): Promise<number | null> {
  const payload = await n1coFetch(`/Subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: "POST",
    body: { reason },
  });
  return asNullableNumber(payload);
}
