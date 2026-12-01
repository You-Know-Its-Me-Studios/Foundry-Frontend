import { useCallback, useEffect, useRef, useState } from "react";
import type { CourseAttempt } from "../domain/courses";
import { ServiceError } from "../domain/models";
import { courseServices } from "../services/courses";
import {
  answerKey,
  readAttemptRecovery,
  recoverAnswers,
  removeAttemptRecovery,
  writeAttemptRecovery,
  type Answers,
  type AttemptRecovery
} from "./attemptRecovery";

type State = {
  attempt: CourseAttempt;
  answers: Answers;
  saving: boolean;
  submitting: boolean;
  conflict: boolean;
  error?: Error;
  recoveryError?: string;
};
export function useCourseAttempt(
  profileId: string,
  initial: CourseAttempt,
  onSubmitted: () => void
) {
  const [initialAttempt] = useState(initial);
  const current = useRef<State>({
    attempt: initialAttempt,
    answers: initialAttempt.answers,
    saving: false,
    submitting: false,
    conflict: false
  });
  const [state, setState] = useState(current.current),
    alive = useRef(true),
    flight = useRef<Promise<void> | undefined>(undefined),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    sent = useRef<AttemptRecovery["sent"]>(undefined);
  const submitted = useRef(onSubmitted);
  submitted.current = onSubmitted;
  const publish = useCallback((patch: Partial<State>) => {
    current.current = { ...current.current, ...patch };
    if (alive.current) setState(current.current);
  }, []);
  const persist = useCallback(() => {
    const value = current.current;
    try {
      if (value.attempt.state === "submitted") removeAttemptRecovery(profileId, value.attempt.id);
      else
        writeAttemptRecovery({
          schema: 1,
          profileId,
          attemptId: value.attempt.id,
          baseRevision: value.attempt.revision,
          baseAnswers: value.attempt.answers,
          answers: value.answers,
          ...(sent.current ? { sent: sent.current } : {})
        });
      publish({ recoveryError: undefined });
    } catch {
      publish({
        recoveryError:
          "Your browser couldn't back up unsaved answers locally. Keep this page open until they finish saving."
      });
    }
  }, [profileId, publish]);
  useEffect(() => {
    alive.current = true;
    try {
      const record = readAttemptRecovery(profileId, initialAttempt),
        recovered = recoverAnswers(initialAttempt, record);
      sent.current = record?.sent;
      publish({ answers: recovered.answers, conflict: recovered.conflict });
    } catch {
      publish({ recoveryError: "Saved test answers could not be read on this device." });
    }
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, [profileId, initialAttempt, publish]); // The parent remounts when the authorized attempt changes.
  const save = useCallback(async (): Promise<void> => {
    if (flight.current) return flight.current;
    const value = current.current;
    if (
      value.conflict ||
      value.attempt.state !== "open" ||
      (!sent.current && answerKey(value.answers) === answerKey(value.attempt.answers))
    )
      return;
    // Retry the uncertain snapshot before advancing to newer answers.
    const payload = {
      id: value.attempt.id,
      revision: sent.current?.revision ?? value.attempt.revision,
      answers: structuredClone(sent.current?.answers ?? value.answers)
    };
    sent.current = { revision: payload.revision, answers: payload.answers };
    persist();
    publish({ saving: true, error: undefined });
    const run = async () => {
      try {
        const result = await courseServices.saveAttempt(
          payload.id,
          payload.revision,
          payload.answers
        );
        sent.current = undefined;
        publish({ attempt: result.attempt });
        persist();
      } catch (error) {
        publish({
          error: error as Error,
          conflict: error instanceof ServiceError && error.code === "CONFLICT"
        });
        throw error;
      } finally {
        publish({ saving: false });
        flight.current = undefined;
      }
    };
    flight.current = run();
    return flight.current;
  }, [persist, publish]);
  useEffect(() => {
    clearTimeout(timer.current);
    if (
      !state.conflict &&
      !state.submitting &&
      !state.error &&
      (sent.current || answerKey(state.answers) !== answerKey(state.attempt.answers))
    )
      timer.current = setTimeout(() => {
        void save().catch(() => undefined);
      }, 450);
    return () => clearTimeout(timer.current);
  }, [state.answers, state.attempt.answers, state.conflict, state.error, state.submitting, save]);
  useEffect(() => {
    const retry = () => {
      if (!current.current.conflict && !current.current.submitting)
        void save().catch(() => undefined);
    };
    const warn = (event: BeforeUnloadEvent) => {
      const value = current.current;
      if (value.recoveryError && answerKey(value.answers) !== answerKey(value.attempt.answers)) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("online", retry);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("beforeunload", warn);
    };
  }, [save]);
  const change = (questionId: string, ids: string[]) => {
    if (current.current.submitting || current.current.attempt.state !== "open") return;
    publish({ answers: { ...current.current.answers, [questionId]: ids }, error: undefined });
    persist();
  };
  async function submit() {
    if (current.current.submitting || current.current.conflict) return;
    publish({ submitting: true, error: undefined });
    clearTimeout(timer.current);
    try {
      await save();
      await save();
      const value = current.current;
      const result = await courseServices.saveAttempt(
        value.attempt.id,
        value.attempt.revision,
        structuredClone(value.answers),
        true
      );
      publish({ attempt: result.attempt, answers: result.attempt.answers });
      persist();
      submitted.current();
    } catch (error) {
      publish({
        error: error as Error,
        conflict: error instanceof ServiceError && error.code === "CONFLICT"
      });
    } finally {
      publish({ submitting: false });
    }
  }
  const useServer = (attempt: CourseAttempt) => {
    sent.current = undefined;
    publish({ attempt, answers: attempt.answers, conflict: false, error: undefined });
    persist();
  };
  const keepLocal = (attempt: CourseAttempt) => {
    sent.current = undefined;
    publish({ attempt, conflict: false, error: undefined });
    persist();
  };
  return { ...state, change, save, submit, useServer, keepLocal };
}
