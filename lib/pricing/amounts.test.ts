import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  PLAN_AMOUNTS,
  PLAN_ID_ENV,
  PLAN_LIST,
  SUBSCRIPTION_LINK_ENV,
  formatUsd,
  readPlanSelection,
  readSubscriptionLinkId,
  recurringUsd,
} from "./amounts.ts";

describe("plan amounts", () => {
  it("keeps the agreed USD list prices", () => {
    assert.deepEqual(
      PLAN_LIST.map((plan) => ({
        key: plan.key,
        setup: plan.setupFeeUsd,
        month: plan.monthlyUsd,
        year: plan.annualUsd,
      })),
      [
        { key: "basico", setup: 400, month: 35, year: 350 },
        { key: "seo", setup: 800, month: 55, year: 550 },
        { key: "ia", setup: 1200, month: 120, year: 1200 },
      ],
    );
    assert.equal(recurringUsd(PLAN_AMOUNTS.seo, "month"), 55);
    assert.equal(recurringUsd(PLAN_AMOUNTS.ia, "year"), 1200);
    assert.equal(formatUsd(1200), "$1,200");
  });

  it("rejects unknown plan selections", () => {
    assert.equal(readPlanSelection({ plan: "enterprise", cycle: "month" }).ok, false);
    assert.equal(readPlanSelection({ plan: "basico", cycle: "week" }).ok, false);
    const selected = readPlanSelection({ plan: "seo", cycle: "year" });
    assert.equal(selected.ok, true);
    if (selected.ok) {
      assert.deepEqual(selected.selection, { planKey: "seo", billingCycle: "year" });
    }
  });

  it("reads positive integer subscription link ids", () => {
    assert.equal(
      readSubscriptionLinkId("basico", "month", { N1CO_LINK_BASICO_MONTH: "352" }),
      352,
    );
    assert.equal(
      readSubscriptionLinkId("basico", "month", { N1CO_LINK_BASICO_MONTH: "nope" }),
      null,
    );
  });

  it("matches the setup script catalog", () => {
    const script = readFileSync(
      new URL("../../scripts/setup-n1co-plans.mjs", import.meta.url),
      "utf8",
    );
    for (const plan of PLAN_LIST) {
      assert.match(script, new RegExp(`setupFeeUsd: ${plan.setupFeeUsd}`));
      assert.match(script, new RegExp(`monthlyUsd: ${plan.monthlyUsd}`));
      assert.match(script, new RegExp(`annualUsd: ${plan.annualUsd}`));
      assert.match(script, new RegExp(SUBSCRIPTION_LINK_ENV[plan.key].month));
      assert.match(script, new RegExp(SUBSCRIPTION_LINK_ENV[plan.key].year));
      assert.match(script, new RegExp(PLAN_ID_ENV[plan.key].month));
      assert.match(script, new RegExp(PLAN_ID_ENV[plan.key].year));
    }
  });
});
