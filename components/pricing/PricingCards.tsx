"use client";

import HalloweenPricingCards from "@/components/pricing/HalloweenPricingCards";
import StandardPricingCards from "@/components/pricing/StandardPricingCards";
import type { Tier } from "@/lib/pricing/tiers";

interface PricingCardsProps {
  tiers: Tier[];
  halloweenPromo: boolean;
  billingMode: "live" | "preview";
}

export default function PricingCards({
  halloweenPromo,
  tiers,
  billingMode,
}: PricingCardsProps) {
  if (halloweenPromo) {
    return <HalloweenPricingCards tiers={tiers} billingMode={billingMode} />;
  }

  return <StandardPricingCards tiers={tiers} billingMode={billingMode} />;
}
