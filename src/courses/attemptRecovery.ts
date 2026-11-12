import type { CourseAttempt } from "../domain/courses";
export type Answers = Record<string, string[]>;
export type AttemptRecovery = {
  schema: 1;
  profileId: string;
  attemptId: string;
  baseRevision: number;
  baseAnswers: Answers;
  answers: Answers;
  sent?: { revision: number; answers: Answers };
};
export const answerKey = (value: Answers) =>
  JSON.stringify(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, selected]) => [id, [...selected].sort()])
  );
const key = (profileId: string, attemptId: string) =>
  `foundry:course-attempt:v1:${profileId}:${attemptId}`;
const answersValid = (value: unknown): value is Answers =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.values(value).every(
    answers => Array.isArray(answers) && answers.every(id => typeof id === "string")
  );
export function readAttemptRecovery(
  profileId: string,
  attempt: CourseAttempt
): AttemptRecovery | undefined {
  const raw = localStorage.getItem(key(profileId, attempt.id));
  if (!raw) return;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object") return;
  const record = value as Partial<AttemptRecovery>;
  if (
    record.schema !== 1 ||
    record.profileId !== profileId ||
    record.attemptId !== attempt.id ||
    !Number.isSafeInteger(record.baseRevision) ||
    !answersValid(record.baseAnswers) ||
    !answersValid(record.answers)
  )
    return;
  if (
    record.sent &&
    (!Number.isSafeInteger(record.sent.revision) || !answersValid(record.sent.answers))
  )
    return;
  return record as AttemptRecovery;
}
export const writeAttemptRecovery = (value: AttemptRecovery) =>
  localStorage.setItem(key(value.profileId, value.attemptId), JSON.stringify(value));
export const removeAttemptRecovery = (profileId: string, attemptId: string) =>
  localStorage.removeItem(key(profileId, attemptId));
export function recoverAnswers(
  attempt: CourseAttempt,
  record?: AttemptRecovery
): { answers: Answers; conflict: boolean } {
  if (!record || attempt.state !== "open") return { answers: attempt.answers, conflict: false };
  const sameBase =
    attempt.revision === record.baseRevision &&
    answerKey(attempt.answers) === answerKey(record.baseAnswers);
  const acknowledged =
    record.sent &&
    attempt.revision === record.sent.revision + 1 &&
    answerKey(attempt.answers) === answerKey(record.sent.answers);
  const alreadySaved = answerKey(attempt.answers) === answerKey(record.answers);
  return {
    answers: alreadySaved ? attempt.answers : record.answers,
    conflict: !(sameBase || acknowledged || alreadySaved)
  };
}
