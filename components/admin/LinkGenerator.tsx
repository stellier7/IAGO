"use client";

import { useState, type FormEvent } from "react";
import {
  PLAN_LIST,
  cycleNoun,
  formatUsd,
  recurringUsd,
  type BillingCycle,
  type PlanKey,
} from "@/lib/pricing/amounts";

interface LinkGeneratorProps {
  requiresAdmin: boolean;
  n1coConfigured: boolean;
}

interface LinkResult {
  mode: "preview" | "live";
  paymentLinkUrl: string;
  whatsappUrl: string;
  whatsappText: string;
  orderReference: string;
}

export default function LinkGenerator({ requiresAdmin, n1coConfigured }: LinkGeneratorProps) {
  const [planKey, setPlanKey] = useState<PlanKey>("seo");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("month");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [adminSecret, setAdminSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<LinkResult | null>(null);
  const [copied, setCopied] = useState(false);

  const blocked = n1coConfigured && !requiresAdmin;
  const previewMode = !n1coConfigured || !requiresAdmin;
  const plan = PLAN_LIST.find((item) => item.key === planKey) ?? PLAN_LIST[0];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setCopied(false);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (requiresAdmin) {
        headers.Authorization = `Bearer ${adminSecret}`;
      }
      const response = await fetch("/api/admin/n1co/links", {
        method: "POST",
        headers,
        body: JSON.stringify({ planKey, billingCycle, customerName, customerEmail }),
      });
      const payload = (await response.json()) as LinkResult & { message?: string };
      if (!response.ok || !payload.paymentLinkUrl) {
        setError(payload.message ?? "No pudimos generar el enlace.");
        setResult(null);
        return;
      }
      setResult(payload);
    } catch {
      setError("No pudimos contactar el servidor.");
    } finally {
      setPending(false);
    }
  }

  async function copyLink() {
    if (!result) {
      return;
    }
    try {
      await navigator.clipboard.writeText(result.paymentLinkUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      {previewMode ? (
        <div className="mb-6 rounded-2xl border border-coral/40 bg-coral/10 px-5 py-4 text-sm text-ink" role="status">
          <p className="font-medium text-coral">Modo vista previa</p>
          <p className="mt-2">
            {blocked
              ? "Las credenciales de n1co ya están, pero falta ADMIN_SECRET. No generamos enlaces reales hasta que esa clave proteja esta página."
              : !n1coConfigured
                ? "Aún no están las credenciales de n1co. Puedes armar el enlace, copiarlo y abrirlo: lleva al checkout simulado, sin cobro. Cuando pegues N1CO_CLIENT_ID, N1CO_CLIENT_SECRET y los N1CO_LINK_* en Vercel, este mismo formulario creará el enlace real."
                : "ADMIN_SECRET no está configurado. Esta herramienta está abierta en este despliegue. Configúrala antes de usar enlaces reales."}
          </p>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-ink-line/15 bg-white p-8">
        <label className="block text-sm text-ink">
          Plan
          <select
            value={planKey}
            onChange={(event) => setPlanKey(event.target.value as PlanKey)}
            className="mt-1 w-full rounded-xl border border-ink-line/20 bg-white px-4 py-3"
          >
            {PLAN_LIST.map((item) => (
              <option key={item.key} value={item.key}>
                {item.displayName} · desarrollo {formatUsd(item.setupFeeUsd)} aparte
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
        </fieldset>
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
        <p className="text-xs text-mute">
          El enlace cobra solo la suscripción ({formatUsd(recurringUsd(plan, billingCycle))}/
          {cycleNoun(billingCycle)}). El desarrollo ({formatUsd(plan.setupFeeUsd)}) se acuerda
          por WhatsApp y no entra a n1co.
        </p>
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
          {pending ? "Generando…" : "Generar enlace"}
        </button>
      </form>

      {result ? (
        <div className="mt-6 rounded-2xl border border-ink-line/15 bg-white p-6">
          <p className="text-xs font-medium uppercase tracking-widest text-coral">
            {result.mode === "preview" ? "Enlace de prueba" : "Enlace de n1co"}
          </p>
          <p className="mt-3 break-all text-sm text-ink">{result.paymentLinkUrl}</p>
          <p className="mt-2 text-xs text-mute">Referencia {result.orderReference}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={copyLink}
              className="rounded-full border border-ink px-4 py-2 text-sm text-ink"
            >
              {copied ? "Copiado" : "Copiar enlace"}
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
          <pre className="mt-4 overflow-hidden whitespace-pre-wrap break-all rounded-xl bg-bone p-4 text-xs text-mute">
            {result.whatsappText}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
