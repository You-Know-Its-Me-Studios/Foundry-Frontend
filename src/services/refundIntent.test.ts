// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import {
  clearAccountRefundIntents,
  clearRefundIntent,
  definitiveRefundFailure,
  readRefundIntent,
  saveRefundIntent,
  type RefundScope,
} from "./refundIntent";

const scope: RefundScope = {
  application: "foundry",
  profileId: "account-profile-a",
  system: "marketplace",
  orderId: "order-a",
  showcase: false,
};
const intent = {
  requestId: "canonical-attempt-a",
  reason: "The agreed product refund.",
  allocations: [{ lineId: "line-a", amount: 125 }],
};
beforeEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

it("recovers the same submitted body across reopen while isolating actor, app, order, system and environment", () => {
  expect(saveRefundIntent(scope, intent)).toBe(true);
  expect(readRefundIntent(scope)).toEqual(intent);
  for (const other of [
    { ...scope, application: "alloy" as const },
    { ...scope, profileId: "account-profile-b" },
    { ...scope, orderId: "order-b" },
    { ...scope, system: "core" as const },
    { ...scope, showcase: true },
  ])
    expect(readRefundIntent(other)).toBeUndefined();
  clearRefundIntent(scope);
  const separate = { ...intent, requestId: "separate-deliberate-attempt-b" };
  saveRefundIntent(scope, separate);
  expect(readRefundIntent(scope)).toEqual(separate);
});

it("clears only the affected account/application on session removal", () => {
  saveRefundIntent(scope, intent);
  const other = { ...scope, profileId: "account-profile-b" };
  saveRefundIntent(other, intent);
  saveRefundIntent({ ...scope, application: "alloy" }, intent);
  clearAccountRefundIntents("foundry", scope.profileId);
  expect(readRefundIntent(scope)).toBeUndefined();
  expect(readRefundIntent(other)).toEqual(intent);
  expect(readRefundIntent({ ...scope, application: "alloy" })).toEqual(intent);
});

it("reports unavailable storage and retains uncertainty after transport/server/conflict failures", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage blocked");
  });
  expect(saveRefundIntent(scope, intent)).toBe(false);
  expect(readRefundIntent(scope)).toBeUndefined();
  for (const code of ["NETWORK", "STORAGE", "CONFLICT", "TIMEOUT"])
    expect(definitiveRefundFailure({ code })).toBe(false);
  for (const code of ["VALIDATION", "PERMISSION", "NOT_FOUND"])
    expect(definitiveRefundFailure({ code })).toBe(true);
});
