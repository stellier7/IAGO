export type N1coEnvironment = "sandbox" | "production";

export type BillingMode = "live" | "preview";

const SANDBOX_BASE_URL = "https://api-sandbox.n1co.shop/api/v3";
const PRODUCTION_BASE_URL = "https://api.n1co.com/api/v3";

export function resolveN1coEnvironment(value: string | undefined): N1coEnvironment {
  return value === "production" ? "production" : "sandbox";
}

export function n1coBaseUrl(environment: N1coEnvironment): string {
  switch (environment) {
    case "production":
      return PRODUCTION_BASE_URL;
    case "sandbox":
      return SANDBOX_BASE_URL;
    default: {
      const exhaustive: never = environment;
      return exhaustive;
    }
  }
}

export function isN1coConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.N1CO_CLIENT_ID?.trim() && env.N1CO_CLIENT_SECRET?.trim());
}

/** Static Bearer key for the CheckoutLink API (`POST /paymentlink/checkout`). */
export function isCheckoutApiConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.N1CO_CHECKOUT_API_KEY?.trim());
}

export function readLocationId(env: NodeJS.ProcessEnv = process.env): number | null {
  const raw = env.N1CO_LOCATION_ID?.trim();
  if (!raw) {
    return null;
  }
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

export function billingModeFromEnv(env: NodeJS.ProcessEnv = process.env): BillingMode {
  return isN1coConfigured(env) ? "live" : "preview";
}

export function readN1coCredentials(
  env: NodeJS.ProcessEnv = process.env,
): { clientId: string; clientSecret: string } | null {
  const clientId = env.N1CO_CLIENT_ID?.trim();
  const clientSecret = env.N1CO_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}

export function isAdminSecretConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.ADMIN_SECRET?.trim());
}

export function isDatabaseConfiguredFromEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  if (
    env.POSTGRES_URL?.trim() ||
    env.DATABASE_URL?.trim() ||
    env.POSTGRES_URL_NON_POOLING?.trim()
  ) {
    return true;
  }
  return Boolean(env.POSTGRES_HOST && env.POSTGRES_USER && env.POSTGRES_PASSWORD);
}
