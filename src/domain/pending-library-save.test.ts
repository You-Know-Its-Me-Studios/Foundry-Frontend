// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { bindPendingSave, clearPendingSave, readPendingSave, startPendingSave } from "./pending-library-save";

const choice = {
  productId: "product-1",
  licenseId: "personal",
  acceptanceText: "I accept the displayed product, license, update and refund terms.",
  acceptedAt: new Date().toISOString()
};
beforeEach(() => localStorage.clear());

it("binds a choice only to the first account created after it", () => {
  expect(startPendingSave(choice)).toBe(true);
  expect(readPendingSave("product-1")?.profileId).toBeUndefined();
  bindPendingSave("new-member");
  bindPendingSave("someone-else");
  expect(readPendingSave("product-1")?.profileId).toBe("new-member");
  expect(readPendingSave("product-2")).toBeNull();
  clearPendingSave();
  expect(readPendingSave("product-1")).toBeNull();
});

it("forgets a choice after seven days", () => {
  startPendingSave({ ...choice, acceptedAt: new Date(Date.now() - 8 * 86400000).toISOString() });
  expect(readPendingSave("product-1")).toBeNull();
});
