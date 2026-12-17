import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cronAuthorized, resolveAdminLinkAccess } from "./access.ts";
import { billingModeFromEnv, n1coBaseUrl, resolveN1coEnvironment } from "./config.ts";
import { cleanEmail, isPlausibleEmail } from "./customer.ts";
import { createOrderReference } from "./reference.ts";
import { canonicalSubscriptionStatus, isFailedRenewal } from "./status.ts";
import { isAllowedN1coPaymentUrl } from "./urls.ts";
import { buildSubscriptionOrderPayload } from "./payloads.ts";

describe("n1co access gates", () => {
  it("stays in preview until both credentials exist", () => {
    assert.equal(billingModeFromEnv({}), "preview");
    assert.equal(billingModeFromEnv({ N1CO_CLIENT_ID: "id" }), "preview");
    assert.equal(
      billingModeFromEnv({ N1CO_CLIENT_ID: "id", N1CO_CLIENT_SECRET: "secret" }),
      "live",
    );
    assert.equal(resolveN1coEnvironment(undefined), "sandbox");
    assert.equal(resolveN1coEnvironment("production"), "production");
    assert.equal(n1coBaseUrl("sandbox"), "https://api-sandbox.n1co.shop/api/v3");
    assert.equal(n1coBaseUrl("production"), "https://api.n1co.com/api/v3");
  });

  it("requires the admin secret before creating live links", () => {
    assert.deepEqual(
      resolveAdminLinkAccess({
        adminSecret: undefined,
        n1coConfigured: false,
        authorizationHeader: null,
      }),
      { ok: true, mode: "preview" },
    );
    assert.deepEqual(
      resolveAdminLinkAccess({
        adminSecret: undefined,
        n1coConfigured: true,
        authorizationHeader: null,
      }),
      { ok: false, status: 503, error: "admin_secret_required" },
    );
    assert.deepEqual(
      resolveAdminLinkAccess({
        adminSecret: "s3cret",
        n1coConfigured: true,
        authorizationHeader: "Bearer wrong",
      }),
      { ok: false, status: 401, error: "unauthorized" },
    );
    assert.deepEqual(
      resolveAdminLinkAccess({
        adminSecret: "s3cret",
        n1coConfigured: true,
        authorizationHeader: "Bearer s3cret",
      }),
      { ok: true, mode: "live" },
    );
    assert.deepEqual(
      resolveAdminLinkAccess({
        adminSecret: undefined,
        n1coConfigured: false,
        checkoutApiConfigured: true,
        authorizationHeader: null,
      }),
      { ok: false, status: 503, error: "admin_secret_required" },
    );
    assert.equal(cronAuthorized("Bearer cron", "cron"), true);
    assert.equal(cronAuthorized("Bearer cron", ""), false);
  });

  it("accepts only https n1co payment URLs", () => {
    assert.equal(isAllowedN1coPaymentUrl("https://pay-sandbox.n1co.shop/pl/abc"), true);
    assert.equal(isAllowedN1coPaymentUrl("https://pay.n1co.com/pl/abc"), true);
    assert.equal(isAllowedN1coPaymentUrl("http://pay.n1co.com/pl/abc"), false);
    assert.equal(isAllowedN1coPaymentUrl("https://evil.example/pl/abc"), false);
  });

  it("normalizes customer email and renewal status", () => {
    assert.equal(isPlausibleEmail("ana@example.com"), true);
    assert.equal(cleanEmail(" Ana@Example.com "), "ana@example.com");
    assert.equal(cleanEmail("not-an-email"), null);
    assert.equal(canonicalSubscriptionStatus("Inactive"), "inactive");
    assert.equal(canonicalSubscriptionStatus("Canceled"), "cancelled");
    assert.equal(isFailedRenewal("active", "inactive"), true);
    assert.equal(isFailedRenewal("cancelled", "inactive"), false);
  });

  it("builds a unique order reference and the subscription order body", () => {
    const first = createOrderReference(1_700_000_000_000);
    const second = createOrderReference(1_700_000_000_000);
    assert.match(first, /^iago_[a-z0-9]+_[a-f0-9]{8}$/);
    assert.notEqual(first, second);
    assert.deepEqual(
      buildSubscriptionOrderPayload({
        subscriptionLinkId: 352,
        orderReference: first,
        metadata: [{ name: "planKey", value: "basico" }],
      }),
      {
        subscriptionLinkId: 352,
        orderReference: first,
        metadata: [{ name: "planKey", value: "basico" }],
      },
    );
  });
});
