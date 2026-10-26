import { describe, it, expect } from "vitest";
import { uiLabel } from "../../src/domain/labels";
describe("Marketplace financial and storage labels", () => {
  it("preserves currency and size abbreviations in authored labels", () => {
    expect(uiLabel("minimum price (USD)")).toBe("Minimum Price (USD)");
    expect(uiLabel("total release limit (GB)")).toBe(
      "Total Release Limit (GB)",
    );
    expect(uiLabel("maximum archive size (MiB)")).toBe(
      "Maximum Archive Size (MiB)",
    );
  });
});
