import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  classifyWebhook,
  dedupKey,
  parseWebhookEvent,
  signWebhookBody,
  verifyWebhookSignature,
} from "./webhook.ts";

const secret = "whsec_test";
const body = JSON.stringify({
  subscriptionId: "242",
  description: "New subscription confirmation",
  metadata: {
    SubscriptionLinkId: "352",
    SubscriptionId: "242",
    SubscriptionPrice: "35.00",
    BuyerName: "Ana Ruiz",
    BuyerEmail: "ana@example.com",
    BuyerPhone: "+50489809800",
    OrderId: "42932",
    OrderReference: "iago_ref",
    planKey: "seo",
    billingCycle: "month",
  },
  type: "SubscriptionPayment",
});

describe("n1co webhooks", () => {
  it("verifies the base64 HMAC of the raw body", () => {
    const header = createHmac("sha256", secret).update(body).digest("base64");
    assert.equal(signWebhookBody(secret, body), header);
    assert.equal(verifyWebhookSignature(secret, body, header), true);
    assert.equal(verifyWebhookSignature(secret, body, `${header}x`), false);
    assert.equal(verifyWebhookSignature(secret, body, null), false);
    assert.equal(verifyWebhookSignature("", body, header), false);
  });

  it("dedupes on the event id and falls back to a payload hash", () => {
    assert.equal(dedupKey("8841", body), "8841");
    assert.equal(dedupKey("  ", body), dedupKey(null, body));
    assert.match(dedupKey(null, body), /^hash:[a-f0-9]{64}$/);
    assert.notEqual(dedupKey(null, body), dedupKey(null, `${body} `));
  });

  it("classifies subscription events and ignores unknown types", () => {
    const event = parseWebhookEvent(JSON.parse(body));
    assert.ok(event);
    const action = classifyWebhook(event);
    assert.equal(action.kind, "payment");
    if (action.kind === "payment") {
      assert.equal(action.subscriptionId, "242");
      assert.equal(action.customerEmail, "ana@example.com");
      assert.equal(action.amountCents, 3500);
      assert.equal(action.planKey, "seo");
      assert.equal(action.orderReference, "iago_ref");
    }

    const confirmation = parseWebhookEvent({ ...JSON.parse(body), type: "SubscriptionConfirmation" });
    assert.equal(confirmation && classifyWebhook(confirmation).kind, "confirm");
    const cancelled = parseWebhookEvent({ ...JSON.parse(body), type: "SubscriptionCancelled" });
    assert.equal(cancelled && classifyWebhook(cancelled).kind, "cancel");
    const unknown = parseWebhookEvent({ type: "SuccessPayment", metadata: {} });
    assert.equal(unknown && classifyWebhook(unknown).kind, "ignore");
    assert.equal(parseWebhookEvent({ description: "no type" }), null);
  });
});
