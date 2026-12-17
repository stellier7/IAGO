export type N1coEnvironmentName = "sandbox" | "production";

export function checkoutApiBaseUrl(environment: N1coEnvironmentName): string {
  switch (environment) {
    case "production":
      return "https://api-pay.n1co.shop/api";
    case "sandbox":
      return "https://api-pay-sandbox.n1co.shop/api";
    default: {
      const exhaustive: never = environment;
      return exhaustive;
    }
  }
}

export function buildCheckoutLinkPayload(input: {
  orderReference: string;
  orderName: string;
  orderDescription: string;
  amount: number;
  successUrl: string;
  cancelUrl: string;
  metadata: Array<{ name: string; value: string }>;
}): {
  orderReference: string;
  orderName: string;
  orderDescription: string;
  amount: number;
  successUrl: string;
  cancelUrl: string;
  metadata: Array<{ name: string; value: string }>;
} {
  return {
    orderReference: input.orderReference,
    orderName: input.orderName,
    orderDescription: input.orderDescription,
    amount: input.amount,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    metadata: input.metadata,
  };
}

export function buildPaymentLinkPayload(input: {
  name: string;
  description: string;
  amount: number;
  locationCode?: string | null;
}): {
  name: string;
  description: string;
  amount: number;
  locationCode?: string;
} {
  const payload: {
    name: string;
    description: string;
    amount: number;
    locationCode?: string;
  } = {
    name: input.name,
    description: input.description,
    amount: input.amount,
  };
  const locationCode = input.locationCode?.trim();
  if (locationCode) {
    payload.locationCode = locationCode;
  }
  return payload;
}
