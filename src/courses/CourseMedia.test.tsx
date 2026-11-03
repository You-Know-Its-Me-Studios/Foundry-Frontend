// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("../app/expansion", () => ({ useExpansion: () => ({}) }));
vi.mock("../services/courses", () => ({
  courseServices: {},
  courseFileUrl: (course: string, file: string, version?: number, preview?: boolean) => `/courses/${course}/${file}?version=${version}&preview=${preview}`,
}));
import { CourseThumbnail } from "./CourseMedia";

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(() => root.unmount()); host.remove(); });

it.each([false, true])("falls back on a failed thumbnail while keeping variant browse=%s", async (browse) => {
  await act(() => root.render(createElement(CourseThumbnail, { courseId: "course", fileId: "first", difficulty: "beginner", version: 2, browse })));
  expect(host.querySelector("img")?.getAttribute("src")).toContain("version=2&preview=false");
  await act(() => host.querySelector("img")!.dispatchEvent(new Event("error")));
  expect(host.querySelector("img")).toBeNull();
  if (browse) expect(host.querySelector(".browse-media-fallback")).not.toBeNull();
  else {
    expect(host.querySelector(".course-thumbnail-empty")?.getAttribute("aria-label")).toBe("No course thumbnail");
    expect(host.querySelector(".course-thumbnail-empty svg")).not.toBeNull();
    expect(host.querySelector(".course-difficulty")?.textContent).toBe("Beginner");
  }
  await act(() => root.render(createElement(CourseThumbnail, { courseId: "course", fileId: "second", difficulty: "beginner", version: 3, preview: true, browse })));
  expect(host.querySelector("img")?.getAttribute("src")).toContain("second?version=3&preview=true");
});
