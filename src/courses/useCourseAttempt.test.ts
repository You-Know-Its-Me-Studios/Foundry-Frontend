// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { courseServices } from "../services/courses";
import { ServiceError } from "../domain/models";
import type { CourseAttempt, LearnerAssessment } from "../domain/courses";
import { useCourseAttempt } from "./useCourseAttempt";
const initial: CourseAttempt = {
  id: "attempt",
  courseId: "course",
  profileId: "learner",
  version: 1,
  assessmentId: "test",
  revision: 1,
  questionOrder: ["q"],
  choiceOrder: { q: ["a", "b", "c"] },
  answers: {},
  state: "open",
  startedAt: "2026-10-31T12:00:00.000Z"
};
const assessment: LearnerAssessment = {
  id: "test",
  kind: "test",
  title: "Test",
  questions: [
    {
      id: "q",
      kind: "single",
      prompt: "Question",
      choices: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
        { id: "c", text: "C" }
      ],
      lessonIds: []
    }
  ]
};
let root: Root, element: HTMLDivElement, state: ReturnType<typeof useCourseAttempt>;
const submitted = vi.fn();
function Harness({ attempt = initial }: { attempt?: CourseAttempt }) {
  state = useCourseAttempt(attempt.profileId, attempt, submitted);
  return createElement("div", null, JSON.stringify(state.answers));
}
beforeEach(async () => {
  vi.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear();
  vi.spyOn(courseServices, "saveAttempt").mockImplementation(
    async (_id, revision, answers, submit) => ({
      assessment,
      attempt: {
        ...initial,
        revision: revision + 1,
        answers,
        ...(submit ? { state: "submitted", passed: true, score: 1, total: 1 } : {})
      }
    })
  );
  element = document.createElement("div");
  document.body.append(element);
  root = createRoot(element);
  await act(async () => {
    root.render(createElement(Harness));
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  element.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  submitted.mockClear();
  localStorage.clear();
});
it("saves new answers after an older acknowledgment without replacing the new selection", async () => {
  let resolve!: (result: Awaited<ReturnType<typeof courseServices.saveAttempt>>) => void;
  vi.mocked(courseServices.saveAttempt).mockImplementationOnce(
    () =>
      new Promise(done => {
        resolve = done;
      })
  );
  act(() => state.change("q", ["a"]));
  let saving!: Promise<void>;
  act(() => {
    saving = state.save();
  });
  act(() => state.change("q", ["b"]));
  await act(async () => {
    resolve({ assessment, attempt: { ...initial, revision: 2, answers: { q: ["a"] } } });
    await saving;
  });
  expect(state.answers).toEqual({ q: ["b"] });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(450);
  });
  expect(courseServices.saveAttempt).toHaveBeenLastCalledWith("attempt", 2, { q: ["b"] });
  expect(state.attempt.answers).toEqual({ q: ["b"] });
});
it("retries the uncertain snapshot before sending later answers", async () => {
  vi.mocked(courseServices.saveAttempt).mockRejectedValueOnce(new TypeError("Offline"));
  act(() => state.change("q", ["a"]));
  await act(async () => {
    await expect(state.save()).rejects.toThrow("Offline");
  });
  act(() => state.change("q", ["b"]));
  await act(async () => {
    await state.save();
  });
  expect(vi.mocked(courseServices.saveAttempt).mock.calls[1]).toEqual(
    vi.mocked(courseServices.saveAttempt).mock.calls[0]
  );
  expect(state.answers).toEqual({ q: ["b"] });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(450);
  });
  expect(courseServices.saveAttempt).toHaveBeenLastCalledWith("attempt", 2, { q: ["b"] });
});
it("preserves answers across reload without turning local recovery into another account's answers", async () => {
  act(() => state.change("q", ["c"]));
  await act(async () => {
    root.unmount();
    root = createRoot(element);
    root.render(createElement(Harness));
  });
  expect(state.answers).toEqual({ q: ["c"] });
  await act(async () => {
    root.unmount();
    root = createRoot(element);
    root.render(createElement(Harness, { attempt: { ...initial, profileId: "other" } }));
  });
  expect(state.answers).toEqual({});
});
it("requires conflict resolution and does not keep retrying a rejected revision", async () => {
  vi.mocked(courseServices.saveAttempt).mockRejectedValueOnce(
    new ServiceError("CONFLICT", "Another view changed this attempt.")
  );
  act(() => state.change("q", ["a"]));
  await act(async () => {
    await expect(state.save()).rejects.toThrow("Another view");
  });
  expect(state.conflict).toBe(true);
  expect(state.answers).toEqual({ q: ["a"] });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30000);
  });
  expect(courseServices.saveAttempt).toHaveBeenCalledTimes(1);
  act(() => state.keepLocal({ ...initial, revision: 4, answers: { q: ["c"] } }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(450);
  });
  expect(courseServices.saveAttempt).toHaveBeenLastCalledWith("attempt", 4, { q: ["a"] });
});
it("flushes current answers then submits once and removes only the attempt recovery entry", async () => {
  localStorage.setItem("unrelated", "keep");
  act(() => state.change("q", ["a"]));
  await act(async () => {
    await Promise.all([state.submit(), state.submit()]);
  });
  expect(vi.mocked(courseServices.saveAttempt).mock.calls.filter(call => call[3])).toHaveLength(1);
  expect(courseServices.saveAttempt).toHaveBeenLastCalledWith("attempt", 2, { q: ["a"] }, true);
  expect(state.attempt.state).toBe("submitted");
  expect(submitted).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem("foundry:course-attempt:v1:learner:attempt")).toBeNull();
  expect(localStorage.getItem("unrelated")).toBe("keep");
});
