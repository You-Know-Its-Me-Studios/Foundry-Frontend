import { describe, it, expect } from "vitest";
import { publicDestination, workspaceContext } from "./workspace-navigation";
import { editorReturn, safeReturnPath } from "./live-ux";
describe("workspace context", () => {
  it("keeps public detail and compatible routes in their discovery destination", () => {
    expect(publicDestination("/stores/real-store")).toBe("/marketplace");
    expect(publicDestination("/marketplace/products/real-product")).toBe("/marketplace");
    expect(publicDestination("/products/legacy-product")).toBe("/marketplace");
    expect(publicDestination("/portfolio/member")).toBe("/people");
    expect(publicDestination("/testing")).toBe("/testing");
    expect(publicDestination("/community/sessions/workshop")).toBe("/learning/courses");
    expect(publicDestination("/manage/project")).toBe("/projects");
    expect(publicDestination("/workspace/account")).toBeUndefined();
    expect(publicDestination("/workspace/account", true)).toBe("/workspace");
    expect(publicDestination("/marketplace-impostor")).toBeUndefined();
  });
  it("locates first-time creation and direct hubs without persisted activity", () => {
    for (const kind of ["sessions", "submissions"])
      expect(workspaceContext(`/workspace/editor/${kind}/new`)).toBe("/workspace/learning");
    expect(workspaceContext("/workspace/learning")).toBe("/workspace/learning");
    expect(workspaceContext("/workspace/creator")).toBe("/workspace/creator");
    for (const path of ["/workspace/storefront", "/workspace/marketplace/products/new"])
      expect(workspaceContext(path)).toBe("/workspace/store");
    // Courses are managed and edited from My Store.
    for (const path of [
      "/workspace/courses",
      "/workspace/courses/course/edit",
      "/workspace/courses/course/dashboard"
    ])
      expect(workspaceContext(path)).toBe("/workspace/store");
    expect(workspaceContext("/workspace/learning/courses")).toBe("/workspace/learning");
    expect(workspaceContext("/workspace/editor/resources/new")).toBe("/workspace/creator");
    expect(workspaceContext("/workspace/portfolio/new")).toBe("/workspace/settings");
    expect(workspaceContext("/workspace/applications/123")).toBe("/workspace/projects");
  });
  it("keeps public project creation and management in the shared Workspace context", () => {
    for (const path of [
      "/projects/new",
      "/projects/real-id/edit",
      "/manage/real-id",
      "/manage/real-id/recruitment"
    ])
      expect(workspaceContext(path)).toBe("/workspace/projects");
    expect(workspaceContext("/projects/real-id")).toBeUndefined();
  });
  it("keeps matching alerts out of Learning and preserves safe discovery filters", () => {
    expect(editorReturn("alerts").to).toBe("/workspace/saved?tab=searches");
    expect(safeReturnPath("/people?disciplines=Programming&search=Test", "/workspace")).toBe(
      "/people?disciplines=Programming&search=Test"
    );
    expect(safeReturnPath("//example.test", "/workspace")).toBe("/workspace");
  });
});
