"use client";

import { useState, type FormEvent } from "react";
import type { BillingCycle, PlanKey } from "@/lib/pricing/amounts";

interface CheckoutFormProps {
  planKey: PlanKey;
  billingCycle: BillingCycle;
  planName: string;
  recurringLabel: string;
  setupFeeLabel: string;
}

export default function CheckoutForm({
  planKey,
  billingCycle,
  planName,
  recurringLabel,
  setupFeeLabel,
}: CheckoutFormProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/n1co/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planKey,
          billingCycle,
          customerName,
          customerEmail,
          customerPhone,
        }),
      });
      const payload = (await response.json()) as { message?: string; paymentLinkUrl?: string };
      if (!response.ok || !payload.paymentLinkUrl) {
        setError(payload.message ?? "No pudimos abrir el checkout.");
        setPending(false);
        return;
      }
      window.location.assign(payload.paymentLinkUrl);
    } catch {
      setError("No pudimos contactar el servidor. Intenta de nuevo.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4 text-left">
      <label className="block text-sm text-ink">
        Nombre
        <input
          required
          name="customerName"
          value={customerName}
          onChange={(event) => setCustomerName(event.target.value)}
          autoComplete="name"
          className="mt-1 w-full rounded-xl border border-ink-line/20 bg-white px-4 py-3 text-ink outline-none ring-coral focus:ring-2"
        />
      </label>
      <label className="block text-sm text-ink">
        Email
        <input
          required
          type="email"
          name="customerEmail"
          value={customerEmail}
          onChange={(event) => setCustomerEmail(event.target.value)}
          autoComplete="email"
          className="mt-1 w-full rounded-xl border border-ink-line/20 bg-white px-4 py-3 text-ink outline-none ring-coral focus:ring-2"
        />
      </label>
      <label className="block text-sm text-ink">
        Teléfono <span className="text-mute">(opcional)</span>
        <input
          name="customerPhone"
          value={customerPhone}
          onChange={(event) => setCustomerPhone(event.target.value)}
          autoComplete="tel"
          className="mt-1 w-full rounded-xl border border-ink-line/20 bg-white px-4 py-3 text-ink outline-none ring-coral focus:ring-2"
        />
      </label>
      <p className="text-sm text-mute">
        Vas a autorizar la suscripción {planName} de {recurringLabel} en la
        página de n1co. El desarrollo ({setupFeeLabel}) no se cobra ahí.
      </p>
      {error ? (
        <p className="text-sm text-coral" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-bone transition hover:bg-coral disabled:opacity-60"
      >
        {pending ? "Abriendo n1co…" : "Continuar a n1co"}
      </button>
    </form>
  );
}
