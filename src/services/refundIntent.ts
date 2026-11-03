import type { Application } from "./application";

export interface RefundIntent {
  requestId: string;
  reason: string;
  amount?: number;
  ticketId?: string;
  allocations?: { lineId: string; amount: number }[];
}
export interface RefundScope {
  application: Application;
  profileId: string;
  system: "core" | "marketplace";
  orderId: string;
  showcase: boolean;
}
const prefix = (application: Application, profileId?: string) =>
  `foundry:refund-intent:${application}:${profileId ? encodeURIComponent(profileId) + ":" : ""}`;
const key = (scope: RefundScope) =>
  `${prefix(scope.application, scope.profileId)}${scope.showcase ? "showcase" : "connected"}:${scope.system}:${encodeURIComponent(scope.orderId)}`;
const validAmount = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** An account/application-bound retry pointer, never evidence of a completed refund. */
export function readRefundIntent(scope: RefundScope): RefundIntent | undefined {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(key(scope)) || "null",
    ) as RefundIntent | null;
    if (
      !value ||
      typeof value.requestId !== "string" ||
      !value.requestId ||
      typeof value.reason !== "string" ||
      (value.amount !== undefined && !validAmount(value.amount)) ||
      (value.ticketId !== undefined && typeof value.ticketId !== "string")
    )
      return;
    if (
      value.allocations !== undefined &&
      (!Array.isArray(value.allocations) ||
        value.allocations.some(
          (row) => typeof row?.lineId !== "string" || !validAmount(row.amount),
        ))
    )
      return;
    return value;
  } catch {
    return;
  }
}
export function saveRefundIntent(
  scope: RefundScope,
  intent: RefundIntent,
): boolean {
  try {
    sessionStorage.setItem(key(scope), JSON.stringify(intent));
    return true;
  } catch {
    return false;
  }
}
export function clearRefundIntent(scope: RefundScope): void {
  try {
    sessionStorage.removeItem(key(scope));
  } catch {
    /* Session storage may be unavailable; the in-memory intent remains scoped to this page. */
  }
}
export function clearAccountRefundIntents(
  application: Application,
  profileId?: string,
): void {
  try {
    const start = prefix(application, profileId);
    for (const name of Object.keys(sessionStorage))
      if (name.startsWith(start)) sessionStorage.removeItem(name);
  } catch {
    /* No stored orientation can be read while storage is unavailable. */
  }
}
export const definitiveRefundFailure = (error: unknown) =>
  ["VALIDATION", "PERMISSION", "NOT_FOUND"].includes(
    String((error as { code?: string })?.code),
  );
