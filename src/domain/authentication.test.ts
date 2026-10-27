import { expect, it } from "vitest";
import { safeAuthenticationDestination } from "./authentication";
it("preserves internal destinations while rejecting redirect escapes and sign-in loops", () => {
  expect(
    safeAuthenticationDestination("/workspace/messages?thread=isolated"),
  ).toBe("/workspace/messages?thread=isolated");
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
