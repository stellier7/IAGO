import { NextResponse } from "next/server";
import { billingModeFromEnv, isN1coConfigured, resolveN1coEnvironment } from "@/lib/n1co/config";
import { isDatabaseConfigured } from "@/lib/db/client";
import { PLAN_LIST, readSubscriptionLinkId } from "@/lib/pricing/amounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const links = Object.fromEntries(
    PLAN_LIST.map((plan) => [
      plan.key,
      {
        month: readSubscriptionLinkId(plan.key, "month") !== null,
        year: readSubscriptionLinkId(plan.key, "year") !== null,
      },
    ]),
  );

  return NextResponse.json({
    ok: true,
    provider: "n1co",
    mode: billingModeFromEnv(),
    environment: resolveN1coEnvironment(process.env.N1CO_ENVIRONMENT),
    credentialsConfigured: isN1coConfigured(),
    webhookSecretConfigured: Boolean(process.env.N1CO_WEBHOOK_SECRET?.trim()),
    databaseConfigured: isDatabaseConfigured(),
    linksConfigured: links,
    plans: PLAN_LIST.map((plan) => ({
      planKey: plan.key,
      setupFeeUsd: plan.setupFeeUsd,
      monthlyUsd: plan.monthlyUsd,
      annualUsd: plan.annualUsd,
    })),
  });
}
