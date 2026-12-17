import { randomBytes } from "node:crypto";

export function createOrderReference(nowMs = Date.now()): string {
  return `iago_${nowMs.toString(36)}_${randomBytes(4).toString("hex")}`;
}
