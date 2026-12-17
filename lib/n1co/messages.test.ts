import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCheckoutLinkPayload, buildPaymentLinkPayload, checkoutApiBaseUrl } from "./checkout-link.ts";
import {
  buildWhatsappMessage,
  linkDeliveryMode,
  previewCheckoutUrl,
  type IssuedLink,
} from "./messages.ts";

describe("one-time payment link payloads", () => {
  it("uses the CheckoutLink hosts and the v3 payment-link body", () => {
    assert.equal(checkoutApiBaseUrl("sandbox"), "https://api-pay-sandbox.n1co.shop/api");
    assert.equal(checkoutApiBaseUrl("production"), "https://api-pay.n1co.shop/api");
    assert.deepEqual(
      buildCheckoutLinkPayload({
        orderReference: "iago_1",
        orderName: "Tarjeta NFC iAGO",
        orderDescription: "Pago único",
        amount: 25,
        successUrl: "https://www.iagodigital.com/welcome",
        cancelUrl: "https://www.iagodigital.com/pricing",
        metadata: [{ name: "charge", value: "one_time" }],
      }),
      {
        orderReference: "iago_1",
        orderName: "Tarjeta NFC iAGO",
        orderDescription: "Pago único",
        amount: 25,
        successUrl: "https://www.iagodigital.com/welcome",
        cancelUrl: "https://www.iagodigital.com/pricing",
        metadata: [{ name: "charge", value: "one_time" }],
      },
    );
    assert.deepEqual(
      buildPaymentLinkPayload({
        name: "Desarrollo SEO",
        description: "Pago único de desarrollo",
        amount: 800,
        locationCode: "  ",
      }),
      {
        name: "Desarrollo SEO",
        description: "Pago único de desarrollo",
        amount: 800,
      },
    );
  });

  it("stays in preview until the credentials for that link exist", () => {
    assert.equal(linkDeliveryMode({ kind: "subscription", v3: false, checkoutApi: true }), "preview");
    assert.equal(linkDeliveryMode({ kind: "bundle", v3: true, checkoutApi: false }), "live");
    assert.equal(linkDeliveryMode({ kind: "onetime", v3: false, checkoutApi: false }), "preview");
    assert.equal(linkDeliveryMode({ kind: "onetime", v3: false, checkoutApi: true }), "live");
  });

  it("puts both bundle links in one WhatsApp message", () => {
    const links: IssuedLink[] = [
      {
        role: "development",
        label: "Desarrollo SEO",
        url: "https://preview.example/dev",
        amountLabel: "$800",
        charge: "one_time",
        orderReference: "iago_dev",
      },
      {
        role: "subscription",
        label: "SEO",
        url: "https://preview.example/sub",
        amountLabel: "$55/mes",
        charge: "recurring",
        orderReference: "iago_sub",
      },
    ];
    const message = buildWhatsappMessage({ customerName: "Ana", kind: "bundle", links });
    assert.match(message, /pago único \$800/);
    assert.match(message, /suscripción \$55\/mes/);
    assert.match(message, /https:\/\/preview\.example\/dev/);
    assert.match(message, /https:\/\/preview\.example\/sub/);
    const preview = previewCheckoutUrl("https://preview.example", {
      charge: "one_time",
      title: "Tarjeta NFC iAGO",
      amountUsd: 25,
      cycle: null,
      planKey: "nfc",
      custom: true,
      note: "none",
      orderReference: "iago_nfc",
      customerName: "Ana",
      customerEmail: "ana@example.com",
    });
    assert.match(preview, /charge=one_time/);
    assert.match(preview, /amount=25/);
    assert.match(preview, /custom=1/);
  });
});
