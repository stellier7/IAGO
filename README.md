# IAGO Digital — sitio web

Sitio de marketing para IAGO Digital, construido con Next.js (App Router),
TypeScript, Tailwind CSS y Framer Motion.

## Correr en local (en Cursor)

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Desplegar

1. Sube este proyecto a un repo de GitHub.
2. Conecta el repo en [vercel.com/new](https://vercel.com/new).
3. Vercel detecta Next.js automáticamente — no hace falta tocar configuración.
4. Cada push a `main` hace deploy automático a producción; cada rama/PR
   genera su propia preview URL.

## Estructura

```
app/
  layout.tsx      # fuentes, metadata/SEO, wrapper global
  page.tsx         # ensambla todas las secciones
  globals.css      # estilos base + soporte prefers-reduced-motion
components/
  Nav.tsx           # blur + se compacta al hacer scroll
  Hero.tsx          # hero sticky con parallax; el resto del sitio se desliza encima como cortina
  HeroScrollLock.tsx # bloquea el scroll mientras corre la intro del hero; si intentas
                     # bajar en esos ~2.5 s te lleva directo a Servicios
  Marquee.tsx       # ticker infinito de servicios
  Services.tsx      # 3 pilares (Web / SEO / Automatizaciones con IA)
  Work.tsx          # casos de estudio — scroll horizontal pineado en desktop (estilo basement.studio), lista simple en mobile
  Proof.tsx         # por qué IAGO + estadísticas
  Process.tsx       # 4 pasos con línea conectora animada
  CTA.tsx           # sección de contacto, tratamiento invertido (coral)
  Footer.tsx
  SmoothScroll.tsx  # wrapper de Lenis para scroll suave
  CustomCursor.tsx  # cursor magnético (solo desktop, respeta touch/reduced-motion)
lib/
  motion-variants.ts  # variantes de Framer Motion compartidas
  hero-intro.ts       # tiempos de la intro del hero + script que bloquea el
                      # scroll antes de que React hidrate
```

## Suscripciones (n1co)

La suscripción mensual o anual se cobra en n1co. `/admin/links` también puede
armar un pago único (desarrollo o Tarjeta NFC) con `N1CO_CHECKOUT_API_KEY` o
con `POST /PaymentLinks`. La tarjeta y el 3DS no pasan por este servidor.

Sin `N1CO_CLIENT_ID` / `N1CO_CLIENT_SECRET`, `/pricing` abre el checkout
simulado en `/checkout/preview` y `/admin/links` genera enlaces de prueba.
Con las credenciales de sandbox o producción:

```bash
npm run n1co:setup-plans
npm run db:migrate
```

El script imprime `N1CO_LINK_*` y `N1CO_PLAN_*`. El webhook es
`/api/webhooks/n1co`. La reconciliación diaria es `GET /api/cron/n1co-sync`
(header `Authorization: Bearer $CRON_SECRET`).

## Pendientes / notas

- Contacto actualizado: `info@iagodigital.com` y WhatsApp
  (`wa.me/50489809800`).
- Agregar `public/og-image.png` (1200×630) y `public/favicon.ico` antes
  de lanzar — el layout ya los referencia.
- El grid de `Services.tsx` está pensado para agregar un cuarto pilar
  (Logística) más adelante sin rediseñar nada — solo agrega un objeto
  más al array `services`.
- Copy en español como idioma principal; la estructura de componentes
  hace sencillo agregar un toggle de inglés después si hace falta.
- Todas las animaciones respetan `prefers-reduced-motion` (ver
  `globals.css` y el hero, que además usa `useReducedMotion` de Framer
  Motion para desactivar el parallax).
