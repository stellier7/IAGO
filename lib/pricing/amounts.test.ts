import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  PLAN_AMOUNTS,
  PLAN_ID_ENV,
  PLAN_LIST,
  SUBSCRIPTION_LINK_ENV,
  formatPayPreview,
  formatUsd,
  readCheckoutPreview,
  readUsdToHnlRate,
  readPlanSelection,
  readPositiveUsd,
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
    assert.equal(formatUsd(25.5), "$25.50");
    assert.equal(
      formatPayPreview(35, 25.5),
      "~$35.00 USD (aprox. L 892.50 HNL)",
    );
    assert.equal(readUsdToHnlRate(undefined), 25.5);
    assert.equal(readUsdToHnlRate("26"), 26);
    assert.equal(readUsdToHnlRate("nope"), 25.5);
    assert.equal(readPositiveUsd("25.5"), 25.5);
    assert.equal(readPositiveUsd("0"), null);
    assert.equal(readPositiveUsd("-4"), null);
  });

  it("describes one-time and custom preview checkouts", () => {
    const legacy = readCheckoutPreview({ plan: "seo", cycle: "year" });
    assert.equal(legacy.ok, true);
    if (legacy.ok) {
      assert.equal(legacy.view.chargeKind, "recurring");
      assert.equal(legacy.view.amountUsd, 550);
      assert.equal(legacy.view.setupFeeUsd, 800);
      assert.equal(legacy.view.custom, false);
    }

    const nfc = readCheckoutPreview({
      charge: "one_time",
      title: "Tarjeta NFC iAGO",
      amount: "25",
      custom: "1",
    });
    assert.equal(nfc.ok, true);
    if (nfc.ok) {
      assert.equal(nfc.view.chargeKind, "one_time");
      assert.equal(nfc.view.title, "Tarjeta NFC iAGO");
      assert.equal(nfc.view.amountUsd, 25);
      assert.equal(nfc.view.setupFeeUsd, null);
    }

    const custom = readCheckoutPreview({
      charge: "recurring",
      plan: "basico",
      cycle: "month",
      title: "Retainer Básico",
      amount: "80",
      custom: "1",
      note: "none",
    });
    assert.equal(custom.ok, true);
    if (custom.ok) {
      assert.equal(custom.view.amountUsd, 80);
      assert.equal(custom.view.title, "Retainer Básico");
      assert.equal(custom.view.custom, true);
      assert.equal(custom.view.setupFeeUsd, null);
    }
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
    assert.match(script, /N1CO_CURRENCY/);
    assert.match(script, /USD_TO_HNL_RATE/);
    assert.match(script, /NEXT_PUBLIC_USD_TO_HNL_RATE/);
    assert.match(script, /25\.5/);
  });
});
