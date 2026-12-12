// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { routeApplication, routePattern } from "./activityRoute";
import { captureFirstTouchAttribution, readFirstTouchAttribution } from "./activityClient";

describe("activityRoute taxonomy and host isolation", () => {
  it("normalizes all new Foundry public wedge, comparison, and community routes", () => {
    expect(routePattern("/business-card", "joinfoundry.xyz")).toBe("/business-card");
    expect(routePattern("/try/business-card", "joinfoundry.xyz")).toBe("/try/business-card");
    expect(routePattern("/try/package-xray", "joinfoundry.xyz")).toBe("/try/package-xray");
    expect(routePattern("/try/github-import", "joinfoundry.xyz")).toBe("/try/github-import");
    expect(routePattern("/try/resume", "joinfoundry.xyz")).toBe("/try/resume");
    expect(routePattern("/mcp", "joinfoundry.xyz")).toBe("/mcp");
    expect(routePattern("/compare/itch-io", "joinfoundry.xyz")).toBe("/compare/:slug");
    expect(routePattern("/welcome", "joinfoundry.xyz")).toBe("/welcome");
    expect(routePattern("/testing", "joinfoundry.xyz")).toBe("/testing");
    expect(routePattern("/testing/new", "joinfoundry.xyz")).toBe("/testing/new");
    expect(routePattern("/workspace/testing", "joinfoundry.xyz")).toBe("/workspace/testing");
    expect(routePattern("/about", "joinfoundry.xyz")).toBe("/about");
    expect(routePattern("/roadmap", "joinfoundry.xyz")).toBe("/roadmap");
  });

  it("isolates Glint and Alloy root routes from Foundry root and normalizes all Glint routes", () => {
    expect(routePattern("/", "joinfoundry.xyz")).toBe("/");
    expect(routePattern("/", "glint.joinfoundry.xyz")).toBe("/glint");
    expect(routePattern("/", "alloy.joinfoundry.xyz")).toBe("/alloy");
    expect(routeApplication("/", "joinfoundry.xyz")).toBe("foundry");
    expect(routeApplication("/", "glint.joinfoundry.xyz")).toBe("glint");
    expect(routeApplication("/", "alloy.joinfoundry.xyz")).toBe("alloy");

    expect(routePattern("/games/star-runner", "glint.joinfoundry.xyz")).toBe("/glint/games/:slug");
    expect(routePattern("/glint-pass", "glint.joinfoundry.xyz")).toBe("/glint/glint-pass");
    expect(routePattern("/studio", "glint.joinfoundry.xyz")).toBe("/glint/studio");
    expect(routePattern("/search", "glint.joinfoundry.xyz")).toBe("/glint/search");
    expect(routePattern("/genres/puzzle", "glint.joinfoundry.xyz")).toBe("/glint/genres/:genre");
    expect(routePattern("/creators/josh", "glint.joinfoundry.xyz")).toBe("/glint/creators/:handle");
    expect(routePattern("/jams/arcade-1", "glint.joinfoundry.xyz")).toBe("/glint/jams/:slug");

    // Unified single-domain /glint and /alloy paths on joinfoundry.xyz and local/preview resolve cleanly.
    expect(routeApplication("/glint", "joinfoundry.xyz")).toBe("glint");
    expect(routeApplication("/alloy/pulse", "joinfoundry.xyz")).toBe("alloy");
    expect(routePattern("/glint/games/star-runner", "joinfoundry.xyz")).toBe("/glint/games/:slug");
    expect(routePattern("/glint/rooms", "joinfoundry.xyz")).toBe("/glint/rooms");
    expect(routePattern("/glint/games/star-runner", "localhost")).toBe("/glint/games/:slug");
  });
});

describe("first-touch attribution capture", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("captures UTM and ?ref= on first landing and keeps first-touch immutable", () => {
    window.history.replaceState({}, "", "/try/package-xray?utm_source=reddit&utm_campaign=launch&ref=josh");
    const first = captureFirstTouchAttribution();
    expect(first).toMatchObject({
      utm_source: "reddit",
      utm_campaign: "launch",
      ref: "josh",
      landingPath: "/try/package-xray"
    });

    // Later navigation with different query params does not overwrite first-touch attribution.
    window.history.replaceState({}, "", "/register?utm_source=other&ref=someone_else");
    const stored = readFirstTouchAttribution();
    expect(stored).toMatchObject({
      utm_source: "reddit",
      utm_campaign: "launch",
      ref: "josh"
    });
  });
});
