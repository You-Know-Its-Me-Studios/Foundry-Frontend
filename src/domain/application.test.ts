// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { authenticationResultDestination, safeApplicationDestination } from "./application";
import { isPlayPage } from "./origins";

// jsdom serves these tests from localhost, which serves Glint under /play as local development does.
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
  window.history.replaceState(null, "", "/play/sign-in");
  expect(safeApplicationDestination(null, "foundry")).toBe("/play");
  expect(safeApplicationDestination("/alloy/messages", "foundry")).toBe("/play");
  expect(safeApplicationDestination("/sign-in/mfa", "foundry")).toBe("/play");
  // A page that was asked for is kept, and so is the destination the server returns.
  expect(safeApplicationDestination("/play/games/kiln-run", "foundry")).toBe("/play/games/kiln-run");
  expect(authenticationResultDestination("/play", "foundry", "/play")).toBe("/play");
  expect(authenticationResultDestination(undefined, "foundry", "/play")).toBe("/play");
  // Foundry's own sign-in keeps the Workspace.
  window.history.replaceState(null, "", "/sign-in");
  expect(safeApplicationDestination(null, "foundry")).toBe("/workspace");
});

it("knows a Glint page on Glint's own host and under /play where Glint is served under a path", () => {
  expect(isPlayPage("/", "glint.joinfoundry.xyz")).toBe(true);
  expect(isPlayPage("/sign-in", "glint.joinfoundry.xyz")).toBe(true);
  expect(isPlayPage("/play/sign-in", "localhost")).toBe(true);
  expect(isPlayPage("/sign-in", "localhost")).toBe(false);
  expect(isPlayPage("/play", "joinfoundry.xyz")).toBe(false);
  expect(isPlayPage("/", "alloy.joinfoundry.xyz")).toBe(false);
});
