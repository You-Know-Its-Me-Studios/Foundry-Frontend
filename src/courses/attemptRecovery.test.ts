// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import type { CourseAttempt } from "../domain/courses";
import {
  recoverAnswers,
  readAttemptRecovery,
  writeAttemptRecovery,
  removeAttemptRecovery,
  type AttemptRecovery
} from "./attemptRecovery";
const attempt: CourseAttempt = {
  id: "attempt-1",
  profileId: "person-1",
  courseId: "course-1",
  assessmentId: "test-1",
  version: 1,
  revision: 3,
  answers: { q: ["a"] },
  questionOrder: ["q"],
  choiceOrder: { q: ["a", "b"] },
  state: "open",
  startedAt: "2026-10-31T12:00:00.000Z"
};
const cache = (): AttemptRecovery => ({
  schema: 1,
  profileId: attempt.profileId,
  attemptId: attempt.id,
  baseRevision: attempt.revision,
  baseAnswers: attempt.answers,
  answers: { q: ["b"] }
});
afterEach(() => {
  localStorage.clear();
});
describe("Course assessment-only recovery", () => {
  it("restores offline changes only within the authorized account and attempt", () => {
    writeAttemptRecovery(cache());
    expect(readAttemptRecovery("other-person", attempt)).toBeUndefined();
    expect(
      readAttemptRecovery(attempt.profileId, { ...attempt, id: "other-attempt" })
    ).toBeUndefined();
    expect(recoverAnswers(attempt, readAttemptRecovery(attempt.profileId, attempt))).toEqual({
      answers: { q: ["b"] },
      conflict: false
    });
    localStorage.setItem("unrelated-setting", "keep");
    removeAttemptRecovery(attempt.profileId, attempt.id);
    expect(readAttemptRecovery(attempt.profileId, attempt)).toBeUndefined();
    expect(localStorage.getItem("unrelated-setting")).toBe("keep");
  });
  it("retains newer input after an earlier autosave committed but its acknowledgment was lost", () => {
    const stored = {
      ...cache(),
      answers: { q: ["a", "b"] },
      sent: { revision: 3, answers: { q: ["b"] } }
    };
    expect(recoverAnswers({ ...attempt, revision: 4, answers: { q: ["b"] } }, stored)).toEqual({
      answers: stored.answers,
      conflict: false
    });
  });
  it("requires a choice when a different view changed the saved answers", () => {
    expect(recoverAnswers({ ...attempt, revision: 4, answers: { q: ["c"] } }, cache())).toEqual({
      answers: { q: ["b"] },
      conflict: true
    });
    expect(
      recoverAnswers({ ...attempt, revision: 4, answers: { q: ["b"] } }, cache()).conflict
    ).toBe(false);
  });
  it("never restores an unfinished payload over a submitted attempt", () => {
    expect(recoverAnswers({ ...attempt, state: "submitted" }, cache())).toEqual({
      answers: attempt.answers,
      conflict: false
    });
  });
});
