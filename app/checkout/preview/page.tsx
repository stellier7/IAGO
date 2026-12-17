import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import {
  PLAN_AMOUNTS,
  SETUP_FEE_NOTE,
  cycleNoun,
  firstQueryValue,
  formatUsd,
  readPlanSelection,
  recurringUsd,
} from "@/lib/pricing/amounts";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Vista previa del checkout — iAGO Digital",
  description:
    "Simulación del checkout hospedado de n1co. No cobra ni pide datos de tarjeta.",
  robots: { index: false, follow: false },
};

export default function CheckoutPreviewPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const selection = readPlanSelection({
    plan: firstQueryValue(searchParams.plan),
    cycle: firstQueryValue(searchParams.cycle),
  });
  const name = firstQueryValue(searchParams.name);
  const email = firstQueryValue(searchParams.email);
  const ref = firstQueryValue(searchParams.ref);

  return (
    <>
      <Nav theme="solid" />
      <main className="min-h-screen bg-bone px-6 pb-24 pt-32">
        <div className="mx-auto max-w-lg">
          {!selection.ok ? (
            <div className="rounded-2xl border border-ink-line/15 bg-white p-8">
              <h1 className="font-display text-3xl font-bold tracking-tightest text-ink">
                Vista previa incompleta
              </h1>
              <p className="mt-3 text-mute">{selection.error}</p>
              <Link
                href="/pricing"
                className="mt-6 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-bone"
              >
                Ver planes
              </Link>
            </div>
          ) : (
            <PreviewCard
              planKey={selection.selection.planKey}
              billingCycle={selection.selection.billingCycle}
              name={name}
              email={email}
              orderReference={ref}
            />
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function PreviewCard({
  planKey,
  billingCycle,
  name,
  email,
  orderReference,
}: {
  planKey: "basico" | "seo" | "ia";
  billingCycle: "month" | "year";
  name: string | null;
  email: string | null;
  orderReference: string | null;
}) {
  const plan = PLAN_AMOUNTS[planKey];
  const welcome = new URLSearchParams({ preview: "1" });
  if (orderReference) {
    welcome.set("ref", orderReference);
  }
  welcome.set("plan", plan.displayName);

  return (
    <div className="rounded-2xl border border-coral/30 bg-white p-8">
      <p className="text-sm font-medium uppercase tracking-widest text-coral">
        Modo vista previa
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tightest text-ink">
        Checkout simulado de n1co
      </h1>
      <p className="mt-4 text-sm text-mute">
        Esta pantalla sustituye la página hospedada de n1co mientras no estén
        configurados N1CO_CLIENT_ID y N1CO_CLIENT_SECRET. No se cobra nada y no
        pedimos datos de tarjeta. Con las credenciales, este paso abre el
        checkout real de n1co (3DS incluido).
      </p>
      <p className="mt-3 text-sm text-mute">{SETUP_FEE_NOTE}</p>
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Plan</dt>
          <dd className="font-medium text-ink">{plan.displayName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Suscripción recurrente</dt>
          <dd className="font-medium text-ink">
            {formatUsd(recurringUsd(plan, billingCycle))}/{cycleNoun(billingCycle)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Desarrollo, se coordina aparte</dt>
          <dd className="font-medium text-ink">{formatUsd(plan.setupFeeUsd)}</dd>
        </div>
        {name ? (
          <div className="flex justify-between gap-4">
            <dt className="text-mute">Cliente</dt>
            <dd className="font-medium text-ink">{name}</dd>
          </div>
        ) : null}
        {email ? (
          <div className="flex justify-between gap-4">
            <dt className="text-mute">Email</dt>
            <dd className="font-medium text-ink">{email}</dd>
          </div>
        ) : null}
      </dl>
      <Link
        href={`/welcome?${welcome.toString()}`}
        className="mt-8 flex w-full items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-medium text-bone transition hover:bg-coral"
      >
        Simular pago exitoso
      </Link>
      <Link
        href="/pricing"
        className="mt-3 flex w-full items-center justify-center rounded-full border border-ink px-6 py-3 text-sm font-medium text-ink"
      >
        Volver a planes
      </Link>
    </div>
  );
}
