import {
  isBillingCycle,
  isPlanKey,
  NFC_PRESET,
  PLAN_AMOUNTS,
  readPositiveUsd,
  recurringUsd,
  type BillingCycle,
  type PlanKey,
} from "@/lib/pricing/amounts";
import { isAdminLinkKind, type AdminLinkKind } from "@/lib/n1co/messages";

export interface AdminSubscriptionSpec {
  planKey: PlanKey;
  billingCycle: BillingCycle;
  title: string;
  amountUsd: number;
  setupFeeUsd: number;
}

export interface AdminOneTimeSpec {
  planKey: PlanKey | "nfc" | "onetime";
  title: string;
  amountUsd: number;
  role: "development" | "onetime";
}

export interface AdminLinkSpec {
  kind: AdminLinkKind;
  customerName: string;
  customerEmail: string;
  custom: boolean;
  description: string | null;
  subscription: AdminSubscriptionSpec | null;
  oneTime: AdminOneTimeSpec | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return null;
  }
  return cleaned.slice(0, max);
}

function email(value: unknown): string | null {
  const cleaned = text(value, 320)?.toLowerCase() ?? null;
  if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function flag(value: unknown): boolean {
  return value === true || value === "true" || value === 1 || value === "1";
}

export function parseAdminLinkRequest(
  body: unknown,
): { ok: true; spec: AdminLinkSpec } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) {
    return { ok: false, error: "El cuerpo de la solicitud no es válido." };
  }

  const rawKind = typeof record.kind === "string" ? record.kind : "subscription";
  if (!isAdminLinkKind(rawKind)) {
    return { ok: false, error: "Elige un tipo de enlace." };
  }

  const customerName = text(record.customerName, 120);
  const customerEmail = email(record.customerEmail);
  if (!customerName || !customerEmail) {
    return { ok: false, error: "Escribe el nombre y el email del cliente." };
  }

  const custom = flag(record.customPrice);
  const description = text(record.description, 240);
  const planRaw = typeof record.planKey === "string" ? record.planKey : null;
  const cycleRaw = typeof record.billingCycle === "string" ? record.billingCycle : null;
  const planKey = isPlanKey(planRaw) ? planRaw : null;
  const billingCycle = isBillingCycle(cycleRaw) ? cycleRaw : null;

  if (rawKind === "onetime") {
    const title = text(record.itemName, 120) ?? NFC_PRESET.title;
    const amountUsd = readPositiveUsd(record.amount) ?? (title === NFC_PRESET.title ? NFC_PRESET.amountUsd : null);
    if (amountUsd === null) {
      return { ok: false, error: "Escribe el monto del pago único." };
    }
    const usesPreset = title === NFC_PRESET.title && amountUsd === NFC_PRESET.amountUsd && !custom;
    return {
      ok: true,
      spec: {
        kind: "onetime",
        customerName,
        customerEmail,
        custom: custom || !usesPreset,
        description,
        subscription: null,
        oneTime: {
          planKey: title === NFC_PRESET.title ? "nfc" : "onetime",
          title,
          amountUsd,
          role: "onetime",
        },
      },
    };
  }

  if (!planKey || !billingCycle) {
    return { ok: false, error: "Elige un plan y un ciclo de suscripción." };
  }
  const plan = PLAN_AMOUNTS[planKey];
  const catalogRecurring = recurringUsd(plan, billingCycle);
  const recurringAmount = custom ? readPositiveUsd(record.amount) : catalogRecurring;
  if (recurringAmount === null) {
    return { ok: false, error: "Escribe el monto de la suscripción." };
  }
  const title = text(record.itemName, 120) ?? plan.displayName;
  const subscription: AdminSubscriptionSpec = {
    planKey,
    billingCycle,
    title,
    amountUsd: recurringAmount,
    setupFeeUsd: plan.setupFeeUsd,
  };

  if (rawKind === "subscription") {
    return {
      ok: true,
      spec: {
        kind: "subscription",
        customerName,
        customerEmail,
        custom: custom || recurringAmount !== catalogRecurring,
        description,
        subscription,
        oneTime: null,
      },
    };
  }

  const setupAmount = custom ? readPositiveUsd(record.setupAmount) : plan.setupFeeUsd;
  if (setupAmount === null) {
    return { ok: false, error: "Escribe el monto del desarrollo." };
  }
  return {
    ok: true,
    spec: {
      kind: "bundle",
      customerName,
      customerEmail,
      custom: custom || setupAmount !== plan.setupFeeUsd || recurringAmount !== catalogRecurring,
      description,
      subscription,
      oneTime: {
        planKey,
        title: `Desarrollo ${plan.displayName}`,
        amountUsd: setupAmount,
        role: "development",
      },
    },
  };
}
