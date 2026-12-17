export interface PlanPayloadInput {
  name: string;
  description: string;
  amount: number;
  billingCycleType: "Month" | "Year";
  locationId: number;
  termsAndConditions: string;
}

export function buildPlanPayload(input: PlanPayloadInput): {
  name: string;
  description: string;
  amount: number;
  billingCycleType: "Month" | "Year";
  billingCyclesNumber: number;
  cyclesToBillBeforeAllowCancelation: null;
  termsAndConditions: string;
  subscriberLimit: null;
  enrollmentEndDate: null;
  subscriptionEndDate: null;
  billingDay: null;
  locationId: number;
} {
  return {
    name: input.name,
    description: input.description,
    amount: input.amount,
    billingCycleType: input.billingCycleType,
    billingCyclesNumber: 1,
    cyclesToBillBeforeAllowCancelation: null,
    termsAndConditions: input.termsAndConditions,
    subscriberLimit: null,
    enrollmentEndDate: null,
    subscriptionEndDate: null,
    billingDay: null,
    locationId: input.locationId,
  };
}

export function buildSubscriptionLinkPayload(
  input: PlanPayloadInput & { successUrl: string; cancelUrl: string },
): ReturnType<typeof buildPlanPayload> & { successUrl: string; cancelUrl: string } {
  return {
    ...buildPlanPayload(input),
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
  };
}

export function buildOrderMetadata(input: {
  planKey: string;
  billingCycle: string;
  source: string;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
}): Array<{ name: string; value: string }> {
  const entries: Array<[string, string | null]> = [
    ["planKey", input.planKey],
    ["billingCycle", input.billingCycle],
    ["source", input.source],
    ["customerName", input.customerName],
    ["customerEmail", input.customerEmail],
    ["customerPhone", input.customerPhone],
  ];
  return entries.flatMap(([name, value]) => (value ? [{ name, value }] : []));
}

export function buildSubscriptionOrderPayload(input: {
  subscriptionLinkId: number;
  orderReference: string;
  metadata: Array<{ name: string; value: string }>;
}): {
  subscriptionLinkId: number;
  orderReference: string;
  metadata: Array<{ name: string; value: string }>;
} {
  return {
    subscriptionLinkId: input.subscriptionLinkId,
    orderReference: input.orderReference,
    metadata: input.metadata,
  };
}
