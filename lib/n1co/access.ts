import { timingSafeEqual } from "node:crypto";

export type AdminLinkAccess =
  | { ok: true; mode: "preview" | "live" }
  | { ok: false; status: 401 | 503; error: "unauthorized" | "admin_secret_required" };

export function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function bearerToken(authorizationHeader: string | null): string {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    return "";
  }
  return authorizationHeader.slice("Bearer ".length).trim();
}

/**
 * Live link generation requires ADMIN_SECRET.
 * With no n1co credentials, the tool stays in preview mode and only asks
 * for the secret when one is configured.
 */
export function resolveAdminLinkAccess(input: {
  adminSecret: string | undefined;
  n1coConfigured: boolean;
  checkoutApiConfigured?: boolean;
  authorizationHeader: string | null;
}): AdminLinkAccess {
  const secret = input.adminSecret?.trim() ?? "";
  const liveCapable = input.n1coConfigured || input.checkoutApiConfigured === true;
  if (liveCapable && !secret) {
    return { ok: false, status: 503, error: "admin_secret_required" };
  }
  if (secret && !safeEqual(bearerToken(input.authorizationHeader), secret)) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  return { ok: true, mode: input.n1coConfigured ? "live" : "preview" };
}

export function cronAuthorized(
  authorizationHeader: string | null,
  cronSecret: string | undefined,
): boolean {
  const secret = cronSecret?.trim() ?? "";
  if (!secret) {
    return false;
  }
  return safeEqual(bearerToken(authorizationHeader), secret);
}
