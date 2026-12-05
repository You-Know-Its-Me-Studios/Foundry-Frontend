import { LearningInstruction } from "./LearningInstruction";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { usePerson } from "../app/state";
import { ErrorBox } from "../components/ui";
import type { CourseAttempt, LearnerAssessment } from "../domain/courses";
import { courseServices } from "../services/courses";
import { courseAssessmentApi, type TestResult, type TestStatus } from "./courseAssessmentApi";
import { useCourseAttempt } from "./useCourseAttempt";
import type { Answers } from "./attemptRecovery";
import { coursePath } from "./coursePaths";
import { SectionLoader } from "../components/loading/Loaders";
import "./course-tests.css";

type Props = {
  courseId: string;
  version: number;
  assessmentId: string;
  preview?: boolean;
  embedded?: boolean;
  onProgress?: () => void;
};
export default function CourseTest(props: Props) {
  const person = usePerson();
  return person ? (
    <TestBody
      key={`${person.id}:${props.courseId}:${props.version}:${props.assessmentId}:${!!props.preview}`}
      {...props}
      profileId={person.id}
    />
  ) : (
    <p>
      <Link to="/sign-in">Sign In</Link> to take this test.
    </p>
  );
}
function TestBody({
  courseId,
  version,
  assessmentId,
  preview = false,
  embedded = false,
  onProgress,
  profileId
}: Props & { profileId: string }) {
  const [status, setStatus] = useState<TestStatus>(),
    [error, setError] = useState<Error>(),
    [pending, setPending] = useState(false);
  const alive = useRef(true),
    startId = useRef<string | undefined>(undefined),
    lock = useRef(false);
  const load = useCallback(async () => {
    try {
      const result = await courseAssessmentApi.status(courseId, version, assessmentId, preview);
      if (alive.current) {
        setStatus(result);
        setError(undefined);
      }
      return result;
    } catch (error) {
      if (alive.current) setError(error as Error);
      throw error;
    }
  }, [courseId, version, assessmentId, preview]);
  useEffect(() => {
    alive.current = true;
    void load().catch(() => undefined);
    return () => {
      alive.current = false;
    };
  }, [load]);
  async function start() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(undefined);
    startId.current ||= crypto.randomUUID();
    try {
      const result = await courseServices.startTest(
        courseId,
        version,
        assessmentId,
        startId.current
      );
      startId.current = undefined;
      if (alive.current) setStatus(current => (current ? { ...current, ...result } : current));
    } catch (error) {
      if (alive.current) setError(error as Error);
    } finally {
      lock.current = false;
      if (alive.current) setPending(false);
    }
  }
  if (!status)
    return (
      <section className="course-test">
        <ErrorBox error={error} />
        {error ? (
          <button className="button subtle" onClick={() => void load().catch(() => undefined)}>
            Retry
          </button>
        ) : (
          <SectionLoader label="Opening Test…" />
        )}
      </section>
    );
  const completed = () => {
    onProgress?.();
    void load().catch(() => undefined);
  };
  return (
    <section
      className={`course-test${embedded ? " course-test-embedded" : ""}`}
      aria-label={status.assessment.title}
    >
      <ErrorBox error={error} />
      {preview ? (
        <PreviewTest courseId={courseId} assessment={status.assessment} />
      ) : (
        <>
          {status.attempt && (
            <AttemptForm
              key={status.attempt.id}
              profileId={profileId}
              initial={status.attempt}
              assessment={status.assessment}
              reload={load}
              onSubmitted={completed}
            />
          )}
          {status.attempt?.state !== "open" && (
            <div className="course-test-start">
              <p>
                {status.assessment.passingScore === undefined
                  ? "No passing score is required. "
                  : `Passing Score: ${status.assessment.passingScore}%. `}
                {status.assessment.requiredForCompletion
                  ? "Required for course completion. "
                  : "Optional for course completion. "}
                {status.attempt
                  ? `${status.attemptsRemaining} ${status.attemptsRemaining === 1 ? "attempt" : "attempts"} available.`
                  : "Up to 3 attempts, then a 24-hour cooldown."}
              </p>
              {status.cooldownUntil ? (
                <p>
                  Next Attempt:{" "}
                  <time dateTime={status.cooldownUntil}>
                    {new Date(status.cooldownUntil).toLocaleString()}
                  </time>{" "}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => void load().catch(() => undefined)}
                  >
                    Refresh
                  </button>
                </p>
              ) : (
                <button
                  type="button"
                  className="button primary"
                  disabled={pending}
                  onClick={() => void start()}
                >
                  {pending ? "Opening Test…" : status.attempt ? (
                    "New Attempt"
                  ) : (
                    "Start Test"
                  )}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
function Questions({
  assessment,
  answers,
  disabled,
  change,
  actions
}: {
  assessment: LearnerAssessment;
  answers: Answers;
  disabled: boolean;
  change: (id: string, selected: string[]) => void;
  /** The submit action, shown at the end of the test details beside the questions. */
  actions?: ReactNode;
}) {
  const [params, setParams] = useSearchParams(),
    parameter = `question:${assessment.id}`,
    currentId = params.get(parameter) || params.get("question"),
    selected = Math.max(
      0,
      assessment.questions.findIndex(item => item.id === currentId)
    ),
    question = assessment.questions[selected];
  const answered = assessment.questions.filter(item => (answers[item.id]?.length || 0) > 0).length;
  function select(index: number) {
    const next = assessment.questions[index];
    if (!next) return;
    const query = new URLSearchParams(params);
    query.delete("question");
    query.set(parameter, next.id);
    setParams(query);
  }
  if (!question)
    return (
      <>
        <p>No questions are available in this test.</p>
        {actions}
      </>
    );
  return (
    <div className="learning-assessment-grid">
      <nav className="learning-question-nav" aria-label="Test Questions">
        <div className="learning-test-progress">
          <strong>Progress</strong>
          <span>
            {answered} of {assessment.questions.length} answered
          </span>
          <progress
            value={answered}
            max={assessment.questions.length}
            aria-label="Questions answered"
          />
        </div>
        <h2>Questions</h2>
        <ol>
          {assessment.questions.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={selected === index ? "step" : undefined}
                data-answered={answers[item.id]?.length ? "" : undefined}
                disabled={disabled}
                onClick={() => select(index)}
              >
                <span className="sr-only">Question </span>
                {index + 1}
                {!!answers[item.id]?.length && <span className="sr-only">, Answered</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="course-test-questions">
        <p className="learning-question-number">
          Question {selected + 1} of {assessment.questions.length}
        </p>
        <fieldset key={question.id} disabled={disabled}>
          <legend>Question {selected + 1}</legend>
          <LearningInstruction text={question.prompt} />
          <p className="muted">
            {question.kind === "multiple" ? "Select all that apply." : "Select one answer."}
          </p>
          {question.choices.map(choice => (
            <label
              className="course-test-choice"
              key={choice.id}
              data-selected={answers[question.id]?.includes(choice.id) || undefined}
            >
              <input
                type={question.kind === "multiple" ? "checkbox" : "radio"}
                name={`answer-${assessment.id}-${question.id}`}
                checked={!!answers[question.id]?.includes(choice.id)}
                onChange={event =>
                  change(
                    question.id,
                    question.kind === "multiple"
                      ? event.target.checked
                        ? [...(answers[question.id] || []), choice.id]
                        : (answers[question.id] || []).filter(id => id !== choice.id)
                      : [choice.id]
                  )
                }
              />
              <span>{choice.text}</span>
            </label>
          ))}
        </fieldset>
        <div className="learning-question-actions">
          <button
            type="button"
            className="button subtle"
            disabled={disabled || selected === 0}
            onClick={() => select(selected - 1)}
          >
            <ArrowLeft size={15} />
            Previous
          </button>
          <button
            type="button"
            className="button"
            disabled={disabled || selected === assessment.questions.length - 1}
            onClick={() => select(selected + 1)}
          >
            Next
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
      <aside className="learning-test-details">
        <h2>Test Details</h2>
        <dl>
          <div>
            <dt>Questions</dt>
            <dd>{assessment.questions.length}</dd>
          </div>
          <div>
            <dt>Passing score</dt>
            <dd>
              {assessment.passingScore === undefined
                ? "Not required"
                : `${assessment.passingScore}%`}
            </dd>
          </div>
          <div>
            <dt>Course completion</dt>
            <dd>{assessment.requiredForCompletion ? "Required" : "Optional"}</dd>
          </div>
        </dl>
        <p>Your answers save automatically. You can return to any question before submitting.</p>
        <p>Submit when you're done to see your score.</p>
        {actions}
      </aside>
    </div>
  );
}
function Result({
  result,
  courseId,
  version,
  preview = false
}: {
  result: TestResult;
  courseId: string;
  version: number;
  preview?: boolean;
}) {
  const [params] = useSearchParams();
  return (
    <div
      className="course-test-result"
      role="status"
      data-result={
        result.passingScore === undefined ? "completed" : result.passed ? "passed" : "not-passed"
      }
    >
      <h3>
        {result.passingScore === undefined
          ? "Test Completed"
          : result.passed
            ? "Passed"
            : "Not Passed"}
      </h3>
      <p>
        Score: {result.score} / {result.total} (
        {result.total ? Math.round((result.score / result.total) * 100) : 0}%)
      </p>
      {result.passingScore !== undefined && <p>Passing Score: {result.passingScore}%</p>}
      {result.revisitLessonIds.length > 0 && (
        <>
          <h4>Lessons to Revisit</h4>
          <ul>
            {result.revisitLessonIds.map((lessonId, index) => (
              <li key={lessonId}>
                <Link
                  to={coursePath(courseId, {
                    lessonId,
                    version,
                    preview,
                    returnTo: params.get("returnTo")
                  })}
                >
                  Review Lesson {index + 1}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
function AttemptForm({
  profileId,
  initial,
  assessment,
  reload,
  onSubmitted
}: {
  profileId: string;
  initial: CourseAttempt;
  assessment: LearnerAssessment;
  reload: () => Promise<TestStatus>;
  onSubmitted: () => void;
}) {
  const attempt = useCourseAttempt(profileId, initial, onSubmitted),
    [recovering, setRecovering] = useState(false),
    [recoveryError, setRecoveryError] = useState<Error>();
  async function recover(keep: boolean) {
    setRecovering(true);
    setRecoveryError(undefined);
    try {
      const status = await reload();
      if (status.attempt) {
        if (keep && status.attempt.id === initial.id && status.attempt.state === "open")
          attempt.keepLocal(status.attempt);
        else attempt.useServer(status.attempt);
      }
    } catch (error) {
      setRecoveryError(error as Error);
    } finally {
      setRecovering(false);
    }
  }
  if (attempt.attempt.state === "submitted")
    return (
      <Result
        courseId={initial.courseId}
        version={initial.version}
        result={{
          score: attempt.attempt.score!,
          total: attempt.attempt.total!,
          passed: attempt.attempt.passed!,
          passingScore: assessment.passingScore,
          revisitLessonIds: attempt.attempt.revisitLessonIds || []
        }}
      />
    );
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        void attempt.submit();
      }}
    >
      <Questions
        assessment={assessment}
        answers={attempt.answers}
        disabled={attempt.submitting || attempt.conflict}
        change={attempt.change}
        actions={
          !attempt.conflict && (
            <div className="actions">
              {attempt.error && (
                <button
                  type="button"
                  className="button subtle"
                  disabled={attempt.saving || attempt.submitting}
                  onClick={() => void attempt.save().catch(() => undefined)}
                >
                  Retry Save
                </button>
              )}
              <button type="submit" className="button primary" disabled={attempt.submitting}>
                {attempt.submitting ? "Submitting…" : "Submit Test"}
              </button>
            </div>
          )
        }
      />
      <div className="course-test-save" role="status">
        {attempt.saving ? null : attempt.error || attempt.conflict ? (
          "Answers Not Saved"
        ) : (
          "Answers Save Automatically"
        )}
      </div>
      <ErrorBox error={attempt.error || recoveryError} />
      {attempt.recoveryError && <p role="alert">{attempt.recoveryError}</p>}
      {attempt.conflict && (
        <div className="course-test-conflict">
          <p>This attempt was updated in another tab or device. Choose which answers to keep.</p>
          <div className="actions">
            <button
              type="button"
              className="button subtle"
              disabled={recovering}
              onClick={() => void recover(false)}
            >
              Use Saved Answers
            </button>
            <button
              type="button"
              className="button subtle"
              disabled={recovering}
              onClick={() => void recover(true)}
            >
              Keep My Answers
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
function PreviewTest({
  courseId,
  assessment
}: {
  courseId: string;
  assessment: LearnerAssessment;
}) {
  const [answers, setAnswers] = useState<Answers>({}),
    [result, setResult] = useState<TestResult>(),
    [error, setError] = useState<Error>(),
    [pending, setPending] = useState(false),
    lock = useRef(false);
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(undefined);
    try {
      setResult(await courseAssessmentApi.preview(courseId, assessment.id, answers));
    } catch (error) {
      setError(error as Error);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="muted">Learner Preview. No attempt or progress will be recorded.</p>
      {result ? (
        <>
          <Result courseId={courseId} version={0} preview result={result} />
          <button
            type="button"
            className="button subtle"
            onClick={() => {
              setResult(undefined);
              setAnswers({});
            }}
          >
            Try Again
          </button>
        </>
      ) : (
        <>
          <Questions
            assessment={assessment}
            answers={answers}
            disabled={pending}
            change={(id, value) => setAnswers(current => ({ ...current, [id]: value }))}
            actions={
              <div className="actions">
                <button className="button primary" disabled={pending}>
                  {pending ? "Checking…" : "Submit Preview"}
                </button>
              </div>
            }
          />
          <ErrorBox error={error} />
        </>
      )}
    </form>
  );
}
