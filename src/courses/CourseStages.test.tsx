// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CourseEditor } from "./CourseEditor";
import { ServiceError } from "../domain/models";
import { courseServices } from "../services/courses";
import type { Course, CourseChecklist, CourseData, CourseDraft } from "../domain/courses";
const data: CourseData = {
  schemaVersion: 2,
  materialIds: [],
  downloadNames: {},
  outlineOrder: [],
  title: "",
  summary: "",
  description: "",
  updateMessage: "",
  categories: [],
  disciplines: [],
  outcomes: [],
  prerequisites: "",
  tools: [],
  aiUses: [],
  teachesAiWorkflow: false,
  validationInstruction: "",
  rightsAttested: false,
  testedAttested: false,
  outcomeCompleteAttested: false,
  reuse: "code-commercial",
  attribution: "",
  buildOriented: false,
  finishedResult: "",
  downloadIds: [],
  sections: [],
  lessons: [],
  exercises: [],
  assessments: [],
  pricing: { mode: "free", amount: 0 }
};
const check = (form: CourseData): CourseChecklist => {
  const issues = [
    ...(!form.title ? [{ path: "title", message: "Add a course title." }] : []),
    { path: "lessons", message: "Add a teaching lesson." }
  ];
  return {
    issues,
    areas: (["lessons", "course-page", "publish"] as const).map((id, index) => ({
      id,
      index,
      label: id,
      complete: !issues.some(issue => index === (issue.path === "title" ? 1 : 0)),
      issues: issues.filter(issue => index === (issue.path === "title" ? 1 : 0))
    }))
  };
};
const course: Course = {
  id: "course",
  ownerId: "owner",
  revision: 1,
  draftRevision: 1,
  title: "",
  summary: "",
  state: "draft",
  createdAt: "2026-10-31T00:00:00Z",
  updatedAt: "2026-10-31T00:00:00Z",
  publishedVersion: 0,
  everEnrolled: false,
  categories: []
};
const draft = (form = data, revision = 1): CourseDraft => ({
  id: "draft",
  courseId: "course",
  ownerId: "owner",
  revision,
  baseVersion: 0,
  data: form,
  mediaIds: [],
  updatedAt: "2026-10-31T00:00:00Z"
});
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({
    loading: false,
    data: { categories: [], disciplines: [], aiUses: [], reuse: [] },
    refresh: vi.fn()
  })
}));
// Draft persistence is exercised against the real draft hook. Uploads are covered separately.
vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => ({ application: "foundry", data: { session: { profileId: "owner" } } })
}));
vi.mock("../uploads/hooks", () => ({
  useUploadPicker: () => vi.fn(),
  useUploadDestination: () => vi.fn(),
  useUploads: () => []
}));
vi.mock("./useCourseUpload", () => ({
  useCourseUpload: () => ({
    pending: false,
    progress: undefined,
    completed: undefined,
    error: undefined,
    upload: vi.fn(),
    cancel: vi.fn(),
    finish: vi.fn(),
    retryable: false
  })
}));
let root: Root, container: HTMLDivElement;
let router: ReturnType<typeof createMemoryRouter>;
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find(item => item.textContent === text)!;
async function enterTitle(value: string) {
  const input = container.querySelector<HTMLInputElement>('[data-course-path="title"] input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  vi.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {}
  }));
  Object.defineProperty(window, "matchMedia", { configurable: true, value: globalThis.matchMedia });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(courseServices, "manage").mockResolvedValue({
    course,
    draft: draft(),
    hasDraft: true,
    deletion: { canDelete: true },
    checklist: check(data)
  });
  vi.spyOn(courseServices, "uploads").mockResolvedValue({
    files: [],
    scannerAvailable: true,
    maximumBytes: 1000000
  });
  vi.spyOn(courseServices, "validate").mockImplementation(async (_id, form) => check(form));
  vi.spyOn(courseServices, "save").mockImplementation(async (_id, revision, form) =>
    draft(form, revision + 1)
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  router = createMemoryRouter(
    [{ path: "/workspace/courses/:courseId/edit", element: createElement(CourseEditor) }],
    { initialEntries: ["/workspace/courses/course/edit?area=course-page"] }
  );
  await act(async () => root.render(createElement(RouterProvider, { router })));
  await act(async () => vi.advanceTimersByTimeAsync(701));
});
afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("Save Draft persists incomplete input without advancing or scrolling to an error", async () => {
  await enterTitle("Incomplete course");
  expect(container.querySelector(".course-workspace-sidebar .course-files")).not.toBeNull();
  expect(container.textContent).not.toContain("My Courses");
  expect(container.textContent).not.toContain("Confirm rights");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 1600 });
  const saveDraftButtons = [...container.querySelectorAll("button")].filter(
    el => el.textContent?.trim() === "Save Draft"
  );
  expect(saveDraftButtons.length).toBe(1);
  expect(container.querySelector(".asset-rail-card")).not.toBeNull();
  const footerSave = button("Save Draft");
  expect(footerSave.textContent).toBe("Save Draft");
  await act(async () => footerSave.click());
  expect(courseServices.save).toHaveBeenCalledWith(
    "course",
    1,
    expect.objectContaining({ title: "Incomplete course", lessons: [] }),
    expect.any(String)
  );
  expect(router.state.location.search).toBe("?area=course-page");
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  expect(container.querySelector(".course-workspace-sidebar .course-files")).not.toBeNull();
  expect(container.querySelector(".course-workspace-status")?.textContent).toContain("Saved");
  await enterTitle("Later incomplete edit");
  await act(async () => footerSave.click());
  expect(vi.mocked(courseServices.save).mock.calls.at(-1)?.[1]).toBe(2);
  expect(router.state.location.search).toBe("?area=course-page");
});
it("shows actionable server field errors and preserves input on a failed draft save", async () => {
  await enterTitle("Keep this entered title");
  vi.mocked(courseServices.save).mockRejectedValueOnce(
    new ServiceError("VALIDATION", "Invalid input", {
      "data.title": "Too big: expected string to have <=180 characters"
    })
  );
  await act(async () => button("Save Draft").click());
  await act(async () => vi.advanceTimersByTimeAsync(80));
  expect(container.querySelector(".course-validation-summary")?.textContent).toContain(
    "Course Title"
  );
  expect(container.querySelector(".course-validation-summary")?.textContent).toContain(
    "Use no more than 180 characters."
  );
  expect(container.textContent).not.toContain("data.title");
  expect(container.textContent).not.toContain("expected string");
  expect(container.querySelector<HTMLInputElement>('[data-course-path="title"] input')?.value).toBe(
    "Keep this entered title"
  );
  expect(document.activeElement).toBe(container.querySelector('[data-course-path="title"] input'));
  expect(container.querySelector(".course-workspace-status")?.textContent).toContain("Save Failed");
  await enterTitle("Corrected title");
  await act(async () => button("Save Draft").click());
  await act(async () => vi.advanceTimersByTimeAsync(80));
  expect(container.querySelector(".course-validation-summary")).toBeNull();
  expect(container.querySelector(".course-workspace-status")?.textContent).toContain("Saved");
});
