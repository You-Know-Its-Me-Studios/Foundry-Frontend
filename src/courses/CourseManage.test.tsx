// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CourseManage } from "./CourseManage";
import { courseServices } from "../services/courses";
import type { Course } from "../domain/courses";
let course: Course;
const refresh = vi.fn();
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({
    data: {
      course,
      draft: { data: { title: course.title } },
      hasDraft: true,
      deletion: {
        canDelete: !course.everEnrolled,
        reason: course.everEnrolled ? "Learner history must be preserved." : undefined
      }
    },
    loading: false,
    refresh
  })
}));
let root: Root, container: HTMLDivElement;
async function click(text: string) {
  await act(async () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>("button"))
      .find(button => button.textContent === text)!
      .click()
  );
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  course = {
    id: "course",
    ownerId: "owner",
    title: "Saved Course Title",
    summary: "",
    revision: 7,
    draftRevision: 4,
    state: "draft",
    publishedVersion: 0,
    everEnrolled: false,
    createdAt: "2026-11-05",
    updatedAt: "2026-11-05",
    categories: []
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.spyOn(courseServices, "action").mockResolvedValue(undefined);
  refresh.mockClear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
it("shows the saved owner title and keeps deletion out of Publication with confirmation", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/workspace/courses/course/manage"]}>
        <Routes>
          <Route path="/workspace/courses/:courseId/manage" element={<CourseManage />} />
        </Routes>
      </MemoryRouter>
    )
  );
  expect(container.querySelector("h1")?.textContent).toBe("Saved Course Title");
  expect(Array.from(container.querySelectorAll("h2")).map(heading => heading.textContent)).toEqual([
    "Delete Course"
  ]);
  await click("Delete Course");
  expect(container.textContent).toContain("This cannot be undone.");
  expect(courseServices.action).not.toHaveBeenCalled();
  await click("Cancel");
  expect(courseServices.action).not.toHaveBeenCalled();
  expect(container.textContent).not.toContain("This cannot be undone.");
});
it("keeps unpublishing distinct and preserves the existing action revision", async () => {
  course = { ...course, state: "published", publishedVersion: 2, everEnrolled: true };
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/workspace/courses/course/manage"]}>
        <Routes>
          <Route path="/workspace/courses/:courseId/manage" element={<CourseManage />} />
        </Routes>
      </MemoryRouter>
    )
  );
  expect(
    Array.from(container.querySelectorAll("button")).find(
      button => button.textContent === "Delete Course"
    )?.disabled
  ).toBe(true);
  await click("Unpublish Course");
  expect(courseServices.action).not.toHaveBeenCalled();
  expect(container.textContent).toContain("Existing learners retain access.");
  await act(async () =>
    container.querySelector<HTMLButtonElement>("dialog .button.danger")!.click()
  );
  expect(courseServices.action).toHaveBeenCalledWith("course", 7, "unpublish");
  expect(refresh).toHaveBeenCalledOnce();
});
