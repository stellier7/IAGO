import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import {
  PLAN_AMOUNTS,
  SETUP_FEE_NOTE,
  cycleNoun,
  firstQueryValue,
  formatPayPreview,
  readPlanSelection,
  readUsdToHnlRateFromEnv,
  recurringUsd,
} from "@/lib/pricing/amounts";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Checkout de suscripción — iAGO Digital",
  description: "Suscripción recurrente cobrada por n1co. El desarrollo se coordina aparte.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const selection = readPlanSelection({
    plan: firstQueryValue(searchParams.plan),
    cycle: firstQueryValue(searchParams.cycle),
  });

  return (
    <>
      <Nav theme="solid" />
      <main className="min-h-screen bg-bone px-6 pb-24 pt-32">
        <div className="mx-auto max-w-lg">
          {selection.ok ? (
            <CheckoutSummary selection={selection.selection} />
          ) : (
            <div className="rounded-2xl border border-ink-line/15 bg-white p-8">
              <h1 className="font-display text-3xl font-bold tracking-tightest text-ink">
                Elige un plan
              </h1>
              <p className="mt-3 text-mute">{selection.error}</p>
              <Link
                href="/pricing"
                className="mt-6 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-bone"
              >
                Ver planes
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function CheckoutSummary({
  selection,
}: {
  selection: { planKey: "basico" | "seo" | "ia"; billingCycle: "month" | "year" };
}) {
  const plan = PLAN_AMOUNTS[selection.planKey];
  const rate = readUsdToHnlRateFromEnv();
  const recurringLabel = `${formatPayPreview(recurringUsd(plan, selection.billingCycle), rate)} / ${cycleNoun(selection.billingCycle)}`;
  const setupFeeLabel = formatPayPreview(plan.setupFeeUsd, rate);

  return (
    <div className="rounded-2xl border border-ink-line/15 bg-white p-8">
      <p className="text-sm font-medium uppercase tracking-widest text-coral">Suscripción</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tightest text-ink">
        {plan.displayName}
      </h1>
      <p className="mt-4 text-sm text-mute">{SETUP_FEE_NOTE}</p>
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Suscripción en n1co</dt>
          <dd className="max-w-[16rem] text-right font-medium text-ink">{recurringLabel}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Desarrollo, aparte</dt>
          <dd className="max-w-[16rem] text-right font-medium text-ink">{setupFeeLabel}</dd>
        </div>
      </dl>
      <CheckoutForm
        planKey={selection.planKey}
        billingCycle={selection.billingCycle}
        planName={plan.displayName}
        recurringLabel={recurringLabel}
        setupFeeLabel={setupFeeLabel}
      />
    </div>
  );
}
