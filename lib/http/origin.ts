export function requestOrigin(request: Request): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) {
    return "https://www.iagodigital.com";
  }
  const forwarded = request.headers.get("x-forwarded-proto");
  const proto = forwarded ?? (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
