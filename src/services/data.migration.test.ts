import { describe, expect, it } from "vitest";
import { resourceAffected } from "./data";

describe("resourceAffected for /workspace/migrate", () => {
  it("invalidates storefront products, resources, courses, marketplace catalog, and navigation", () => {
    const affectedKeys = [
      "market-own-products:store-1:1:all:",
      "market-search:user-1:sort=recent",
      "workhub:user-1:resources:undefined:1",
      "courses:true:1",
      "learning:resources:1",
      "workspace-navigation",
      "my-files:user-1",
    ];
    for (const key of affectedKeys) {
      expect(resourceAffected(key, "/workspace/migrate"), key).toBe(true);
    }
    expect(resourceAffected("notifications:recent", "/workspace/migrate")).toBe(false);
  });
});
