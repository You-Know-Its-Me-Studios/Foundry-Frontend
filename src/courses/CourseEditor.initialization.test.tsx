// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ maximum: 4, seen: [] as number[] }));
vi.mock("../app/expansion", () => ({ useExpansion: () => ({ loading: false, data: {}, refresh: async () => {} }) }));
vi.mock("./useCourseDraft", () => ({ useCourseDraft: () => ({ loading: false, form: { title: "Saved Course" }, course: { id: "course" }, checklist: { maximumStage: fixture.maximum, earliestIncomplete: 0, issues: [] }, hasUnsaved: () => false, reload: async () => {} }) }));
vi.mock("../services/courses", () => ({ courseServices: { uploads: async () => ({ files: [] }), validate: async () => ({ maximumStage: fixture.maximum, issues: [] }) } }));
vi.mock("./CourseFiles", () => ({ CourseFiles: () => null }));
vi.mock("./CourseEditorFields", () => ({
  CourseDetailsFields: () => { fixture.seen.push(0); return createElement("p", null, "Details"); },
  CourseLessonsFields: () => { fixture.seen.push(1); return createElement("p", null, "Lessons"); },
  CheckField: () => null, TextField: () => null,
}));
vi.mock("./CourseAssessmentFields", () => ({ CourseAssessmentFields: () => { fixture.seen.push(2); return createElement("p", null, "Assessments"); } }));
vi.mock("./CoursePricingFields", () => ({ CoursePricingFields: () => { fixture.seen.push(3); return createElement("p", null, "Pricing"); } }));
import { CourseEditor } from "./CourseEditor";
let root: ReturnType<typeof createRoot> | undefined, container: HTMLDivElement;
beforeEach(() => {
  fixture.maximum = 4; fixture.seen = [];
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: true }) });
  container = document.createElement("div"); document.body.append(container);
});
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = undefined; container.remove(); });
async function open(stage: number) {
  const router = createMemoryRouter([{ path: "/workspace/courses/:courseId/edit", element: createElement(CourseEditor) }], { initialEntries: [`/workspace/courses/course/edit?stage=${stage}`] });
  root = createRoot(container);
  await act(async () => { root!.render(createElement(RouterProvider, { router })); });
  return router;
}
it("first mounts the requested permitted stage rather than stage zero", async () => {
  await open(3);
  expect(fixture.seen.length).toBeGreaterThan(0);
  expect(new Set(fixture.seen)).toEqual(new Set([3]));
  expect(container.querySelector(".mobile-editor-stage select")?.getAttribute("value") ?? (container.querySelector(".mobile-editor-stage select") as HTMLSelectElement)?.value).toBe("3");
});
it("never mounts a stage beyond the server checklist and canonicalizes the URL", async () => {
  fixture.maximum = 2;
  const router = await open(4);
  expect(new Set(fixture.seen)).toEqual(new Set([2]));
  expect(router.state.location.search).toBe("?stage=2");
  expect(container.querySelector('[aria-current="step"]')?.textContent).toContain("Quizzes & Tests");
});
