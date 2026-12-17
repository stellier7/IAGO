import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import LinkGenerator from "@/components/admin/LinkGenerator";
import { isAdminSecretConfigured, isN1coConfigured } from "@/lib/n1co/config";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Enlaces de suscripción — iAGO Digital",
  description: "Genera un enlace de suscripción n1co para enviarlo por WhatsApp.",
  robots: { index: false, follow: false },
};

export default function AdminLinksPage() {
  return (
    <>
      <Nav theme="solid" />
      <main className="min-h-screen bg-bone px-6 pb-24 pt-32">
        <div className="mx-auto mb-10 max-w-xl text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-coral">Admin</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tightest text-ink">
            Enlaces para WhatsApp
          </h1>
          <p className="mt-3 text-sm text-mute">
            Elige el plan y el ciclo, escribe el cliente y genera un enlace de
            suscripción. n1co cobra solo lo recurrente. El desarrollo se acuerda
            en el mensaje, fuera del checkout.
          </p>
        </div>
        <LinkGenerator
          requiresAdmin={isAdminSecretConfigured()}
          n1coConfigured={isN1coConfigured()}
        />
      </main>
      <Footer />
    </>
  );
}
