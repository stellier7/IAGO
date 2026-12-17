export function canonicalSubscriptionStatus(status: string | null | undefined): string {
  const value = (status ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  switch (value) {
    case "active":
      return "active";
    case "inactive":
      return "inactive";
    case "cancelled":
    case "canceled":
      return "cancelled";
    case "pending":
      return "pending";
    case "confirmed":
      return "confirmed";
    case "past_due":
    case "pastdue":
      return "past_due";
    case "":
      return "unknown";
    default:
      return value;
  }
}

export function isReconcileCandidate(status: string): boolean {
  return status === "active" || status === "pending" || status === "confirmed";
}

export function isFailedRenewal(previous: string, remote: string): boolean {
  if (!isReconcileCandidate(previous)) {
    return false;
  }
  return (
    remote === "inactive" ||
    remote === "cancelled" ||
    remote === "past_due" ||
    remote === "failed" ||
    remote === "unpaid"
  );
}
