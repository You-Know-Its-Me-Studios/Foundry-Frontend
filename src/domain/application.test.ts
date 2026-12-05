import { expect, it } from "vitest";
import { safeApplicationDestination } from "./application";
it("preserves internal destinations while rejecting redirect escapes and sign-in loops", () => {
  expect(safeApplicationDestination("/alloy/messages?thread=isolated", "foundry")).toBe("/workspace");
  expect(safeApplicationDestination("/alloy/messages?thread=isolated", "alloy")).toBe(
    "/alloy/messages?thread=isolated"
  );
  for (const value of [
    null,
    undefined,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/sign-in/mfa",
    "/\nexample.com",
    "/\t/example.com"
  ])
    expect(safeApplicationDestination(value, "foundry")).toBe("/workspace");
});
