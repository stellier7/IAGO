import { HALLOWEEN_DISCOUNT_PERCENT } from "@/lib/pricing/halloween-discount";
import {
  PLAN_AMOUNTS,
  type BillingCycle,
  type PlanKey,
} from "@/lib/pricing/amounts";

export type { BillingCycle, PlanKey };

export interface Tier {
  planKey: PlanKey;
  name: "Basico" | "SEO" | "Automatizado con IA";
  displayName: string;
  description: string;
  features: string[];
  setupFeeUsd: number;
  monthlyUsd: number;
  annualUsd: number;
  highlighted?: boolean;
}

export interface ContactTier {
  name: "A medida";
  displayName: string;
  description: string;
  features: string[];
  contactHref: string;
  contactLabel: string;
}

const TIER_DEFINITIONS: Array<{
  planKey: PlanKey;
  description: string;
  features: string[];
  highlighted?: boolean;
}> = [
  {
    planKey: "basico",
    description:
      "Pago único de desarrollo, coordinado aparte. Suscripción n1co: hosting, SSL y soporte.",
    features: [
      "Hasta 5 páginas responsivas (pago único)",
      "Formulario de contacto (pago único)",
      "Hosting + SSL en la suscripción",
      "Soporte por email mientras la suscripción esté activa",
    ],
  },
  {
    planKey: "seo",
    description:
      "Pago único: sitio + setup SEO. Suscripción n1co: hosting e informe mensual.",
    features: [
      "Todo lo de Básico",
      "SEO on-page inicial + Search Console / Analytics (pago único)",
      "Tarjeta de presentación NFC (pago único)",
      "Informe mensual de rendimiento (suscripción)",
      "Hosting + SSL en la suscripción",
    ],
    highlighted: true,
  },
  {
    planKey: "ia",
    description:
      "Pago único: sitio + SEO + flujos IA. Suscripción n1co: hosting y operación del plan.",
    features: [
      "Todo lo de SEO",
      "Chatbot con IA integrado (pago único + operación en suscripción)",
      "Automatización de leads / CRM según alcance acordado",
      "Integraciones personalizadas cotizadas en el alcance",
    ],
  },
];

export function getPricingTiers(): Tier[] {
  return TIER_DEFINITIONS.map((definition) => {
    const amounts = PLAN_AMOUNTS[definition.planKey];
    return {
      planKey: definition.planKey,
      name: amounts.name,
      displayName: amounts.displayName,
      description: definition.description,
      features: definition.features,
      setupFeeUsd: amounts.setupFeeUsd,
      monthlyUsd: amounts.monthlyUsd,
      annualUsd: amounts.annualUsd,
      highlighted: definition.highlighted,
    };
  });
}

export const WHATSAPP_NUMBER = "50489809800";

export const CONTACT_TIER: ContactTier = {
  name: "A medida",
  displayName: "A medida",
  description:
    "Varios sitios, e-commerce, o automatizaciones fuera de los planes fijos. Cotizamos desarrollo y, si aplica, un retainer aparte.",
  features: [
    "Alcance con entregables y precios por fase",
    "Integraciones y flujos a la medida",
    "Soporte prioritario",
    "Facturación flexible (proyecto y/o mensual)",
  ],
  contactHref: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Hola IAGO, me interesa un plan a medida.",
  )}`,
  contactLabel: "Contáctanos",
};

export function getCustomPlanWhatsAppHref(halloweenPromo = false): string {
  const text = halloweenPromo
    ? `Hola IAGO, me interesa un plan a medida con el ${HALLOWEEN_DISCOUNT_PERCENT}% de descuento de Halloween solo en el desarrollo.`
    : "Hola IAGO, me interesa un plan a medida.";
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function getCheckoutHref(
  planKey: PlanKey,
  cycle: BillingCycle,
  billingMode: "live" | "preview",
): string {
  const params = new URLSearchParams({ plan: planKey, cycle });
  const path = billingMode === "preview" ? "/checkout/preview" : "/checkout";
  return `${path}?${params.toString()}`;
}
