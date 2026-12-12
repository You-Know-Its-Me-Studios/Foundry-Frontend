// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { authenticationResultDestination, safeApplicationDestination } from "./application";
import {
  alloyPath,
  canonicalDestination,
  foundryUrl,
  glintPath,
  glintUrl,
  isGlintPage,
  renderingOnHost,
  servesGlintUnderPath
} from "./origins";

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

it("serves Foundry, Alloy (/alloy/*), and Glint (/glint/*) on one unified domain", () => {
  expect(servesGlintUnderPath("joinfoundry.xyz")).toBe(true);
  expect(servesGlintUnderPath("localhost")).toBe(true);
  expect(servesGlintUnderPath("glint.joinfoundry.xyz")).toBe(false);

  expect(isGlintPage("/", "glint.joinfoundry.xyz")).toBe(true);
  expect(isGlintPage("/sign-in", "glint.joinfoundry.xyz")).toBe(true);
  expect(isGlintPage("/glint/sign-in", "localhost")).toBe(true);
  expect(isGlintPage("/sign-in", "localhost")).toBe(false);
  expect(isGlintPage("/glint", "joinfoundry.xyz")).toBe(true);
  expect(isGlintPage("/glint/games/voltbreach", "joinfoundry.xyz")).toBe(true);
  expect(isGlintPage("/", "alloy.joinfoundry.xyz")).toBe(false);

  renderingOnHost("joinfoundry.xyz", () => {
    expect(glintUrl("/")).toBe("/glint");
    expect(glintUrl("/jams")).toBe("/glint/jams");
    expect(glintUrl("/glint/studio")).toBe("/glint/studio");
    expect(glintPath("/")).toBe("/glint");
    expect(glintPath("/games/voltbreach")).toBe("/glint/games/voltbreach");
    expect(alloyPath("/alloy")).toBe("/alloy");
    expect(alloyPath("/alloy/pulse")).toBe("/alloy/pulse");
    expect(alloyPath("/communities")).toBe("/alloy/communities");
    expect(foundryUrl("/marketplace")).toBe("/marketplace");
    expect(safeApplicationDestination(null, "alloy")).toBe("/alloy");
  });

  expect(canonicalDestination("/alloy/messages", "joinfoundry.xyz")).toBe("/alloy/messages");
  expect(canonicalDestination("/glint/jams", "joinfoundry.xyz")).toBe("/glint/jams");
  expect(canonicalDestination("https://alloy.joinfoundry.xyz/", "joinfoundry.xyz")).toBe("/alloy");
  expect(canonicalDestination("https://alloy.joinfoundry.xyz/pulse?tag=shipped", "joinfoundry.xyz")).toBe(
    "/alloy/pulse?tag=shipped"
  );
  expect(canonicalDestination("https://glint.joinfoundry.xyz/", "joinfoundry.xyz")).toBe("/glint");
  expect(canonicalDestination("https://glint.joinfoundry.xyz/games/voltbreach", "joinfoundry.xyz")).toBe(
    "/glint/games/voltbreach"
  );
  // Sandboxed game iframe origin stays untouched.
  expect(canonicalDestination("https://games.joinfoundry.xyz/voltbreach/b/abc/index.html", "joinfoundry.xyz")).toBe(
    "https://games.joinfoundry.xyz/voltbreach/b/abc/index.html"
  );
});
