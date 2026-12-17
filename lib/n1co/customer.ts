const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isPlausibleEmail(value: string): boolean {
  const email = value.trim();
  return email.length <= 320 && EMAIL_PATTERN.test(email);
}

export function cleanPersonName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) {
    return null;
  }
  return name.slice(0, 120);
}

export function cleanPhone(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const phone = value.trim();
  if (!phone) {
    return null;
  }
  return phone.slice(0, 40);
}

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const email = value.trim().toLowerCase();
  if (!isPlausibleEmail(email)) {
    return null;
  }
  return email;
}
