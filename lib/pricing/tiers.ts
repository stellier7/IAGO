import { type PlanKey } from "@/lib/pricing/amounts";
import { HALLOWEEN_DISCOUNT_PERCENT } from "@/lib/pricing/halloween-discount";

export interface Tier {
  planKey: PlanKey;
  name: "Basico" | "SEO" | "Automatizado con IA";
  displayName: string;
  description: string;
  features: string[];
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
  name: Tier["name"];
  displayName: string;
  description: string;
  features: string[];
  highlighted?: boolean;
}> = [
  {
    planKey: "basico",
    name: "Basico",
    displayName: "Básico",
    description:
      "Pago único: sitio esencial. Suscripción: hosting, SSL y soporte.",
    features: [
      "Hasta 5 páginas responsivas (pago único)",
      "Formulario de contacto (pago único)",
      "Hosting + SSL en la suscripción",
      "Soporte por email mientras la suscripción esté activa",
    ],
  },
  {
    planKey: "seo",
    name: "SEO",
    displayName: "SEO",
    description:
      "Pago único: sitio + setup SEO. Suscripción: hosting e informe mensual.",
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
    name: "Automatizado con IA",
    displayName: "Automatizado con IA",
    description:
      "Pago único: sitio + SEO + flujos IA. Suscripción: hosting y operación del plan.",
    features: [
      "Todo lo de SEO",
      "Chatbot con IA integrado (pago único + operación en suscripción)",
      "Automatización de leads / CRM según alcance acordado",
      "Integraciones personalizadas cotizadas en el alcance",
    ],
  },
];

export function getPricingTiers(): Tier[] {
  return TIER_DEFINITIONS.map((definition) => ({
    planKey: definition.planKey,
    name: definition.name,
    displayName: definition.displayName,
    description: definition.description,
    features: definition.features,
    highlighted: definition.highlighted,
  }));
}

export const WHATSAPP_NUMBER = "50489809800";

export const PLAN_INQUIRY_LABEL = "Contáctanos";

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
  contactLabel: PLAN_INQUIRY_LABEL,
};

export type BillingCycle = "month" | "year";

export function getSubscribeWhatsAppHref(
  tier: Tier,
  options?: { halloweenPromo?: boolean },
): string {
  const text = options?.halloweenPromo
    ? `Quiero suscribirme al plan ${tier.displayName} con el ${HALLOWEEN_DISCOUNT_PERCENT}% de descuento de Halloween solo en el pago de desarrollo. La suscripción queda a precio de lista.`
    : `Quiero suscribirme al ${tier.displayName}`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function getCustomPlanWhatsAppHref(halloweenPromo = false): string {
  const text = halloweenPromo
    ? `Hola IAGO, me interesa un plan a medida con el ${HALLOWEEN_DISCOUNT_PERCENT}% de descuento de Halloween solo en el desarrollo.`
    : "Hola IAGO, me interesa un plan a medida.";
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
