import { headers } from "next/headers";

/**
 * Reads the visitor country from Vercel's geo header when available.
 * Pricing uses it to pick the regional list (GB, IE, AU). Absent or
 * unknown countries fall back to USD.
 */
export function getCountryCodeFromHeaders(): string | undefined {
  const country = headers().get("x-vercel-ip-country");
  if (!country || country === "XX") {
    return undefined;
  }
  return country;
}
