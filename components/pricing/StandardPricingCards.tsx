"use client";

import { useState } from "react";
import { getListedPrice } from "@/lib/pricing/amounts";
import {
  CONTACT_TIER,
  PLAN_INQUIRY_LABEL,
  type BillingCycle,
  type Tier,
  getSubscribeWhatsAppHref,
} from "@/lib/pricing/tiers";

interface PricingCardsProps {
  tiers: Tier[];
  countryCode?: string;
}

export default function StandardPricingCards({
  tiers,
  countryCode,
}: PricingCardsProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("month");

  return (
    <div className="mx-auto max-w-content px-6">
      <div className="mb-12 flex flex-col items-center gap-4">
        <div className="inline-flex rounded-full border border-ink-line/20 bg-white p-1">
          <button
            type="button"
            onClick={() => setBillingCycle("month")}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${
              billingCycle === "month"
                ? "bg-ink text-bone"
                : "text-mute hover:text-ink"
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("year")}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${
              billingCycle === "year"
                ? "bg-ink text-bone"
                : "text-mute hover:text-ink"
            }`}
          >
            Anual
          </button>
        </div>
        {billingCycle === "year" && (
          <p className="text-sm text-coral">Ahorra con facturación anual</p>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {tiers.map((tier) => {
          const developmentPrice = getListedPrice(
            tier.planKey,
            "developmentFee",
            countryCode,
          );
          const subscriptionPrice = getListedPrice(
            tier.planKey,
            billingCycle,
            countryCode,
          );
          const isHighlighted = tier.highlighted;
          const subscribeHref = getSubscribeWhatsAppHref(tier);

          return (
            <article
              key={tier.name}
              className={`flex flex-col rounded-2xl border p-8 transition ${
                isHighlighted
                  ? "border-coral bg-ink text-bone shadow-xl shadow-coral/10"
                  : "border-ink-line/15 bg-white"
              }`}
            >
              {isHighlighted && (
                <span className="mb-4 inline-flex w-fit rounded-full bg-coral px-3 py-1 text-xs font-medium text-white">
                  Más popular
                </span>
              )}

              <h2
                className={`font-display text-2xl font-bold tracking-tightest ${
                  isHighlighted ? "text-bone" : "text-ink"
                }`}
              >
                {tier.displayName}
              </h2>
              <p
                className={`mt-2 text-sm ${
                  isHighlighted ? "text-bone/70" : "text-mute"
                }`}
              >
                {tier.description}
              </p>

              <div className="my-8 min-h-[5.5rem]">
                <div className="space-y-4">
                  <div>
                    <p
                      className={`text-xs font-medium uppercase tracking-wider ${
                        isHighlighted ? "text-bone/50" : "text-mute"
                      }`}
                    >
                      Desarrollo (pago único)
                    </p>
                    <p className="font-display text-2xl font-bold tracking-tightest">
                      {developmentPrice.formatted}
                    </p>
                  </div>
                  <div>
                    <p
                      className={`text-xs font-medium uppercase tracking-wider ${
                        isHighlighted ? "text-bone/50" : "text-mute"
                      }`}
                    >
                      Suscripción
                    </p>
                    <p className="font-display text-2xl font-bold tracking-tightest">
                      {subscriptionPrice.formatted}
                      <span
                        className={`ml-1 text-sm font-normal ${
                          isHighlighted ? "text-bone/60" : "text-mute"
                        }`}
                      >
                        /{billingCycle === "month" ? "mes" : "año"}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <ul className="mb-8 flex-1 space-y-3">
                {tier.features.map((feature) => (
                  <li
                    key={feature}
                    className={`flex items-start gap-2 text-sm ${
                      isHighlighted ? "text-bone/80" : "text-ink"
                    }`}
                  >
                    <span
                      className={`mt-0.5 shrink-0 ${
                        isHighlighted ? "text-coral-bright" : "text-coral"
                      }`}
                      aria-hidden="true"
                    >
                      ✓
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>

              <a
                href={subscribeHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full rounded-full px-6 py-3 text-center text-sm font-medium transition ${
                  isHighlighted
                    ? "bg-coral text-white hover:bg-coral-bright"
                    : "bg-ink text-bone hover:bg-coral"
                }`}
              >
                {PLAN_INQUIRY_LABEL}
              </a>
            </article>
          );
        })}

        <article className="flex flex-col rounded-2xl border border-dashed border-ink-line/30 bg-bone p-8">
          <span className="mb-4 inline-flex w-fit rounded-full border border-ink-line/20 px-3 py-1 text-xs font-medium text-mute">
            Negociable
          </span>

          <h2 className="font-display text-2xl font-bold tracking-tightest text-ink">
            {CONTACT_TIER.displayName}
          </h2>
          <p className="mt-2 text-sm text-mute">{CONTACT_TIER.description}</p>

          <div className="my-8 flex min-h-[5.5rem] items-center">
            <p className="font-display text-2xl font-bold tracking-tightest text-ink">
              Precio personalizado
            </p>
          </div>

          <ul className="mb-8 flex-1 space-y-3">
            {CONTACT_TIER.features.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2 text-sm text-ink"
              >
                <span className="mt-0.5 shrink-0 text-coral" aria-hidden="true">
                  ✓
                </span>
                {feature}
              </li>
            ))}
          </ul>

          <a
            href={CONTACT_TIER.contactHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-full border border-ink px-6 py-3 text-center text-sm font-medium text-ink transition hover:bg-ink hover:text-bone"
          >
            {CONTACT_TIER.contactLabel}
          </a>
        </article>
      </div>

      <p className="mt-10 text-center text-xs text-mute">
        Por ahora las suscripciones se coordinan por WhatsApp: te confirmamos
        alcance, montos y método de pago. Detalle de reembolsos en{" "}
        <a href="/refund" className="underline underline-offset-2 hover:text-ink">
          política de reembolso
        </a>
        .
      </p>
    </div>
  );
}
