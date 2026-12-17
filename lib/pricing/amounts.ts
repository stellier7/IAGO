export const PLAN_ORDER = ["basico", "seo", "ia"] as const;

export type PlanKey = (typeof PLAN_ORDER)[number];

export type BillingCycle = "month" | "year";

export interface PlanAmounts {
  key: PlanKey;
  name: "Basico" | "SEO" | "Automatizado con IA";
  displayName: string;
  setupFeeUsd: number;
  monthlyUsd: number;
  annualUsd: number;
}

/**
 * List prices in USD. The one-time development fee is collected manually.
 * n1co bills only the recurring subscription (monthly or annual).
 */
export const PLAN_AMOUNTS: Record<PlanKey, PlanAmounts> = {
  basico: {
    key: "basico",
    name: "Basico",
    displayName: "Básico",
    setupFeeUsd: 400,
    monthlyUsd: 35,
    annualUsd: 350,
  },
  seo: {
    key: "seo",
    name: "SEO",
    displayName: "SEO",
    setupFeeUsd: 800,
    monthlyUsd: 55,
    annualUsd: 550,
  },
  ia: {
    key: "ia",
    name: "Automatizado con IA",
    displayName: "Automatizado con IA",
    setupFeeUsd: 1200,
    monthlyUsd: 120,
    annualUsd: 1200,
  },
};

export const PLAN_LIST: PlanAmounts[] = PLAN_ORDER.map((key) => PLAN_AMOUNTS[key]);

export const SUBSCRIPTION_LINK_ENV: Record<PlanKey, Record<BillingCycle, string>> = {
  basico: {
    month: "N1CO_LINK_BASICO_MONTH",
    year: "N1CO_LINK_BASICO_YEAR",
  },
  seo: {
    month: "N1CO_LINK_SEO_MONTH",
    year: "N1CO_LINK_SEO_YEAR",
  },
  ia: {
    month: "N1CO_LINK_IA_MONTH",
    year: "N1CO_LINK_IA_YEAR",
  },
};

export const PLAN_ID_ENV: Record<PlanKey, Record<BillingCycle, string>> = {
  basico: {
    month: "N1CO_PLAN_BASICO_MONTH",
    year: "N1CO_PLAN_BASICO_YEAR",
  },
  seo: {
    month: "N1CO_PLAN_SEO_MONTH",
    year: "N1CO_PLAN_SEO_YEAR",
  },
  ia: {
    month: "N1CO_PLAN_IA_MONTH",
    year: "N1CO_PLAN_IA_YEAR",
  },
};

export const SETUP_FEE_NOTE =
  "El pago único de desarrollo se coordina aparte, por transferencia o WhatsApp. n1co solo cobra la suscripción recurrente: recaba la tarjeta y el 3DS. Nosotros no vemos ni guardamos los datos de la tarjeta.";

export const SUBSCRIPTION_TERMS =
  "La suscripción se renueva según el ciclo elegido hasta que la canceles por WhatsApp. El pago único de desarrollo no está incluido en este cobro y se coordina aparte.";

export function isPlanKey(value: string | null | undefined): value is PlanKey {
  return value === "basico" || value === "seo" || value === "ia";
}

export function isBillingCycle(value: string | null | undefined): value is BillingCycle {
  return value === "month" || value === "year";
}

export const NFC_PRESET = {
  title: "Tarjeta NFC iAGO",
  amountUsd: 25,
} as const;

export const DEFAULT_USD_TO_HNL_RATE = 25.5;

export function readUsdToHnlRate(raw: string | null | undefined): number {
  const value = raw?.trim();
  if (!value) {
    return DEFAULT_USD_TO_HNL_RATE;
  }
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate <= 0) {
    return DEFAULT_USD_TO_HNL_RATE;
  }
  return rate;
}

export function readUsdToHnlRateFromEnv(env: NodeJS.ProcessEnv = process.env): number {
  return readUsdToHnlRate(env.NEXT_PUBLIC_USD_TO_HNL_RATE ?? env.USD_TO_HNL_RATE);
}

export function usdToHnl(amountUsd: number, rate = readUsdToHnlRateFromEnv()): number {
  return Math.round(amountUsd * rate * 100) / 100;
}

export function formatHnl(amount: number): string {
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `L ${formatted}`;
}

export function formatUsdExact(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Pay-screen preview. List prices on /pricing stay in USD only. */
export function formatPayPreview(amountUsd: number, rate = readUsdToHnlRateFromEnv()): string {
  return `~${formatUsdExact(amountUsd)} USD (aprox. ${formatHnl(usdToHnl(amountUsd, rate))} HNL)`;
}

export function formatUsd(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100) % 100;
  const digits = cents === 0 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export function readPositiveUsd(value: unknown): number | null {
  const raw =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isFinite(raw) || raw <= 0 || raw > 100_000) {
    return null;
  }
  return Math.round(raw * 100) / 100;
}

