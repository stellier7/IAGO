import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import LinkGenerator from "@/components/admin/LinkGenerator";
import { isAdminSecretConfigured, isCheckoutApiConfigured, isN1coConfigured } from "@/lib/n1co/config";
import { readUsdToHnlRateFromEnv } from "@/lib/pricing/amounts";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Enlaces de cobro — iAGO Digital",
  description: "Genera enlaces de suscripción o pago único de n1co para enviarlos por WhatsApp.",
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
            Arma un enlace de suscripción, un pago único, o los dos juntos. n1co
            no junta el desarrollo y la suscripción en un solo link, así que el
            paquete sale como dos enlaces en un mismo mensaje de WhatsApp.
          </p>
        </div>
        <LinkGenerator
          requiresAdmin={isAdminSecretConfigured()}
          v3Configured={isN1coConfigured()}
          checkoutConfigured={isCheckoutApiConfigured()}
          usdToHnlRate={readUsdToHnlRateFromEnv()}
        />
      </main>
      <Footer />
    </>
  );
}
