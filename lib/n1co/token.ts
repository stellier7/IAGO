export const TOKEN_EXPIRY_BUFFER_MS = 60_000;

export interface TokenCache {
  accessToken: string;
  expiresAtMs: number;
}

export interface TokenCacheBox {
  current: TokenCache | null;
}

interface TokenResponse {
  accessToken?: string;
  expiresIn?: number;
}

export function tokenExpiryBufferMs(expiresInSeconds: number): number {
  const lifetimeMs = Math.max(0, expiresInSeconds) * 1000;
  return Math.min(TOKEN_EXPIRY_BUFFER_MS, Math.max(0, lifetimeMs - 5_000));
}

export function isTokenFresh(
  cache: TokenCache | null,
  nowMs: number,
): boolean {
  if (!cache) {
    return false;
  }
  return nowMs < cache.expiresAtMs;
}

export async function requestAccessToken(input: {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  fetcher?: typeof fetch;
  nowMs?: number;
  cache?: TokenCacheBox;
}): Promise<string> {
  const nowMs = input.nowMs ?? Date.now();
  const cached = input.cache?.current ?? null;
  if (cached && isTokenFresh(cached, nowMs)) {
    return cached.accessToken;
  }

  const fetcher = input.fetcher ?? fetch;
  const response = await fetcher(`${input.baseUrl.replace(/\/$/, "")}/Token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      clientId: input.clientId,
      clientSecret: input.clientSecret,
    }),
    cache: "no-store",
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`n1co token request failed (${response.status})`);
  }

  let payload: TokenResponse;
  try {
    payload = JSON.parse(text) as TokenResponse;
  } catch {
    throw new Error("n1co token response was not JSON.");
  }

  if (!payload.accessToken || typeof payload.expiresIn !== "number") {
    throw new Error("n1co token response did not include accessToken and expiresIn.");
  }

  const bufferMs = tokenExpiryBufferMs(payload.expiresIn);
  const next: TokenCache = {
    accessToken: payload.accessToken,
    expiresAtMs: nowMs + payload.expiresIn * 1000 - bufferMs,
  };
  if (input.cache) {
    input.cache.current = next;
  }
  return next.accessToken;
}
