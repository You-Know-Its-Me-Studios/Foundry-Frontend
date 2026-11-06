import { expect, it } from "vitest";
import { safeAuthenticationDestination } from "./authentication";
it("preserves internal destinations while rejecting redirect escapes and sign-in loops", () => {
  expect(
    safeAuthenticationDestination("/alloy/messages?thread=isolated", "alloy"),
  ).toBe("/alloy/messages?thread=isolated");
  expect(safeAuthenticationDestination("/alloy/messages?thread=isolated", "foundry")).toBe("/workspace");
  for (const value of [
    null,
    undefined,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/sign-in/mfa",
    "/\nexample.com",
    "/\t/example.com",
  ])
    expect(safeAuthenticationDestination(value)).toBe("/workspace");
});
