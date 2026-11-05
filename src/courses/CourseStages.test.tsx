// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CourseEditor } from "./CourseEditor";
import { courseServices } from "../services/courses";
import type { Course, CourseChecklist, CourseData, CourseDraft } from "../domain/courses";
const data: CourseData = { title: "", summary: "", description: "", updateMessage: "", categories: [], disciplines: [], outcomes: [], prerequisites: "", tools: [], additionalCosts: "", aiUses: [], teachesAiWorkflow: false, validationInstruction: "", rightsAttested: false, testedAttested: false, outcomeCompleteAttested: false, reuse: "code-commercial", attribution: "", buildOriented: false, finishedResult: "", resultMediaIds: [], referenceFilesApplicable: false, finishedReferenceIds: [], sections: [], lessons: [], exercises: [], assessments: [], pricing: { mode: "free", amount: 0 } };
const check = (form: CourseData): CourseChecklist => { const issues = [...(!form.title ? [{ path: "title", message: "Add a course title." }] : []), { path: "lessons", message: "Add a teaching lesson." }], maximumStage = form.title ? 1 : 0; return { issues, maximumStage, earliestIncomplete: maximumStage, stages: [0, 1, 2, 3, 4].map(index => ({ index, complete: index === 0 && !!form.title, available: index <= maximumStage, issues: issues.filter(issue => index === (issue.path === "title" ? 0 : 1)) })) }; };
const course: Course = { id: "course", ownerId: "owner", revision: 1, draftRevision: 1, title: "", summary: "", state: "draft", createdAt: "2026-10-31T00:00:00Z", updatedAt: "2026-10-31T00:00:00Z", publishedVersion: 0, everEnrolled: false, categories: [] };
const draft = (form = data, revision = 1): CourseDraft => ({ id: "draft", courseId: "course", ownerId: "owner", revision, baseVersion: 0, data: form, mediaIds: [], updatedAt: "2026-10-31T00:00:00Z" });
vi.mock("../app/expansion", () => ({ useExpansion: () => ({ loading: false, data: { categories: [], disciplines: [], aiUses: [], reuse: [] }, refresh: vi.fn() }) }));
// Stage authorization is exercised against the real draft hook. Uploads have a
// separate application-scoped integration boundary and are not part of this fixture.
vi.mock("../app/state", async importOriginal => ({ ...await importOriginal<typeof import("../app/state")>(), useApp: () => ({ application: "foundry", data: { session: { profileId: "owner" } } }) }));
vi.mock("../uploads/hooks", () => ({ useUploadPicker: () => vi.fn(), useUploadDestination: () => vi.fn() }));
vi.mock("./useCourseUpload", () => ({ useCourseUpload: () => ({ progress: undefined, completed: undefined, error: undefined, upload: vi.fn(), cancel: vi.fn(), finish: vi.fn(), retryable: false }) }));
let root: Root, container: HTMLDivElement;
let router: ReturnType<typeof createMemoryRouter>;
const button = (text: string) => Array.from(container.querySelectorAll("button")).find(item => item.textContent === text)!;
const steps = () => Array.from(container.querySelectorAll<HTMLButtonElement>('nav[aria-label="Course Editor Stages"] button'));
async function enterTitle(value: string) { const input = container.querySelector<HTMLInputElement>('[data-course-path="title"] input')!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); }); }
beforeEach(async () => {
  vi.useFakeTimers(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.defineProperty(window, "matchMedia", { configurable: true, value: globalThis.matchMedia });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.spyOn(courseServices, "manage").mockResolvedValue({ course, draft: draft(), hasDraft: true, checklist: check(data) });
  vi.spyOn(courseServices, "files").mockResolvedValue({ files: [], scannerAvailable: true, maximumBytes: 1000000 });
  vi.spyOn(courseServices, "validate").mockImplementation(async (_id, form) => check(form));
  vi.spyOn(courseServices, "save").mockImplementation(async (_id, revision, form) => draft(form, revision + 1));
  vi.spyOn(courseServices, "editorStage").mockImplementation(async (_id, revision, stage) => ({ ...check({ ...data, title: "Valid" }), revision, stage }));
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  router = createMemoryRouter([{ path: "/workspace/courses/:courseId/edit", element: createElement(CourseEditor) }], { initialEntries: ["/workspace/courses/course/edit?stage=4"] });
  await act(async () => root.render(createElement(RouterProvider, { router })));
  await act(async () => vi.advanceTimersByTimeAsync(701));
});
afterEach(async () => { await act(async () => root.unmount()); router.dispose(); container.remove(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("clamps a direct later-stage URL and leaves incomplete draft saves locked; Next focuses the field", async () => {
  expect(router.state.location.search).toBe("?stage=0"); expect(steps()[1].disabled).toBe(true);
  await act(async () => button("Save Draft").click()); expect(steps()[1].disabled).toBe(true);
  await act(async () => button("Save & Continue").click());
  expect(document.activeElement).toBe(container.querySelector('[data-course-path="title"] input'));
  expect(container.textContent).toContain("Add a course title."); expect(courseServices.editorStage).not.toHaveBeenCalled();
});
it("waits for the latest save and server stage authorization before advancing", async () => {
  await enterTitle("Valid"); await act(async () => vi.advanceTimersByTimeAsync(701));
  let resolve!: (value: CourseDraft) => void;
  vi.mocked(courseServices.save).mockImplementationOnce(() => new Promise(value => { resolve = value; }));
  await act(async () => button("Save & Continue").click());
  expect(router.state.location.search).toBe("?stage=0"); expect(courseServices.editorStage).not.toHaveBeenCalled(); expect(steps()[1].disabled).toBe(true);
  await act(async () => resolve(draft({ ...data, title: "Valid" }, 2)));
  expect(courseServices.editorStage).toHaveBeenCalledWith("course", 2, 1); expect(router.state.location.search).toBe("?stage=1");
});
it("relocks later stages immediately when earlier required content becomes invalid", async () => {
  await enterTitle("Valid"); await act(async () => vi.advanceTimersByTimeAsync(701)); expect(steps()[1].disabled).toBe(false);
  await enterTitle(""); expect(steps()[1].disabled).toBe(true);
  await act(async () => vi.advanceTimersByTimeAsync(701)); expect(steps()[1].disabled).toBe(true);
});
it("ignores an older successful validation after the current input becomes incomplete", async () => {
  let resolve!: (value: CourseChecklist) => void;
  vi.mocked(courseServices.validate).mockImplementationOnce(() => new Promise(value => { resolve = value; }));
  await enterTitle("Valid"); await act(async () => vi.advanceTimersByTimeAsync(701));
  await enterTitle(""); await act(async () => vi.advanceTimersByTimeAsync(701));
  await act(async () => resolve(check({ ...data, title: "Valid" })));
  expect(steps()[1].disabled).toBe(true); expect(router.state.location.search).toBe("?stage=0");
});
it("keeps input and stage after a failed save, retrying the same uncertain save identity", async () => {
  await enterTitle("Valid"); await act(async () => vi.advanceTimersByTimeAsync(701));
  vi.mocked(courseServices.save).mockRejectedValueOnce(new TypeError("Connection interrupted"));
  await act(async () => button("Save & Continue").click());
  expect(router.state.location.search).toBe("?stage=0"); expect(container.querySelector<HTMLInputElement>('[data-course-path="title"] input')!.value).toBe("Valid"); expect(courseServices.editorStage).not.toHaveBeenCalled();
  const first = vi.mocked(courseServices.save).mock.calls[0];
  await act(async () => button("Save & Continue").click());
  expect(vi.mocked(courseServices.save).mock.calls[1]).toEqual(first); expect(router.state.location.search).toBe("?stage=1");
});
