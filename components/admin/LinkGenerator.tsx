"use client";

import { useState, type FormEvent } from "react";
import {
  NFC_PRESET,
  PLAN_LIST,
  cycleNoun,
  formatPayPreview,
  formatUsd,
  recurringUsd,
  type BillingCycle,
  type PlanKey,
} from "@/lib/pricing/amounts";

type LinkKind = "subscription" | "bundle" | "onetime";

interface LinkGeneratorProps {
  requiresAdmin: boolean;
  v3Configured: boolean;
  checkoutConfigured: boolean;
  usdToHnlRate: number;
}

interface IssuedLink {
  role: "subscription" | "development" | "onetime";
  label: string;
  url: string;
  amountLabel: string;
  charge: "recurring" | "one_time";
  orderReference: string;
}

interface LinkResult {
  mode: "preview" | "live";
  kind: LinkKind;
  paymentLinkUrl: string;
  links: IssuedLink[];
  whatsappUrl: string;
  whatsappText: string;
  orderReference: string;
}

function MoneyHint({ amount, rate }: { amount: string; rate: number }) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  return <span className="mt-1 block text-xs text-mute">{formatPayPreview(value, rate)}</span>;
}

const KINDS: Array<{ id: LinkKind; label: string; hint: string }> = [
  {
    id: "subscription",
    label: "Solo suscripción",
    hint: "El desarrollo se transfiere aparte.",
  },
  {
    id: "bundle",
    label: "Desarrollo + suscripción",
    hint: "Dos enlaces: pago único y suscripción.",
  },
  {
    id: "onetime",
    label: "Pago único",
    hint: "Tarjeta NFC u otro concepto.",
  },
];

