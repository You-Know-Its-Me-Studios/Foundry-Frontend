import { describe, it, expect } from "vitest";
import { workspaceContext } from "./workspace-navigation";
import { editorReturn, safeReturnPath } from "./live-ux";
describe("workspace context", () => {
  it("locates first-time creation and direct hubs without persisted activity", () => {
    for (const kind of ["sessions", "reviews", "submissions"])
      expect(workspaceContext(`/workspace/editor/${kind}/new`)).toBe(
        "/workspace/learning",
      );
    expect(workspaceContext("/workspace/learning")).toBe("/workspace/learning");
    expect(workspaceContext("/workspace/creator")).toBe("/workspace/creator");
    expect(workspaceContext("/workspace/editor/resources/new")).toBe(
      "/workspace/creator",
    );
    expect(workspaceContext("/workspace/portfolio/new")).toBe(
      "/workspace/settings",
    );
    expect(workspaceContext("/workspace/applications/123")).toBe(
      "/workspace/recruitment",
    );
  });
  it("keeps matching alerts out of Learning and preserves safe discovery filters", () => {
    expect(editorReturn("alerts").to).toBe("/workspace/searches");
    expect(
      safeReturnPath(
        "/people?disciplines=Programming&search=Test",
        "/workspace",
      ),
    ).toBe("/people?disciplines=Programming&search=Test");
    expect(safeReturnPath("//example.test", "/workspace")).toBe("/workspace");
  });
});
