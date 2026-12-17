import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import {
  SETUP_FEE_NOTE,
  cycleNoun,
  firstQueryValue,
  formatPayPreview,
  readCheckoutPreview,
  readUsdToHnlRateFromEnv,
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
  const preview = readCheckoutPreview({
    plan: firstQueryValue(searchParams.plan),
    cycle: firstQueryValue(searchParams.cycle),
    charge: firstQueryValue(searchParams.charge),
    title: firstQueryValue(searchParams.title),
    amount: firstQueryValue(searchParams.amount),
    custom: firstQueryValue(searchParams.custom),
    note: firstQueryValue(searchParams.note),
  });
  const usdToHnlRate = readUsdToHnlRateFromEnv();
  const name = firstQueryValue(searchParams.name);
  const email = firstQueryValue(searchParams.email);
  const ref = firstQueryValue(searchParams.ref);

  return (
    <>
      <Nav theme="solid" />
      <main className="min-h-screen bg-bone px-6 pb-24 pt-32">
        <div className="mx-auto max-w-lg">
          {!preview.ok ? (
            <div className="rounded-2xl border border-ink-line/15 bg-white p-8">
              <h1 className="font-display text-3xl font-bold tracking-tightest text-ink">
                Vista previa incompleta
              </h1>
              <p className="mt-3 text-mute">{preview.error}</p>
              <Link
                href="/pricing"
                className="mt-6 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-bone"
              >
                Ver planes
              </Link>
            </div>
          ) : (
            <PreviewCard
              chargeKind={preview.view.chargeKind}
              title={preview.view.title}
              amountUsd={preview.view.amountUsd}
              cycle={preview.view.cycle}
              custom={preview.view.custom}
              setupFeeUsd={preview.view.setupFeeUsd}
              usdToHnlRate={usdToHnlRate}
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
  chargeKind,
  title,
  amountUsd,
  cycle,
  custom,
  setupFeeUsd,
  usdToHnlRate,
  name,
  email,
  orderReference,
}: {
  chargeKind: "recurring" | "one_time";
  title: string;
  amountUsd: number;
  cycle: "month" | "year" | null;
  custom: boolean;
  setupFeeUsd: number | null;
  usdToHnlRate: number;
  name: string | null;
  email: string | null;
  orderReference: string | null;
}) {
  const welcome = new URLSearchParams({ preview: "1", plan: title });
  if (orderReference) {
    welcome.set("ref", orderReference);
  }
  const oneTime = chargeKind === "one_time";
  const price = formatPayPreview(amountUsd, usdToHnlRate);

  return (
    <div className="rounded-2xl border border-coral/30 bg-white p-8">
      <p className="text-sm font-medium uppercase tracking-widest text-coral">
        Modo vista previa
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tightest text-ink">
        Checkout simulado de n1co
      </h1>
      <p className="mt-4 text-sm text-mute">
        Esta pantalla sustituye la página hospedada de n1co. No se cobra nada y
        no pedimos datos de tarjeta.
      </p>
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Tipo de cobro</dt>
          <dd className="font-medium text-ink">{oneTime ? "Pago único" : "Suscripción recurrente"}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Concepto</dt>
          <dd className="text-right font-medium text-ink">{title}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mute">Monto</dt>
          <dd className="max-w-[16rem] text-right font-medium text-ink">
            {price}
            {cycle ? ` / ${cycleNoun(cycle)}` : ""}
            {custom ? " · precio personalizado" : ""}
          </dd>
        </div>
        {setupFeeUsd !== null ? (
          <div className="flex justify-between gap-4">
            <dt className="text-mute">Desarrollo, se coordina aparte</dt>
            <dd className="max-w-[16rem] text-right font-medium text-ink">
              {formatPayPreview(setupFeeUsd, usdToHnlRate)}
            </dd>
          </div>
        ) : null}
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
      <p className="mt-4 text-sm text-mute">
        {oneTime
          ? "Este cobro es un solo pago. No se renueva."
          : setupFeeUsd !== null
            ? SETUP_FEE_NOTE
            : "Este enlace cobra solo la suscripción. El monto de arriba es el que se renovaría."}
      </p>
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