export default function LinkGenerator({
  requiresAdmin,
  v3Configured,
  checkoutConfigured,
  usdToHnlRate,
}: LinkGeneratorProps) {
  const [kind, setKind] = useState<LinkKind>("subscription");
  const [planKey, setPlanKey] = useState<PlanKey>("seo");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("month");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customPrice, setCustomPrice] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [customSetupAmount, setCustomSetupAmount] = useState("");
  const [description, setDescription] = useState("");
  const [itemName, setItemName] = useState<string>(NFC_PRESET.title);
  const [oneTimeAmount, setOneTimeAmount] = useState(String(NFC_PRESET.amountUsd));
  const [adminSecret, setAdminSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<LinkResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const liveCapable = v3Configured || checkoutConfigured;
  const blocked = liveCapable && !requiresAdmin;
  const previewMode = !v3Configured || !requiresAdmin;
  const plan = PLAN_LIST.find((item) => item.key === planKey) ?? PLAN_LIST[0];
  const needsPlan = kind !== "onetime";

  function applyNfcPreset() {
    setItemName(NFC_PRESET.title);
    setOneTimeAmount(String(NFC_PRESET.amountUsd));
  }

  function enableCustomPrice() {
    setCustomPrice(true);
    setCustomAmount(String(recurringUsd(plan, billingCycle)));
    setCustomSetupAmount(String(plan.setupFeeUsd));
  }

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setCopied(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (requiresAdmin) {
        headers.Authorization = `Bearer ${adminSecret}`;
      }
      const response = await fetch("/api/admin/n1co/links", {
        method: "POST",
        headers,
        body: JSON.stringify({
          kind,
          planKey,
          billingCycle,
          customerName,
          customerEmail,
          customPrice,
          amount: kind === "onetime" ? oneTimeAmount : customPrice ? customAmount : undefined,
          setupAmount: kind === "bundle" && customPrice ? customSetupAmount : undefined,
          description: description.trim() || undefined,
          itemName: kind === "onetime" ? itemName : undefined,
        }),
      });
      const payload = (await response.json()) as LinkResult & { message?: string };
      if (!response.ok || !payload.paymentLinkUrl) {
        setError(payload.message ?? "No pudimos generar el enlace.");
        setResult(null);
        return;
      }
      setResult({
        ...payload,
        links: payload.links ?? [
          {
            role: "subscription",
            label: "Enlace",
            url: payload.paymentLinkUrl,
            amountLabel: "",
            charge: "recurring",
            orderReference: payload.orderReference,
          },
        ],
      });
    } catch {
      setError("No pudimos contactar el servidor.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      {previewMode ? (
        <div
          className="mb-6 rounded-2xl border border-coral/40 bg-coral/10 px-5 py-4 text-sm text-ink"
          role="status"
        >
          <p className="font-medium text-coral">Modo vista previa</p>
          <p className="mt-2">
            {blocked
              ? "Hay credenciales de n1co, pero falta ADMIN_SECRET. No generamos enlaces reales hasta que esa clave proteja esta página."
              : !v3Configured
                ? "Sin N1CO_CLIENT_ID y N1CO_CLIENT_SECRET los enlaces abren el checkout simulado. Un pago único también puede usar N1CO_CHECKOUT_API_KEY. Nada se cobra en esta vista."
                : "ADMIN_SECRET no está configurado. Esta herramienta está abierta en este despliegue."}
          </p>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border border-ink-line/15 bg-white p-8">
        <fieldset>
          <legend className="text-sm font-medium text-ink">Tipo de enlace</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {KINDS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setKind(option.id);
                  setResult(null);
                }}
                className={`rounded-2xl border px-3 py-3 text-left text-sm ${
                  kind === option.id ? "border-ink bg-ink text-bone" : "border-ink-line/20 text-ink"
                }`}
              >
                <span className="block font-medium">{option.label}</span>
                <span className={`mt-1 block text-xs ${kind === option.id ? "text-bone/70" : "text-mute"}`}>
                  {option.hint}
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        {needsPlan ? (
          <>
            <label className="block text-sm text-ink">
              Plan
              <select
                value={planKey}
                onChange={(event) => setPlanKey(event.target.value as PlanKey)}
                className="mt-1 w-full rounded-xl border border-ink-line/20 bg-white px-4 py-3"
              >
                {PLAN_LIST.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.displayName} · desarrollo {formatUsd(item.setupFeeUsd)} ·{" "}
                    {formatUsd(recurringUsd(item, billingCycle))}/{cycleNoun(billingCycle)}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend className="text-sm text-ink">Ciclo de la suscripción</legend>
              <div className="mt-2 flex gap-2">
                {(["month", "year"] as const).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setBillingCycle(cycle)}
                    className={`rounded-full px-4 py-2 text-sm ${
                      billingCycle === cycle ? "bg-ink text-bone" : "border border-ink-line/20 text-ink"
                    }`}
                  >
                    {formatUsd(recurringUsd(plan, cycle))}/{cycleNoun(cycle)}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-mute">
                {formatPayPreview(recurringUsd(plan, billingCycle), usdToHnlRate)} /{" "}
                {cycleNoun(billingCycle)}
              </p>
            </fieldset>
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={applyNfcPreset}
                className="rounded-full bg-ink px-4 py-2 text-sm text-bone"
              >
                Tarjeta NFC
              </button>
              <button
                type="button"
                onClick={() => {
                  setItemName("");
                  setOneTimeAmount("");
                }}
                className="rounded-full border border-ink-line/20 px-4 py-2 text-sm text-ink"
              >
                Otro concepto
              </button>
            </div>
            <label className="block text-sm text-ink">
              Concepto
              <input
                required
                value={itemName}
                onChange={(event) => setItemName(event.target.value)}
                className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
              />
            </label>
            <label className="block text-sm text-ink">
              Monto (USD)
              <input
                required
                inputMode="decimal"
                value={oneTimeAmount}
                onChange={(event) => setOneTimeAmount(event.target.value)}
                className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
              />
              <MoneyHint amount={oneTimeAmount} rate={usdToHnlRate} />
            </label>
          </div>
        )}

        <label className="flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={customPrice}
            onChange={(event) => {
              if (event.target.checked) {
                enableCustomPrice();
              } else {
                setCustomPrice(false);
              }
            }}
            className="mt-1"
          />
          <span>
            <span className="font-medium">Precio personalizado</span>
            <span className="mt-1 block text-mute">
              Cambia el monto de lista y, si quieres, la descripción. En vivo, una suscripción
              distinta crea un link nuevo en n1co.
            </span>
          </span>
        </label>

        {customPrice && needsPlan ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {kind === "bundle" ? (
              <label className="block text-sm text-ink">
                Desarrollo (USD)
                <input
                  required
                  inputMode="decimal"
                  value={customSetupAmount}
                  onChange={(event) => setCustomSetupAmount(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
                />
                <MoneyHint amount={customSetupAmount} rate={usdToHnlRate} />
              </label>
            ) : null}
            <label className="block text-sm text-ink">
              Suscripción (USD)
              <input
                required
                inputMode="decimal"
                value={customAmount}
                onChange={(event) => setCustomAmount(event.target.value)}
                className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
              />
              <MoneyHint amount={customAmount} rate={usdToHnlRate} />
            </label>
          </div>
        ) : null}

        {customPrice ? (
          <label className="block text-sm text-ink">
            Descripción <span className="text-mute">(opcional)</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
            />
          </label>
        ) : null}

        <label className="block text-sm text-ink">
          Nombre del cliente
          <input
            required
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
          />
        </label>
        <label className="block text-sm text-ink">
          Email del cliente
          <input
            required
            type="email"
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
          />
        </label>
        {requiresAdmin ? (
          <label className="block text-sm text-ink">
            ADMIN_SECRET
            <input
              required
              type="password"
              value={adminSecret}
              onChange={(event) => setAdminSecret(event.target.value)}
              autoComplete="current-password"
              className="mt-1 w-full rounded-xl border border-ink-line/20 px-4 py-3"
            />
          </label>
        ) : null}
        {error ? (
          <p className="text-sm text-coral" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending || blocked}
          className="w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-bone transition hover:bg-coral disabled:opacity-60"
        >
          {pending ? "Generando…" : kind === "bundle" ? "Generar dos enlaces" : "Generar enlace"}
        </button>
      </form>

      {result ? (
        <div className="mt-6 space-y-4 rounded-2xl border border-ink-line/15 bg-white p-6">
          <p className="text-xs font-medium uppercase tracking-widest text-coral">
            {result.mode === "preview" ? "Enlace de prueba" : "Enlace de n1co"}
          </p>
          {result.links.map((link) => (
            <div key={link.orderReference} className="rounded-xl bg-bone p-4">
              <p className="text-sm font-medium text-ink">
                {link.label}{" "}
                <span className="font-normal text-mute">
                  · {link.charge === "one_time" ? "pago único" : "suscripción"} {link.amountLabel}
                </span>
              </p>
              <p className="mt-2 break-all text-sm text-ink">{link.url}</p>
              <button
                type="button"
                onClick={() => copyText(link.orderReference, link.url)}
                className="mt-3 rounded-full border border-ink px-4 py-2 text-sm text-ink"
              >
                {copied === link.orderReference ? "Copiado" : "Copiar este enlace"}
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => copyText("message", result.whatsappText)}
              className="rounded-full border border-ink px-4 py-2 text-sm text-ink"
            >
              {copied === "message" ? "Mensaje copiado" : "Copiar mensaje"}
            </button>
            <a
              href={result.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-ink px-4 py-2 text-sm text-bone"
            >
              Abrir WhatsApp
            </a>
          </div>
          <pre className="overflow-hidden whitespace-pre-wrap break-all rounded-xl bg-bone p-4 text-xs text-mute">
            {result.whatsappText}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
