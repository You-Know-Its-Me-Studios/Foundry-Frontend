// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { courseServices } from "../services/courses";
import { useCourseDraft } from "./useCourseDraft";
import type { Course, CourseData, CourseDraft } from "../domain/courses";
vi.mock("../app/state", () => ({ useApp: () => ({ data: { session: { profileId: "owner" } } }) }));
const data: CourseData = {
  schemaVersion: 2,
  materialIds: [],
  downloadNames: {},
  outlineOrder: [],
  title: "Saved",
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
const draft = (id = "a", revision = 1, form = data): CourseDraft => ({
  id,
  courseId: id,
  ownerId: "owner",
  revision,
  baseVersion: 0,
  data: form,
  mediaIds: [],
  updatedAt: "2026-10-31T00:00:00.000Z"
});
const header = (id: string): Course => ({
  id,
  ownerId: "owner",
  revision: 1,
  draftRevision: 1,
  title: "",
  summary: "",
  state: "draft",
  createdAt: "2026-10-31T00:00:00.000Z",
  updatedAt: "2026-10-31T00:00:00.000Z",
  publishedVersion: 0,
  everEnrolled: false,
  categories: []
});
let root: Root, container: HTMLDivElement, state: ReturnType<typeof useCourseDraft>;
function Harness({ id }: { id: string }) {
  state = useCourseDraft(id);
  return createElement("div", null, state.form?.title);
}
beforeEach(async () => {
  localStorage.clear();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(courseServices, "manage").mockImplementation(async id => ({
    course: header(id),
    draft: draft(id),
    hasDraft: true,
    deletion: { canDelete: true },
    checklist: { issues: [], areas: [] }
  }));
  vi.spyOn(courseServices, "save").mockImplementation(async (id, revision, form) =>
    draft(id, revision + 1, form)
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness, { id: "a" }));
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("acknowledges an older save without replacing newer edits", async () => {
  let resolve!: (value: CourseDraft) => void;
  vi.mocked(courseServices.save).mockImplementationOnce(
    () =>
      new Promise(value => {
        resolve = value;
      })
  );
  act(() => state.update(form => ({ ...form, title: "First" })));
  let saving!: Promise<CourseDraft>;
  act(() => {
    saving = state.save();
  });
  act(() => state.update(form => ({ ...form, title: "Latest" })));
  await act(async () => {
    resolve(draft("a", 2, { ...data, title: "First" }));
    await saving;
  });
  expect(state.form?.title).toBe("Latest");
  expect(state.dirty).toBe(true);
  await act(async () => {
    await state.flush();
  });
  expect(courseServices.save).toHaveBeenLastCalledWith(
    "a",
    2,
    expect.objectContaining({ title: "Latest" }),
    expect.any(String)
  );
  expect(state.dirty).toBe(false);
});
it("autosaves dirty course changes after a short editing pause and clears the unsaved warning only after acknowledgment", async () => {
  vi.useFakeTimers();
  // Remount the interval under the controlled clock.
  await act(async () => {
    root.render(createElement(Harness, { id: "b" }));
  });
  act(() => state.update(form => ({ ...form, title: "Autosaved Edit" })));
  const before = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(before);
  expect(before.defaultPrevented).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1499);
  });
  expect(courseServices.save).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(courseServices.save).toHaveBeenCalledTimes(1);
  expect(state.dirty).toBe(false);
  const after = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(after);
  expect(after.defaultPrevented).toBe(false);
});
it("retries an uncertain snapshot with the same identifier before saving newer input", async () => {
  vi.mocked(courseServices.save).mockRejectedValueOnce(new TypeError("Connection interrupted"));
  act(() => state.update(form => ({ ...form, title: "Uncertain" })));
  await act(async () => {
    await expect(state.save()).rejects.toThrow("Connection interrupted");
  });
  const first = vi.mocked(courseServices.save).mock.calls[0];
  act(() => state.update(form => ({ ...form, title: "Newer Input" })));
  await act(async () => {
    await state.flush();
  });
  const calls = vi.mocked(courseServices.save).mock.calls;
  expect(calls[1]).toEqual(first);
  expect(calls[2][2].title).toBe("Newer Input");
  expect(calls[2][3]).not.toBe(first[3]);
  expect(state.form?.title).toBe("Newer Input");
  expect(state.dirty).toBe(false);
});
it("lets corrected input replace a permanently rejected save payload", async () => {
  vi.mocked(courseServices.save).mockRejectedValueOnce(
    Object.assign(new Error("Invalid title"), { code: "VALIDATION" })
  );
  act(() => state.update(form => ({ ...form, title: "Rejected" })));
  await act(async () => {
    await expect(state.save()).rejects.toThrow("Invalid title");
  });
  act(() => state.update(form => ({ ...form, title: "Corrected" })));
  await act(async () => {
    await state.save();
  });
  expect(vi.mocked(courseServices.save).mock.calls[1][2].title).toBe("Corrected");
  expect(state.error).toBeUndefined();
});
it("does not apply a pending response to a different course", async () => {
  let resolve!: (value: CourseDraft) => void;
  vi.mocked(courseServices.save).mockImplementationOnce(
    () =>
      new Promise(value => {
        resolve = value;
      })
  );
  act(() => state.update(form => ({ ...form, title: "Course A Edit" })));
  let saving!: Promise<CourseDraft>;
  act(() => {
    saving = state.save();
  });
  await act(async () => {
    root.render(createElement(Harness, { id: "b" }));
  });
  await act(async () => {
    resolve(draft("a", 2, { ...data, title: "Course A Edit" }));
    await saving;
  });
  expect(state.draft?.courseId).toBe("b");
  expect(state.form?.title).toBe("Saved");
  expect(state.dirty).toBe(false);
});
it("keeps edits after a connection failure and saves corrected input after reconnect acknowledgment", async () => {
  vi.useFakeTimers();
  await act(async () => {
    root.render(createElement(Harness, { id: "b" }));
  });
  vi.mocked(courseServices.save).mockRejectedValueOnce(new TypeError("Offline"));
  act(() => state.update(form => ({ ...form, title: "Original Attempt" })));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1500);
  });
  expect(state.error?.message).toBe("Offline");
  act(() => state.update(form => ({ ...form, title: "Latest Input" })));
  await act(async () => window.dispatchEvent(new Event("online")));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1500);
  });
  expect(state.form?.title).toBe("Latest Input");
  expect(state.dirty).toBe(false);
  expect(state.error).toBeUndefined();
  const calls = vi.mocked(courseServices.save).mock.calls;
  expect(calls[1][3]).toBe(calls[0][3]);
  expect(calls[2][2].title).toBe("Latest Input");
});
