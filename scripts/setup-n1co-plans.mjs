#!/usr/bin/env node
/**
 * Creates the 6 n1co plans and subscription links (3 tiers x monthly/annual).
 * Prints the env vars Santiago should set in Vercel.
 *
 * Prices must stay in sync with lib/pricing/amounts.ts.
 *
 * Usage:
 *   N1CO_CLIENT_ID=... N1CO_CLIENT_SECRET=... N1CO_LOCATION_ID=123 \
 *   N1CO_ENVIRONMENT=sandbox \
 *   N1CO_SUCCESS_URL=https://www.iagodigital.com/welcome \
 *   N1CO_CURRENCY=USD \
 *   node scripts/setup-n1co-plans.mjs
 *
 * Set N1CO_CURRENCY=HNL to create the plans in lempiras. The USD list prices
 * are converted with USD_TO_HNL_RATE or NEXT_PUBLIC_USD_TO_HNL_RATE (default 25.5).
 *
 * The one-time development fee is NOT created in n1co. It is collected manually.
 */

const PLANS = [
  { key: "basico", name: "Básico", setupFeeUsd: 400, monthlyUsd: 35, annualUsd: 350 },
  { key: "seo", name: "SEO", setupFeeUsd: 800, monthlyUsd: 55, annualUsd: 550 },
  { key: "ia", name: "Automatizado con IA", setupFeeUsd: 1200, monthlyUsd: 120, annualUsd: 1200 },
];

const ENV_KEYS = {
  basico: {
    month: { plan: "N1CO_PLAN_BASICO_MONTH", link: "N1CO_LINK_BASICO_MONTH" },
    year: { plan: "N1CO_PLAN_BASICO_YEAR", link: "N1CO_LINK_BASICO_YEAR" },
  },
  seo: {
    month: { plan: "N1CO_PLAN_SEO_MONTH", link: "N1CO_LINK_SEO_MONTH" },
    year: { plan: "N1CO_PLAN_SEO_YEAR", link: "N1CO_LINK_SEO_YEAR" },
  },
  ia: {
    month: { plan: "N1CO_PLAN_IA_MONTH", link: "N1CO_LINK_IA_MONTH" },
    year: { plan: "N1CO_PLAN_IA_YEAR", link: "N1CO_LINK_IA_YEAR" },
  },
};

const TERMS =
  "La suscripción se renueva según el ciclo elegido hasta que la canceles por WhatsApp. El pago único de desarrollo no está incluido en este cobro y se coordina aparte.";

function fail(message) {
  console.error(message);
  process.exit(1);
}

const clientId = process.env.N1CO_CLIENT_ID?.trim();
const clientSecret = process.env.N1CO_CLIENT_SECRET?.trim();
const locationId = Number(process.env.N1CO_LOCATION_ID?.trim());
const environment = process.env.N1CO_ENVIRONMENT === "production" ? "production" : "sandbox";
const baseUrl =
  environment === "production"
    ? "https://api.n1co.com/api/v3"
    : "https://api-sandbox.n1co.shop/api/v3";
const successUrl =
  process.env.N1CO_SUCCESS_URL?.trim() || "https://www.iagodigital.com/welcome";
const cancelUrl = process.env.N1CO_CANCEL_URL?.trim() || "https://www.iagodigital.com/pricing";

if (!clientId || !clientSecret) {
  fail("N1CO_CLIENT_ID and N1CO_CLIENT_SECRET are required.");
}
if (!Number.isInteger(locationId) || locationId <= 0) {
  fail("N1CO_LOCATION_ID is required (branch id from the n1co portal → Settings → Branches).");
}

const currency = (process.env.N1CO_CURRENCY || "USD").trim().toUpperCase();
if (currency !== "USD" && currency !== "HNL") {
  fail("N1CO_CURRENCY must be USD or HNL.");
}
const usdToHnlRate = Number(
  process.env.USD_TO_HNL_RATE || process.env.NEXT_PUBLIC_USD_TO_HNL_RATE || "25.5",
);
if (currency === "HNL" && (!Number.isFinite(usdToHnlRate) || usdToHnlRate <= 0)) {
  fail("Set USD_TO_HNL_RATE or NEXT_PUBLIC_USD_TO_HNL_RATE to a positive number when N1CO_CURRENCY=HNL.");
}

