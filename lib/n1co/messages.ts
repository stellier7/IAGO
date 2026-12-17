export type ChargeType = "recurring" | "one_time";

export type AdminLinkKind = "subscription" | "bundle" | "onetime";

export type IssuedLinkRole = "subscription" | "development" | "onetime";

export interface IssuedLink {
  role: IssuedLinkRole;
  label: string;
  url: string;
  amountLabel: string;
  charge: ChargeType;
  orderReference: string;
}

export function isAdminLinkKind(value: string | null | undefined): value is AdminLinkKind {
  return value === "subscription" || value === "bundle" || value === "onetime";
}

export function linkDeliveryMode(input: {
  kind: AdminLinkKind;
  v3: boolean;
  checkoutApi: boolean;
}): "preview" | "live" {
  switch (input.kind) {
    case "subscription":
    case "bundle":
      return input.v3 ? "live" : "preview";
    case "onetime":
      return input.v3 || input.checkoutApi ? "live" : "preview";
    default: {
      const exhaustive: never = input.kind;
      return exhaustive;
    }
  }
}

export function previewCheckoutUrl(
  origin: string,
  input: {
    charge: ChargeType;
    title: string;
    amountUsd: number;
    cycle: "month" | "year" | null;
    planKey: string | null;
    custom: boolean;
    note: "setup_separate" | "none";
    orderReference: string;
    customerName: string;
    customerEmail: string;
  },
): string {
  const params = new URLSearchParams({
    charge: input.charge,
    title: input.title,
    amount: String(input.amountUsd),
    ref: input.orderReference,
    source: "custom_link",
    name: input.customerName,
    email: input.customerEmail,
    note: input.note,
  });
  if (input.cycle) {
    params.set("cycle", input.cycle);
  }
  if (input.planKey) {
    params.set("plan", input.planKey);
  }
  if (input.custom) {
    params.set("custom", "1");
  }
  return `${origin.replace(/\/$/, "")}/checkout/preview?${params.toString()}`;
}

export function buildWhatsappMessage(input: {
  customerName: string;
  kind: AdminLinkKind;
  links: IssuedLink[];
}): string {
  const first = input.links[0];
  switch (input.kind) {
    case "subscription": {
      if (!first) {
        return "";
      }
      return [
        `Hola ${input.customerName}, te comparto el enlace para la suscripción ${first.label} (${first.amountLabel}).`,
        "Este enlace cobra solo la suscripción recurrente en n1co. El pago único de desarrollo se coordina aparte.",
        first.url,
      ].join("\n\n");
    }
    case "bundle": {
      const lines = [
        `Hola ${input.customerName}, te comparto dos enlaces de n1co. El pago único y la suscripción no caben en un solo link.`,
        "",
      ];
      input.links.forEach((link, index) => {
        const chargeLabel = link.charge === "one_time" ? "pago único" : "suscripción";
        lines.push(`${index + 1}. ${link.label} — ${chargeLabel} ${link.amountLabel}`);
        lines.push(link.url);
        lines.push("");
      });
      return lines.join("\n").trim();
    }
    case "onetime": {
      if (!first) {
        return "";
      }
      return [
        `Hola ${input.customerName}, te comparto el enlace de pago único por ${first.label} (${first.amountLabel}). Este cobro no se renueva.`,
        first.url,
      ].join("\n\n");
    }
    default: {
      const exhaustive: never = input.kind;
      return exhaustive;
    }
  }
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
