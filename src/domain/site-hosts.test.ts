import { describe, expect, it } from "vitest";
import { isDemoHost, isFoundryHost } from "./site-hosts";

describe("hosting identity", () => {
  it("keeps Workers deployments and previews in the Foundry application", () => {
    for (const host of [
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
      "demo.joinfoundry.xyz",
      "foundry-frontend.example.workers.dev",
      "review-foundry-frontend.example.workers.dev",
      "joinfoundry-xyz.netlify.app",
      "localhost",
    ])
      expect(isFoundryHost(host)).toBe(true);
  });

  it("preserves custom portfolio hosts without suffix lookalikes", () => {
    for (const host of [
      "portfolio.example.com",
      "fakeworkers.dev",
      "workers.dev.attacker.example",
    ])
      expect(isFoundryHost(host)).toBe(false);
  });

  it("selects demo data only for the explicit demo host", () => {
    expect(isDemoHost("DEMO.joinfoundry.xyz")).toBe(true);
    expect(isDemoHost("demo-foundry-frontend.example.workers.dev")).toBe(false);
    expect(isDemoHost("joinfoundry.xyz")).toBe(false);
  });
});