function chargeAmount(usd) {
  if (currency === "USD") {
    return usd;
  }
  return Math.round(usd * usdToHnlRate * 100) / 100;
}

let cachedToken = null;
let tokenExpiresAt = 0;

async function accessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }
  const response = await fetch(`${baseUrl}/Token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  const text = await response.text();
  if (!response.ok) {
    fail(`Token request failed (${response.status}). Check the client id and secret.`);
  }
  const payload = JSON.parse(text);
  if (!payload.accessToken) {
    fail("Token response did not include accessToken.");
  }
  cachedToken = payload.accessToken;
  const expiresIn = Number(payload.expiresIn ?? 300);
  tokenExpiresAt = Date.now() + Math.max(0, expiresIn - 60) * 1000;
  return cachedToken;
}

async function api(path, body) {
  const token = await accessToken();
  const response = await fetch(`${baseUrl}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) {
    fail(`${path} failed (${response.status}): ${text.slice(0, 400)}`);
  }
  return text ? JSON.parse(text) : null;
}

function planBody(name, description, amount, billingCycleType) {
  return {
    name,
    description,
    amount,
    billingCycleType,
    billingCyclesNumber: 1,
    cyclesToBillBeforeAllowCancelation: null,
    termsAndConditions: TERMS,
    subscriberLimit: null,
    enrollmentEndDate: null,
    subscriptionEndDate: null,
    billingDay: null,
    locationId,
  };
}

function linkBody(name, description, amount, billingCycleType) {
  return {
    ...planBody(name, description, amount, billingCycleType),
    successUrl,
    cancelUrl,
  };
}

const existingPlans = await api("/Plans/all");
const plansByName = new Map(
  (Array.isArray(existingPlans) ? existingPlans : []).map((plan) => [plan.name, plan]),
);

const lines = [
  `# n1co ${environment} catalog in ${currency}. Development fees are collected manually and are not in n1co.`,
  currency === "HNL" ? `# USD to HNL rate: ${usdToHnlRate}` : "# Amounts are the USD list prices.",
  `# setup fees (USD, not sent to n1co): ${PLANS.map((plan) => `${plan.name} $${plan.setupFeeUsd}`).join(", ")}`,
];

for (const plan of PLANS) {
  for (const cycle of ["month", "year"]) {
    const amountUsd = cycle === "month" ? plan.monthlyUsd : plan.annualUsd;
    const amount = chargeAmount(amountUsd);
    const cycleLabel = cycle === "month" ? "mensual" : "anual";
    const cycleType = cycle === "month" ? "Month" : "Year";
    const name = `IAGO ${plan.name} ${cycleLabel}`;
    const description = `Suscripción ${cycleLabel} de hosting y plan ${plan.name}. El pago único de desarrollo ($${plan.setupFeeUsd}) se coordina aparte y no se cobra aquí.`;
    const keys = ENV_KEYS[plan.key][cycle];

    let planId = plansByName.get(name)?.planId ?? null;
    if (!planId) {
      const created = await api("/Plans", planBody(name, description, amount, cycleType));
      planId = created.planId;
      console.log(`Created plan ${name} → ${planId}`);
    } else {
      console.log(`Reused plan ${name} → ${planId}`);
    }

    const existingLink = process.env[keys.link]?.trim();
    let linkId = existingLink || null;
    if (!linkId) {
      const created = await api(
        "/SubscriptionLinks",
        linkBody(name, description, amount, cycleType),
      );
      linkId = String(created.id);
      console.log(`Created subscription link ${name} → ${linkId}`);
    } else {
      console.log(`Reused subscription link ${name} → ${linkId}`);
    }

    lines.push(`${keys.plan}=${planId}`);
    lines.push(`${keys.link}=${linkId}`);
  }
}

console.log("\n# Paste these into Vercel:\n");
console.log(lines.join("\n"));
console.log(
  "\nDevelopment fees stay outside n1co. Point the n1co webhook to https://<your-domain>/api/webhooks/n1co and set N1CO_WEBHOOK_SECRET.",
);
