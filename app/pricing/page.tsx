import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import HalloweenBackdrop from "@/components/pricing/HalloweenBackdrop";
import PricingCards from "@/components/pricing/PricingCards";
import { billingModeFromEnv } from "@/lib/n1co/config";
import {
  HALLOWEEN_DISCOUNT_PERCENT,
  isHalloweenPromoActive,
} from "@/lib/pricing/halloween-discount";
import { SETUP_FEE_NOTE } from "@/lib/pricing/amounts";
import { getPricingTiers } from "@/lib/pricing/tiers";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  if (isHalloweenPromoActive()) {
    return buildPageMetadata({
      title: "Planes Halloween — 20% de descuento — iAGO Digital",
      description:
        "Oferta Halloween: 20% de descuento en el pago único de desarrollo de los planes Básico, SEO, Automatizado con IA y a medida. La suscripción queda a precio de lista. Termina el 4 de noviembre.",
      path: "/pricing",
    });
  }

  return buildPageMetadata({
    title: "Planes y precios — iAGO Digital",
    description:
      "Precios claros: tarifa única de desarrollo, coordinada aparte, y suscripción recurrente de hosting cobrada por n1co. Básico, SEO o Automatizado con IA.",
    path: "/pricing",
  });
}

export default function PricingPage() {
  const tiers = getPricingTiers();
  const halloweenPromo = isHalloweenPromoActive();
  const billingMode = billingModeFromEnv();

  if (!halloweenPromo) {
    return (
      <>
        <Nav theme="solid" />
        <main className="min-h-screen bg-bone pb-24 pt-32">
          <div className="mx-auto mb-16 max-w-content px-6 text-center">
            <p className="mb-3 text-sm font-medium uppercase tracking-widest text-coral">
              Planes
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tightest text-ink md:text-5xl">
              Precios claros: desarrollo + suscripción
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-mute">{SETUP_FEE_NOTE}</p>
          </div>
          <PricingCards tiers={tiers} halloweenPromo={false} billingMode={billingMode} />
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Nav theme="night" />
      <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-halloween-dusk via-halloween-night to-halloween-night pb-24 pt-32 text-bone">
        <HalloweenBackdrop />
        <div className="relative z-10">
          <div className="mx-auto mb-16 max-w-content px-6 text-center">
            <p className="mb-3 text-sm font-medium uppercase tracking-widest text-halloween-pumpkin">
              <span aria-hidden="true">🎃 </span>
              Halloween
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tightest text-bone md:text-5xl">
              {HALLOWEEN_DISCOUNT_PERCENT}% de descuento en el desarrollo
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-halloween-mist/80">
              El {HALLOWEEN_DISCOUNT_PERCENT}% de Halloween aplica solo al{" "}
              <span className="text-bone">pago único de desarrollo</span>, que se
              coordina aparte. La{" "}
              <span className="text-bone">suscripción mensual o anual</span> se
              cobra en n1co a precio de lista. La oferta termina el 4 de
              noviembre a medianoche (hora de Honduras).
            </p>
          </div>
          <PricingCards tiers={tiers} halloweenPromo billingMode={billingMode} />
        </div>
      </main>
      <Footer />
    </>
  );
}
