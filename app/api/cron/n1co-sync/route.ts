import { NextResponse } from "next/server";
import {
  isDatabaseConfigured,
  listSubscriptionsToReconcile,
  updateSubscriptionFromRemote,
} from "@/lib/db/billing";
import { cronAuthorized } from "@/lib/n1co/access";
import { getSubscription, N1coApiError } from "@/lib/n1co/client";
import { isN1coConfigured } from "@/lib/n1co/config";
import { canonicalSubscriptionStatus, isFailedRenewal } from "@/lib/n1co/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseTimestamp(value: string | null): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(request: Request): Promise<Response> {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!isN1coConfigured()) {
    return NextResponse.json({ ok: true, skipped: "n1co_not_configured", checked: 0, updated: 0, lapsed: [] });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: true, skipped: "database_not_configured", checked: 0, updated: 0, lapsed: [] });
  }

  const rows = await listSubscriptionsToReconcile();
  const lapsed: Array<{ id: string; from: string; to: string }> = [];
  const errors: Array<{ id: string; status: number | null }> = [];
  let updated = 0;

  for (const row of rows) {
    try {
      const remote = await getSubscription(row.n1co_subscription_id);
      const nextStatus = canonicalSubscriptionStatus(remote.subscriptionStatus);
      if (isFailedRenewal(row.status, nextStatus)) {
        lapsed.push({ id: row.id, from: row.status, to: nextStatus });
        console.info(
          `[n1co] Renewal lapsed for subscription ${row.n1co_subscription_id}: ${row.status} → ${nextStatus}`,
        );
      }
      await updateSubscriptionFromRemote({
        id: row.id,
        status: nextStatus,
        amountCents: remote.amount === null ? null : Math.round(remote.amount * 100),
        currency: remote.currencyCode,
        periodStart: parseTimestamp(remote.currentPeriodStart),
        periodEnd: parseTimestamp(remote.currentPeriodEnd),
      });
      updated += 1;
    } catch (error) {
      const status = error instanceof N1coApiError ? error.status : null;
      console.error(`[n1co] Sync failed for ${row.n1co_subscription_id}:`, error instanceof N1coApiError ? error.detail : error);
      errors.push({ id: row.id, status });
    }
  }

  return NextResponse.json({
    ok: errors.length === 0,
    checked: rows.length,
    updated,
    lapsed,
    errors,
  });
}
