// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import {
  clearApplicationSetupReturns,
  clearSetupReturn,
  rememberSetupReturn,
  restoredSetupNext,
  validatedSetupReturn
} from "./setupReturn";
import { setupReturnDestination } from "../domain/application";
beforeEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

it("recovers only validated nonsecret task location for the same account and app", () => {
  const next = "/projects/example/roles/sound?mode=application#application",
    path = `/onboarding?app=foundry&next=${encodeURIComponent(next)}`;
  rememberSetupReturn(path, "foundry", "account-one");
  expect(restoredSetupNext("foundry", "account-one")).toBe(next);
  expect(restoredSetupNext("foundry", "account-two")).toBeUndefined();
  expect(restoredSetupNext("alloy", "account-one")).toBeUndefined();
  expect(
    setupReturnDestination(
      { setupReturn: { application: "foundry", profileId: "account-one", next } },
      "foundry",
      "account-one"
    )
  ).toBe(path);
  expect(
    setupReturnDestination(
      { setupReturn: { application: "foundry", profileId: "account-one", next } },
      "foundry",
      "account-two"
    )
  ).toBeUndefined();
  clearSetupReturn("foundry", "account-one");
  expect(restoredSetupNext("foundry", "account-one")).toBeUndefined();
});
it("rejects external setup paths and safely normalizes nested cross-app or auth destinations", () => {
  expect(validatedSetupReturn("https://example.test/onboarding", "foundry")).toBeUndefined();
  expect(validatedSetupReturn("/alloy/onboarding?next=/alloy/messages", "foundry")).toBeUndefined();
  expect(validatedSetupReturn("/onboarding?app=alloy&next=/projects", "foundry")).toBeUndefined();
  for (const next of [
    "https://example.test",
    "//example.test",
    "/alloy/messages",
    "/sign-in?token=not-stored"
  ]) {
    rememberSetupReturn(`/onboarding?next=${encodeURIComponent(next)}`, "foundry", "account");
    expect(restoredSetupNext("foundry", "account")).toBe("/workspace");
    expect(sessionStorage.getItem("foundry:setup-return:foundry:account")).not.toContain("token");
  }
});
it("clears explicit application logout orientation without touching other applications", () => {
  rememberSetupReturn("/onboarding?next=/projects", "foundry", "one");
  rememberSetupReturn("/onboarding?next=/people", "foundry", "two");
  rememberSetupReturn("/alloy/onboarding?app=alloy&next=/alloy/messages", "alloy", "one");
  clearApplicationSetupReturns("foundry");
  expect(restoredSetupNext("foundry", "one")).toBeUndefined();
  expect(restoredSetupNext("foundry", "two")).toBeUndefined();
  expect(restoredSetupNext("alloy", "one")).toBe("/alloy/messages");
});
