import { describe, expect, it } from "vitest";
import { layoutFamily } from "./layout-family";

describe("routed conversation families", () => {
  it("keeps recruitment and collaboration history in the transcript family", () => {
    expect(layoutFamily("/workspace/recruitment/conversations/local-record")).toBe("conversation");
    expect(layoutFamily("/workspace/collaboration-history")).toBe("conversation");
    expect(layoutFamily("/alloy/messages/local-record")).toBe("conversation");
  });

  it("classifies a selected support case without changing its list or unrelated query state", () => {
    expect(layoutFamily("/workspace/marketplace-support", "?case=local-record")).toBe(
      "conversation"
    );
    expect(layoutFamily("/workspace/marketplace-support")).toBe("operational");
    expect(layoutFamily("/workspace/marketplace-support", "?page=2")).toBe("operational");
    expect(layoutFamily("/workspace/marketplace-support", "?case=")).toBe("operational");
    expect(layoutFamily("/workspace/library", "?case=local-record")).toBe("operational");
  });
});
