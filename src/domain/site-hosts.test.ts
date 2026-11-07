import { describe, expect, it } from "vitest";
import { isFoundryHost } from "./site-hosts";

describe("hosting identity", () => {
  it("recognizes the canonical application hosts", () => {
    for (const host of [
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
      "alloy.joinfoundry.xyz",
      "admin.joinfoundry.xyz",
      "status.joinfoundry.xyz",
      "localhost",
    ])
      expect(isFoundryHost(host)).toBe(true);
  });

  it("preserves custom portfolio hosts without suffix lookalikes", () => {
    for (const host of [
      "portfolio.example.com",
      "foundry-frontend.example.workers.dev",
      "review-foundry-frontend.example.workers.dev",
      "fakeworkers.dev",
      "workers.dev.attacker.example",
    ])
      expect(isFoundryHost(host)).toBe(false);
  });

});
