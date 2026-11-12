import { useState } from "react";
import { Question } from "@phosphor-icons/react";
import { useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, Field, Modal } from "../components/ui";
import { courseOperations, type ExerciseSubmission, type LessonProblem } from "./courseOperations";
import { useCourseAction } from "./useCourseAction";
import { CoursePagination } from "./CourseCatalog";
import { InlineLoader } from "../components/loading/Loaders";

export function CourseExerciseFeedback({
  courseId,
  exerciseId,
  version
}: {
  courseId: string;
  exerciseId: string;
  version: number;
}) {
  const [page, setPage] = useState(1),
    [text, setText] = useState(""),
    task = useCourseAction(),
    [params] = useSearchParams();
  const state = useExpansion(`course-feedback:${courseId}:${exerciseId}:${page}`, () =>
    courseOperations.submissions(courseId, exerciseId, page)
  );
  const data = state.data;
  if (data && !data.promise && !data.items.length) return null;
  return (
    <section className="course-exercise-feedback">
      <h3>Private Exercise Feedback</h3>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {data && (
          <>
            {data.promise && (
              <p className="small muted">
                Response within {new Intl.NumberFormat().format(data.promise.responseHours)}{" "}
                {data.promise.responseHours === 1 ? "hour" : "hours"}.
                {data.promise.maxRounds !== undefined && (
                  <>
                    {" "}
                    Up to {data.promise.maxRounds}{" "}
                    {data.promise.maxRounds === 1 ? "round" : "rounds"}.
                  </>
                )}
              </p>
            )}
            {data.maySubmit &&
              page === 1 &&
              (!data.promise?.maxRounds ||
                !data.items[0] ||
                data.items[0].round < data.promise.maxRounds) && (
                <form
                  className="form-stack"
                  onSubmit={event => {
                    event.preventDefault();
                    void task.run(
                      { version, text },
                      input => courseOperations.submit(courseId, exerciseId, input),
                      () => {
                        setText("");
                        return state.refresh();
                      }
                    );
                  }}
                >
                  <Field
                    label={data.items.length ? "Revised Submission" : "Your Submission"}
                    required
                  >
                    <textarea
                      value={text}
                      onChange={event => setText(event.target.value)}
                      rows={6}
                      maxLength={40000}
                      required
                      disabled={task.pending}
                    />
                  </Field>
                  <ErrorBox error={task.error} />
                  <button className="button subtle" disabled={task.pending}>
                    {task.pending ? (
                      <InlineLoader label="Submitting…" />
                    ) : data.items.length ? (
                      "Resubmit Exercise"
                    ) : (
                      "Submit Exercise"
                    )}
                  </button>
                </form>
              )}
            {!data.items.length && <p className="muted">No submissions yet.</p>}
            {data.items
              .filter(submission => submission.id !== params.get("submission"))
              .map(submission => (
                <CourseSubmission
                  key={submission.id}
                  submission={submission}
                  refresh={() => void state.refresh()}
                />
              ))}
            <CoursePagination
              page={page}
              next={data.next}
              pending={state.loading}
              onPage={setPage}
            />
          </>
        )}
      </DataState>
    </section>
  );
}
export function CourseLinkedRecords({ courseId }: { courseId: string }) {
  const [params] = useSearchParams(),
    problemId = params.get("problem"),
    submissionId = params.get("submission");
  const problem = useExpansion(`course-linked-problem:${courseId}:${problemId}`, () =>
    problemId ? courseOperations.problem(courseId, problemId) : Promise.resolve(undefined)
  );
  const submission = useExpansion(`course-linked-submission:${courseId}:${submissionId}`, () =>
    submissionId ? courseOperations.submission(courseId, submissionId) : Promise.resolve(undefined)
  );
  return (
    <>
      {problemId && (
        <section className="course-linked-record">
          <h2>Lesson Problem</h2>
          <DataState
            loading={problem.loading}
            hasData={problem.data !== undefined}
            error={problem.error}
            retry={() => void problem.refresh()}
          >
            {problem.data && (
              <CourseProblemRecord problem={problem.data} refresh={() => void problem.refresh()} />
            )}
          </DataState>
        </section>
      )}
      {submissionId && (
        <section className="course-linked-record">
          <h2>Exercise Feedback</h2>
          <DataState
            loading={submission.loading}
            hasData={submission.data !== undefined}
            error={submission.error}
            retry={() => void submission.refresh()}
          >
            {submission.data && (
              <CourseSubmission
                submission={submission.data}
                refresh={() => void submission.refresh()}
              />
            )}
          </DataState>
        </section>
      )}
    </>
  );
}
export function CourseSubmission({
  submission,
  owner = false,
  refresh
}: {
  submission: ExerciseSubmission;
  owner?: boolean;
  refresh: () => void;
}) {
  const [text, setText] = useState(""),
    task = useCourseAction(),
    overdue = useCourseAction();
  return (
    <article className="course-submission" id={`submission-${submission.id}`}>
      <header>
        <strong>Round {submission.round}</strong>
        {owner && submission.learner && (
          <span>
            {submission.learner.name} <span className="muted">@{submission.learner.handle}</span>
          </span>
        )}
        <time dateTime={submission.createdAt}>
          {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
            new Date(submission.createdAt)
          )}
        </time>
      </header>
      <p className="preserve-lines">{submission.text}</p>
      {submission.feedback ? (
        <div className="course-submission-feedback">
          <h4>Creator Feedback</h4>
          <p className="preserve-lines">{submission.feedback.text}</p>
          <time className="small muted" dateTime={submission.feedback.createdAt}>
            {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
              new Date(submission.feedback.createdAt)
            )}
          </time>
        </div>
      ) : (
        <>
          <p className="small">
            Feedback Due{" "}
            <time dateTime={submission.dueAt}>
              {new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
                timeStyle: "short"
              }).format(new Date(submission.dueAt))}
            </time>
          </p>
          {owner ? (
            <form
              className="form-stack"
              onSubmit={event => {
                event.preventDefault();
                void task.run(
                  { text },
                  input => courseOperations.feedback(submission.id, input),
                  () => {
                    setText("");
                    refresh();
                  }
                );
              }}
            >
              <Field label="Feedback" required>
                <textarea
                  value={text}
                  onChange={event => setText(event.target.value)}
                  required
                  maxLength={40000}
                  rows={5}
                  disabled={task.pending}
                />
              </Field>
              <ErrorBox error={task.error} />
              <button className="button" disabled={task.pending}>
                {task.pending ? <InlineLoader label="Sending…" /> : "Send Feedback"}
              </button>
            </form>
          ) : (
            Date.parse(submission.dueAt) < Date.now() && (
              <>
                {submission.overdueReportId || overdue.saved ? (
                  <p role="status">Overdue Feedback Reported</p>
                ) : (
                  <button
                    className="text-link"
                    disabled={overdue.pending}
                    onClick={() =>
                      void overdue.run(
                        {},
                        input => courseOperations.overdue(submission.id, input.requestId),
                        refresh
                      )
                    }
                  >
                    Report Overdue Feedback
                  </button>
                )}
                <ErrorBox error={overdue.error} />
              </>
            )
          )}
        </>
      )}
    </article>
  );
}
export function CourseLessonProblem({
  courseId,
  lessonId,
  version,
  compact = false
}: {
  courseId: string;
  lessonId: string;
  version: number;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [reason, setReason] = useState(""),
    [details, setDetails] = useState(""),
    task = useCourseAction();
  const form = (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run({ version, lessonId, reason, details }, input =>
          courseOperations.reportProblem(courseId, input)
        );
      }}
    >
      {!compact && <h2>Report a Lesson Problem</h2>}
      {task.saved ? (
        <p role="status">Sent to the Creator</p>
      ) : (
        <>
          <Field label="Problem" required>
            <select
              value={reason}
              onChange={event => setReason(event.target.value)}
              required
              disabled={task.pending}
            >
              <option value="">Select a Problem</option>
              {[
                ["inaccurate-steps", "Inaccurate Steps"],
                ["missing-files", "Missing Files"],
                ["broken-video", "Broken Video"],
                ["other", "Other"]
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Details" required>
            <textarea
              value={details}
              onChange={event => setDetails(event.target.value)}
              required
              maxLength={5000}
              rows={4}
              disabled={task.pending}
            />
          </Field>
          <ErrorBox error={task.error} />
          <button className="button subtle" disabled={task.pending}>
            {task.pending ? <InlineLoader label="Sending…" /> : "Send to Creator"}
          </button>
        </>
      )}
      <button
        type="button"
        className="text-link"
        disabled={task.pending}
        onClick={() => setOpen(false)}
      >
        {task.saved ? "Close" : "Cancel"}
      </button>
    </form>
  );
  return (
    <div className={compact ? "learning-report-problem" : "course-secondary-actions"}>
      {open ? (
        compact ? (
          <Modal
            title="Report a Lesson Problem"
            onClose={() => setOpen(false)}
            dismissible={!task.pending}
          >
            {form}
          </Modal>
        ) : (
          form
        )
      ) : (
        <button
          type="button"
          className="text-link"
          aria-label={compact ? "Report a Lesson Problem" : undefined}
          onClick={() => setOpen(true)}
        >
          {compact ? (
            <>
              <Question size={17} aria-hidden="true" />
              <span>Report a Problem</span>
            </>
          ) : (
            "Report a Lesson Problem"
          )}
        </button>
      )}
    </div>
  );
}
export function CourseProblemRecord({
  problem,
  owner = false,
  refresh,
  defaultOpen = false,
  onClose
}: {
  problem: LessonProblem;
  owner?: boolean;
  refresh: () => void;
  defaultOpen?: boolean;
  onClose?: () => void;
}) {
  const [resolution, setResolution] = useState(""),
    [open, setOpen] = useState(defaultOpen),
    task = useCourseAction();
  return (
    <article className="course-problem" id={`problem-${problem.id}`}>
      <h2>Report Details</h2>
      <dl className="learning-report-details">
        <div>
          <dt>Submitted Text</dt>
          <dd className="preserve-lines">{problem.details}</dd>
        </div>
        <div>
          <dt>Course Version</dt>
          <dd>v{problem.version}</dd>
        </div>
        <div>
          <dt>Lesson</dt>
          <dd>{problem.lessonTitle}</dd>
        </div>
        {owner && problem.reporter && (
          <div>
            <dt>Reporter</dt>
            <dd>
              {problem.reporter.name} ·{" "}
              <time dateTime={problem.createdAt}>
                {new Date(problem.createdAt).toLocaleDateString()}
              </time>
            </dd>
          </div>
        )}
        {!owner && (
          <div>
            <dt>Status</dt>
            <dd>{problem.status === "open" ? "Open" : "Resolved"}</dd>
          </div>
        )}
      </dl>
      {problem.resolution && (
        <p className="preserve-lines">
          <strong>Creator Response</strong>
          <br />
          {problem.resolution}
        </p>
      )}
      {owner &&
        problem.status === "open" &&
        (open ? (
          <form
            className="form-stack learning-report-resolution"
            onSubmit={event => {
              event.preventDefault();
              void task.run(
                { resolution },
                input => courseOperations.resolveProblem(problem.courseId, problem.id, input),
                refresh
              );
            }}
          >
            <Field label="Resolution Notes" required>
              <textarea
                value={resolution}
                onChange={event => setResolution(event.target.value)}
                rows={3}
                maxLength={5000}
                required
                disabled={task.pending}
              />
            </Field>
            <ErrorBox error={task.error} />
            <div className="actions">
              <button className="button" disabled={task.pending}>
                {task.pending ? <InlineLoader label="Saving…" /> : "Save Resolution"}
              </button>
              <button
                type="button"
                className="button subtle"
                disabled={task.pending}
                onClick={() => {
                  if (!resolution.trim()) onClose?.();
                  else setOpen(false);
                }}
              >
                Keep Open
              </button>
            </div>
          </form>
        ) : (
          <button className="text-link" onClick={() => setOpen(true)}>
            Resolve Report
          </button>
        ))}
    </article>
  );
}
