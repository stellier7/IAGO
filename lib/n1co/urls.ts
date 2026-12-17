const ALLOWED_HOSTS = new Set([
  "pay.n1co.shop",
  "pay-sandbox.n1co.shop",
  "pay.n1co.com",
  "pay-sandbox.n1co.com",
]);

export function isAllowedN1coPaymentUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") {
    return false;
  }
  const host = url.hostname.toLowerCase();
  if (ALLOWED_HOSTS.has(host)) {
    return true;
  }
  return host.endsWith(".n1co.shop") || host.endsWith(".n1co.com");
}