export function recurringUsd(
  plan: { monthlyUsd: number; annualUsd: number },
  cycle: BillingCycle,
): number {
  switch (cycle) {
    case "month":
      return plan.monthlyUsd;
    case "year":
      return plan.annualUsd;
    default: {
      const exhaustive: never = cycle;
      return exhaustive;
    }
  }
}

export function cycleNoun(cycle: BillingCycle): "mes" | "año" {
  switch (cycle) {
    case "month":
      return "mes";
    case "year":
      return "año";
    default: {
      const exhaustive: never = cycle;
      return exhaustive;
    }
  }
}

export function n1coCycleType(cycle: BillingCycle): "Month" | "Year" {
  switch (cycle) {
    case "month":
      return "Month";
    case "year":
      return "Year";
    default: {
      const exhaustive: never = cycle;
      return exhaustive;
    }
  }
}

export function subscriptionLinkEnvName(plan: PlanKey, cycle: BillingCycle): string {
  return SUBSCRIPTION_LINK_ENV[plan][cycle];
}

export function readSubscriptionLinkId(
  plan: PlanKey,
  cycle: BillingCycle,
  env: NodeJS.ProcessEnv = process.env,
): number | null {
  const raw = env[subscriptionLinkEnvName(plan, cycle)]?.trim();
  if (!raw) {
    return null;
  }
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

export interface PlanSelection {
  planKey: PlanKey;
  billingCycle: BillingCycle;
}

export function readPlanSelection(input: {
  plan?: string | null;
  cycle?: string | null;
}): { ok: true; selection: PlanSelection } | { ok: false; error: string } {
  const plan = input.plan ?? null;
  const cycle = input.cycle ?? null;
  if (!isPlanKey(plan)) {
    return {
      ok: false,
      error: "Elige un plan: Básico, SEO o Automatizado con IA.",
    };
  }
  if (!isBillingCycle(cycle)) {
    return { ok: false, error: "Elige facturación mensual o anual." };
  }
  return { ok: true, selection: { planKey: plan, billingCycle: cycle } };
}

export function firstQueryValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value ?? null;
}

export interface CheckoutPreviewView {
  chargeKind: "recurring" | "one_time";
  title: string;
  amountUsd: number;
  cycle: BillingCycle | null;
  planKey: PlanKey | null;
  custom: boolean;
  setupFeeUsd: number | null;
}

export function readCheckoutPreview(query: {
  plan?: string | null;
  cycle?: string | null;
  charge?: string | null;
  title?: string | null;
  amount?: string | null;
  custom?: string | null;
  note?: string | null;
}): { ok: true; view: CheckoutPreviewView } | { ok: false; error: string } {
  const title = query.title?.trim() || null;
  const amountOverride = readPositiveUsd(query.amount ?? null);
  const customFlag = query.custom === "1";
  const oneTime = query.charge === "one_time" || query.cycle === "once";

  if (oneTime) {
    const planKey = isPlanKey(query.plan) ? query.plan : null;
    const plan = planKey ? PLAN_AMOUNTS[planKey] : null;
    const amountUsd = amountOverride ?? plan?.setupFeeUsd ?? null;
    if (amountUsd === null) {
      return { ok: false, error: "Falta el monto del pago único." };
    }
    return {
      ok: true,
      view: {
        chargeKind: "one_time",
        title: title ?? (plan ? `Desarrollo ${plan.displayName}` : "Pago único"),
        amountUsd,
        cycle: null,
        planKey,
        custom: customFlag,
        setupFeeUsd: null,
      },
    };
  }

  const planKey = isPlanKey(query.plan) ? query.plan : null;
  const cycle = isBillingCycle(query.cycle) ? query.cycle : null;
  if (planKey && cycle) {
    const plan = PLAN_AMOUNTS[planKey];
    const catalogAmount = recurringUsd(plan, cycle);
    const amountUsd = amountOverride ?? catalogAmount;
    const custom = customFlag || (amountOverride !== null && amountOverride !== catalogAmount);
    return {
      ok: true,
      view: {
        chargeKind: "recurring",
        title: title ?? plan.displayName,
        amountUsd,
        cycle,
        planKey,
        custom,
        setupFeeUsd: query.note === "none" || custom ? null : plan.setupFeeUsd,
      },
    };
  }

  if (title && amountOverride !== null && cycle) {
    return {
      ok: true,
      view: {
        chargeKind: "recurring",
        title,
        amountUsd: amountOverride,
        cycle,
        planKey: null,
        custom: true,
        setupFeeUsd: null,
      },
    };
  }

  return {
    ok: false,
    error: "Elige un plan: Básico, SEO o Automatizado con IA.",
  };
}
