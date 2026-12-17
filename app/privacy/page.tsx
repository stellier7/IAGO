import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "Política de privacidad — iAGO Digital",
  description:
    "Cómo iAGO Digital recopila, usa y protege tus datos personales.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
      <Nav theme="solid" />
      <main className="min-h-screen bg-bone pb-24 pt-32">
        <article className="mx-auto max-w-3xl px-6">
          <h1 className="font-display text-4xl font-bold tracking-tightest text-ink">
            Política de privacidad
          </h1>
          <p className="mt-2 text-sm text-mute">Última actualización: diciembre 2026</p>

          <section className="mt-10 space-y-4 text-mute">
            <h2 className="font-display text-2xl font-bold text-ink">
              1. Datos que recopilamos
            </h2>
            <p>
              Recopilamos tu nombre, email y teléfono cuando inicias una
              suscripción o nos contactas. El pago único de desarrollo se
              coordina aparte. La suscripción recurrente la procesa n1co, que
              recaba la tarjeta y la autenticación 3DS en su página. Nosotros no
              recibimos ni guardamos el número completo de la tarjeta.
            </p>

            <h2 className="font-display text-2xl font-bold text-ink">
              2. Uso de los datos
            </h2>
            <p>
              Usamos tus datos para prestar el servicio, gestionar tu suscripción,
              enviarte comunicaciones sobre tu cuenta y mejorar nuestros productos.
              No vendemos tus datos personales a terceros.
            </p>

            <h2 className="font-display text-2xl font-bold text-ink">
              3. Proveedores
            </h2>
            <p>
              Compartimos datos con proveedores que nos ayudan a operar el
              servicio, incluyendo n1co (suscripciones recurrentes), Vercel
              (hosting del sitio) y el proveedor de base de datos, bajo acuerdos
              de confidencialidad y procesamiento de datos.
            </p>

            <h2 className="font-display text-2xl font-bold text-ink">
              4. Cookies y sesión
            </h2>
            <p>
              No ofrecemos un portal de cliente con inicio de sesión. n1co puede
              usar cookies propias en su checkout hospedado. El sitio puede usar
              cookies de medición para entender visitas agregadas.
            </p>

            <h2 className="font-display text-2xl font-bold text-ink">
              5. Tus derechos
            </h2>
            <p>
              Puedes solicitar acceso, corrección o eliminación de tus datos
              escribiendo a{" "}
              <a
                href="mailto:info@iagodigital.com"
                className="text-coral underline"
              >
                info@iagodigital.com
              </a>
              . Responderemos en un plazo razonable según la ley aplicable.
            </p>

            <h2 className="font-display text-2xl font-bold text-ink">
              6. Contacto
            </h2>
            <p>
              IAGO Digital —{" "}
              <a
                href="mailto:info@iagodigital.com"
                className="text-coral underline"
              >
                info@iagodigital.com
              </a>
            </p>
          </section>
        </article>
      </main>
      <Footer />
    </>
  );
}
