// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { authenticationResultDestination, safeApplicationDestination } from "./application";
import { isGlintPage } from "./origins";

// jsdom serves these tests from localhost, which serves Glint under /glint as local development does.
afterEach(() => window.history.replaceState(null, "", "/"));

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

it("sends a Glint sign-in without a requested page to Glint's home, which has no /workspace", () => {
  window.history.replaceState(null, "", "/glint/sign-in");
  expect(safeApplicationDestination(null, "foundry")).toBe("/glint");
  expect(safeApplicationDestination("/alloy/messages", "foundry")).toBe("/glint");
  expect(safeApplicationDestination("/sign-in/mfa", "foundry")).toBe("/glint");
  // A page that was asked for is kept, and so is the destination the server returns.
  expect(safeApplicationDestination("/glint/games/kiln-run", "foundry")).toBe("/glint/games/kiln-run");
  expect(authenticationResultDestination("/glint", "foundry", "/glint")).toBe("/glint");
  expect(authenticationResultDestination(undefined, "foundry", "/glint")).toBe("/glint");
  // Foundry's own sign-in keeps the Workspace.
  window.history.replaceState(null, "", "/sign-in");
  expect(safeApplicationDestination(null, "foundry")).toBe("/workspace");
});

it("knows a Glint page on Glint's own host and under /glint where Glint is served under a path", () => {
  expect(isGlintPage("/", "glint.joinfoundry.xyz")).toBe(true);
  expect(isGlintPage("/sign-in", "glint.joinfoundry.xyz")).toBe(true);
  expect(isGlintPage("/glint/sign-in", "localhost")).toBe(true);
  expect(isGlintPage("/sign-in", "localhost")).toBe(false);
  expect(isGlintPage("/glint", "joinfoundry.xyz")).toBe(false);
  expect(isGlintPage("/", "alloy.joinfoundry.xyz")).toBe(false);
});
