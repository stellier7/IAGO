import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTokenFresh, requestAccessToken, tokenExpiryBufferMs, type TokenCacheBox } from "./token.ts";

describe("n1co access token", () => {
  it("keeps a one minute buffer without discarding a short-lived token immediately", () => {
    assert.equal(tokenExpiryBufferMs(3600), 60_000);
    assert.equal(tokenExpiryBufferMs(10), 5_000);
    const cache = { accessToken: "secret-token", expiresAtMs: 10_000 };
    assert.equal(isTokenFresh(cache, 9_999), true);
    assert.equal(isTokenFresh(cache, 10_000), false);
    assert.equal(isTokenFresh(null, 0), false);
  });

  it("caches the token and does not return it to a second caller after expiry", async () => {
    const calls: string[] = [];
    const fetcher: typeof fetch = async (input) => {
      calls.push(String(input));
      return new Response(JSON.stringify({ accessToken: "tok_live", expiresIn: 120 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const cache: TokenCacheBox = { current: null };
    const first = await requestAccessToken({
      baseUrl: "https://api-sandbox.n1co.shop/api/v3",
      clientId: "id",
      clientSecret: "secret",
      fetcher,
      nowMs: 0,
      cache,
    });
    const second = await requestAccessToken({
      baseUrl: "https://api-sandbox.n1co.shop/api/v3",
      clientId: "id",
      clientSecret: "secret",
      fetcher,
      nowMs: 1_000,
      cache,
    });
    assert.equal(first, "tok_live");
    assert.equal(second, "tok_live");
    assert.deepEqual(calls, ["https://api-sandbox.n1co.shop/api/v3/Token"]);

    await requestAccessToken({
      baseUrl: "https://api-sandbox.n1co.shop/api/v3/",
      clientId: "id",
      clientSecret: "secret",
      fetcher,
      nowMs: 120_000,
      cache,
    });
    assert.equal(calls.length, 2);
  });
});
