import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { firstQueryValue } from "@/lib/pricing/amounts";

export const metadata: Metadata = {
  title: "¡Bienvenido! — IAGO Digital",
  description: "Tu suscripción a IAGO Digital está activa.",
  robots: { index: false, follow: false },
};

export default function WelcomePage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const preview = firstQueryValue(searchParams?.preview) === "1";
  const plan = firstQueryValue(searchParams?.plan);

  return (
    <>
      <Nav theme="solid" />
      <main className="flex min-h-screen items-center justify-center bg-bone px-6 pb-24 pt-32">
        <div className="max-w-lg text-center">
          <div className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-full bg-coral/10">
            <span className="text-3xl text-coral" aria-hidden="true">
              ✓
            </span>
          </div>
          <h1 className="font-display text-4xl font-bold tracking-tightest text-ink">
            {preview ? "Pago simulado" : "¡Bienvenido a IAGO!"}
          </h1>
          <p className="mt-4 text-mute">
            {preview
              ? "Esto es el final del recorrido de prueba. No se cobró nada. Cuando estén las credenciales de n1co, este mismo camino termina después del pago real."
              : "Tu suscripción recurrente se procesó con n1co. El pago único de desarrollo se coordina aparte y no formó parte de este cobro."}
            {plan ? ` Plan: ${plan}.` : ""}
          </p>
          <p className="mt-3 text-sm text-mute">
            Cambios, facturas y cancelaciones los vemos por WhatsApp por ahora.
            No hay portal de cliente en el sitio.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex rounded-full bg-ink px-8 py-3 text-sm font-medium text-bone transition hover:bg-coral"
            >
              Volver al inicio
            </Link>
            <a
              href="https://wa.me/50489809800?text=Hola%20IAGO%2C%20ya%20qued%C3%B3%20la%20suscripci%C3%B3n.%20Coordinemos%20el%20pago%20%C3%BAnico%20de%20desarrollo."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex rounded-full border border-ink px-8 py-3 text-sm font-medium text-ink"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
