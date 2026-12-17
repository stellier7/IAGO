import { NextResponse } from "next/server";
import {
  applySubscriptionWebhook,
  deleteWebhookEvent,
  isDatabaseConfigured,
  recordWebhookEvent,
} from "@/lib/db/billing";
import {
  classifyWebhook,
  dedupKey,
  parseWebhookEvent,
  payloadHash,
  verifyWebhookSignature,
  type WebhookAction,
} from "@/lib/n1co/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handledStatus(action: WebhookAction): string {
  switch (action.kind) {
    case "ignore":
      return "ignored";
    case "confirm":
    case "payment":
    case "cancel":
      return action.subscriptionId ? "processed" : "ignored";
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.N1CO_WEBHOOK_SECRET?.trim() ?? "";
  if (!secret) {
    console.error("[n1co] Webhook rejected because N1CO_WEBHOOK_SECRET is not set.");
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 401 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-h4b-hmac-sha256");
  if (!verifyWebhookSignature(secret, rawBody, signature)) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const event = parseWebhookEvent(parsedJson);
  if (!event) {
    console.info("[n1co] Ignoring webhook without a type.");
    return NextResponse.json({ received: true, ignored: true });
  }

  const action = classifyWebhook(event);
  if (action.kind === "ignore") {
    console.info(`[n1co] Ignoring unknown event type ${action.type}`);
  }

  const eventId = dedupKey(request.headers.get("x-h4b-event-id"), rawBody);
  if (!isDatabaseConfigured()) {
    console.info(`[n1co] Webhook ${event.type} verified. Database is not configured, so it was not stored.`);
    return NextResponse.json({ received: true, stored: false });
  }

  let recorded: "new" | "duplicate";
  try {
    recorded = await recordWebhookEvent({
      eventId,
      eventType: event.type,
      payloadHash: payloadHash(rawBody),
      payload: parsedJson,
      status: handledStatus(action),
    });
  } catch (error) {
    console.error("[n1co] Failed to store webhook event:", error);
    return NextResponse.json({ error: "database_unavailable" }, { status: 500 });
  }

  if (recorded === "duplicate") {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    switch (action.kind) {
      case "confirm":
      case "payment":
      case "cancel":
        if (action.subscriptionId) {
          await applySubscriptionWebhook(action);
        } else {
          console.error(`[n1co] ${action.type} did not include subscriptionId.`);
        }
        break;
      case "ignore":
        break;
      default: {
        const exhaustive: never = action;
        console.error("[n1co] Unhandled webhook action", exhaustive);
      }
    }
  } catch (error) {
    console.error(`[n1co] Handler failed for ${event.type}:`, error);
    await deleteWebhookEvent(eventId).catch((deleteError) => {
      console.error("[n1co] Failed to release webhook event for retry:", deleteError);
    });
    return NextResponse.json({ error: "handler_failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
