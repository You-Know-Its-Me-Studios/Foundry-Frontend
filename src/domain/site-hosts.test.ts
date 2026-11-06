import { describe, expect, it } from "vitest";
import { isFoundryHost } from "./site-hosts";

describe("hosting identity", () => {
  it("keeps Workers deployments and previews in the Foundry application", () => {
    for (const host of [
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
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

});
