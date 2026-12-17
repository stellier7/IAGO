import { n1coBaseUrl, readN1coCredentials, resolveN1coEnvironment } from "@/lib/n1co/config";
import { requestAccessToken, type TokenCacheBox } from "@/lib/n1co/token";

const cache: TokenCacheBox = { current: null };

/** Server-only. Never import this module from a client component. */
export async function getAccessToken(): Promise<string> {
  const credentials = readN1coCredentials();
  if (!credentials) {
    throw new Error("n1co credentials are not configured.");
  }

  return requestAccessToken({
    baseUrl: n1coBaseUrl(resolveN1coEnvironment(process.env.N1CO_ENVIRONMENT)),
    clientId: credentials.clientId,
    clientSecret: credentials.clientSecret,
    cache,
  });
}

export function clearAccessTokenCache(): void {
  cache.current = null;
}
