import { PageFrame } from "../components/PageFrame";
import "./foundry-learning.css";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, Field, PageHead } from "../components/ui";
import {
  courseOperations,
  moderationCourseFileUrl,
  type CourseModerationRecord,
  type ManagedCourse
} from "./courseOperations";
import { LearningInstruction as CourseInstruction } from "./LearningInstruction";
import { CourseContent } from "./CourseContent";
import { CourseExerciseContent } from "./CourseExerciseContent";
import { documentReferences } from "./courseOutline";
import type { LearnerAssessment } from "../domain/courses";
import { CoursePagination } from "./CourseCatalog";
import { useCourseAction } from "./useCourseAction";
import { InlineLoader } from "../components/loading/Loaders";
import "./courseLearner.css";
export function CourseModeration() {
  const { courseId } = useParams();
  return courseId ? (
    <CourseModerationDetail key={courseId} courseId={courseId} />
  ) : (
    <CourseModerationQueue />
  );
}
function CourseModerationQueue() {
  const [page, setPage] = useState(1),
    state = useExpansion(`course-moderation:${page}`, () => courseOperations.moderation(page));
  return (
    <PageFrame className="course-page learning-course-moderation">
      <PageHead
        variant="operational"
        title="Course Moderation"
        actions={
          <Link className="text-link" to="/moderation">
            Other Reports
          </Link>
        }
      />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            {state.data.items.length ? (
              state.data.items.map(report => (
                <article className="course-problem" key={report.id}>
                  <h2>
                    <Link
                      to={`/moderation/courses/${encodeURIComponent(report.courseId)}?report=${encodeURIComponent(report.id)}`}
                    >
                      {report.evidence.title || report.courseId}
                    </Link>
                  </h2>
                  <p>
                    {report.reason} · {report.status}
                  </p>
                  <p>{report.details}</p>
                </article>
              ))
            ) : (
              <p>No course reports.</p>
            )}
            <CoursePagination
              page={page}
              next={state.data.next}
              pending={state.loading}
              onPage={setPage}
            />
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
function CourseModerationDetail({ courseId }: { courseId: string }) {
  const state = useExpansion(`course-moderation:${courseId}`, () =>
      courseOperations.moderationDetail(courseId)
    ),
    [params] = useSearchParams();
  return (
    <PageFrame className="course-page learning-course-moderation">
      <PageHead
        variant="operational"
        title="Course Moderation"
        actions={
          <Link className="text-link" to="/moderation/courses">
            Back to Course Reports
          </Link>
        }
      />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <h2>{state.data.course.title}</h2>
            <p>
              {state.data.course.takedown
                ? "Access Revoked by Moderation"
                : state.data.course.enrollmentLock
                  ? "New Enrollments Paused"
                  : "No Enrollment Restriction"}
            </p>
            {state.data.course.enrollmentLock && (
              <ul>
                {state.data.course.enrollmentLock.checklist.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            )}
            {state.data.course.publishedVersion > 0 && (
              <ModerationContent courseId={courseId} latest={state.data.course.publishedVersion} />
            )}
            <CourseModerationAction
              course={state.data.course}
              reportId={params.get("report") || undefined}
              refresh={() => void state.refresh()}
            />
            {state.data.reports.map(report => (
              <ReportRecord key={report.id} report={report} refresh={() => void state.refresh()} />
            ))}
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
function ModerationContent({ courseId, latest }: { courseId: string; latest: number }) {
  const [open, setOpen] = useState(false),
    [version, setVersion] = useState(latest);
  const state = useExpansion(`course-moderation-content:${courseId}:${version}:${open}`, () =>
    open ? courseOperations.moderationContent(courseId, version) : Promise.resolve(undefined)
  );
  const data = state.data?.data,
    embedded = new Set(
      data?.lessons.flatMap(lesson =>
        documentReferences(lesson.body, "courseAssessment", "assessmentId")
      ) || []
    );
  return (
    <section className="course-dashboard-section">
      <button
        className="button subtle"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
      >
        {open ? "Close Published Content" : "Inspect Published Content"}
      </button>
      {open && (
        <>
          <Field label="Published Version">
            <input
              type="number"
              min={1}
              max={latest}
              step={1}
              value={version}
              onChange={event => {
                const value = Number(event.target.value);
                if (Number.isSafeInteger(value) && value >= 1 && value <= latest) setVersion(value);
              }}
            />
          </Field>
          <DataState
            loading={state.loading}
            hasData={state.data !== undefined}
            error={state.error}
            retry={() => void state.refresh()}
          >
            {data && (
              <>
                <h3>
                  {data.title} · Version {state.data!.version}
                </h3>
                <CourseInstruction text={data.description} />
                <ModerationFiles courseId={courseId} version={version} ids={data.downloadIds} />
                {data.lessons.map(lesson => (
                  <details className="course-moderation-lesson" key={lesson.id}>
                    <summary>{lesson.title}</summary>
                    <CourseContent
                      document={lesson.body}
                      courseId={courseId}
                      version={version}
                      downloadNames={data.downloadNames}
                      mediaDelivery={{
                        scope: "moderation",
                        source: id => moderationCourseFileUrl(courseId, id, version),
                        file: id => courseOperations.moderationFile(courseId, id, version)
                      }}
                      renderExercise={id => {
                        const exercise = data.exercises.find(
                          item => item.id === id && item.lessonId === lesson.id
                        );
                        return exercise ? (
                          <CourseExerciseContent exercise={exercise} />
                        ) : (
                          <p>This exercise is unavailable.</p>
                        );
                      }}
                      renderAssessment={id => {
                        const assessment = data.assessments.find(item => item.id === id);
                        return assessment ? (
                          <ModerationAssessment assessment={assessment} />
                        ) : (
                          <p>This assessment is unavailable.</p>
                        );
                      }}
                    />
                  </details>
                ))}
                {data.assessments
                  .filter(item => !embedded.has(item.id))
                  .map(item => (
                    <ModerationAssessment key={item.id} assessment={item} />
                  ))}
              </>
            )}
          </DataState>
        </>
      )}
    </section>
  );
}
function ModerationAssessment({ assessment }: { assessment: LearnerAssessment }) {
  return (
    <section className="course-moderation-assessment">
      <h3>{assessment.title || (assessment.kind === "quiz" ? "Quiz" : "Test")}</h3>
      <p>
        {assessment.kind === "quiz"
          ? "Practice quiz"
          : assessment.requiredForCompletion
            ? "Required test"
            : "Optional test"}
        {assessment.passingScore === undefined
          ? ""
          : ` · Passing score ${assessment.passingScore}%`}
      </p>
      <ol>
        {assessment.questions.map(question => (
          <li key={question.id}>
            <CourseInstruction text={question.prompt} />
            <ul>
              {question.choices.map(choice => (
                <li key={choice.id}>{choice.text}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
function ModerationFiles({
  courseId,
  version,
  ids
}: {
  courseId: string;
  version: number;
  ids: string[];
}) {
  const state = useExpansion(
    `course-moderation-files:${courseId}:${version}:${ids.join(",")}`,
    () => Promise.all(ids.map(fileId => courseOperations.moderationFile(courseId, fileId, version)))
  );
  if (!ids.length) return null;
  return (
    <>
      <ErrorBox error={state.error} />
      <ul>
        {state.data?.map(file => (
          <li key={file.id}>
            <a href={moderationCourseFileUrl(courseId, file.id, version)}>{file.name}</a>
          </li>
        ))}
      </ul>
    </>
  );
}
function CourseModerationAction({
  course,
  reportId,
  refresh
}: {
  course: ManagedCourse;
  reportId?: string;
  refresh: () => void;
}) {
  const [action, setAction] = useState<
      "pause-enrollments" | "reopen-enrollments" | "takedown" | "restore"
    >(),
    [reason, setReason] = useState(""),
    [checklist, setChecklist] = useState(""),
    task = useCourseAction();
  if (!action)
    return (
      <div className="actions course-secondary-actions">
        {course.takedown ? (
          <button className="button subtle" onClick={() => setAction("restore")}>
            Restore Course Access
          </button>
        ) : (
          <>
            {course.enrollmentLock ? (
              <button className="button subtle" onClick={() => setAction("reopen-enrollments")}>
                Verify Corrections & Reopen
              </button>
            ) : (
              <button className="button subtle" onClick={() => setAction("pause-enrollments")}>
                Pause New Enrollments
              </button>
            )}
            <button className="button danger" onClick={() => setAction("takedown")}>
              Take Down Course
            </button>
          </>
        )}
      </div>
    );
  const title = {
    "pause-enrollments": "Pause New Enrollments",
    "reopen-enrollments": "Verify Corrections & Reopen",
    takedown: "Take Down Course",
    restore: "Restore Course Access"
  }[action];
  return (
    <form
      className="form-stack course-moderation-form"
      onSubmit={event => {
        event.preventDefault();
        void task.run(
          {
            action,
            revision: course.revision,
            reason,
            checklist: checklist
              .split("\n")
              .map(line => line.trim())
              .filter(Boolean),
            ...(reportId ? { reportId } : {})
          },
          input => courseOperations.moderate(course.id, input),
          () => {
            setAction(undefined);
            setReason("");
            setChecklist("");
            refresh();
          }
        );
      }}
    >
      <h3>{title}</h3>
      {action === "takedown" && (
        <p>
          This revokes learner access. Use it for confirmed safety, legal, or policy violations.
        </p>
      )}
      {action === "reopen-enrollments" && (
        <p>Confirm that you reviewed and verified the required corrections.</p>
      )}
      <Field label="Decision" required>
        <textarea
          value={reason}
          onChange={event => setReason(event.target.value)}
          maxLength={5000}
          rows={4}
          required
          disabled={task.pending}
        />
      </Field>
      {action === "pause-enrollments" && (
        <Field label="Required Corrections" required hint="One correction per line.">
          <textarea
            value={checklist}
            onChange={event => setChecklist(event.target.value)}
            rows={5}
            required
            disabled={task.pending}
          />
        </Field>
      )}
      <ErrorBox error={task.error} />
      <div className="actions">
        <button
          className={action === "takedown" ? "button danger" : "button"}
          disabled={task.pending}
        >
          {task.pending ? <InlineLoader label="Saving…" /> : title}
        </button>
        <button
          className="button subtle"
          type="button"
          onClick={() => setAction(undefined)}
          disabled={task.pending}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
function ReportRecord({
  report,
  refresh
}: {
  report: CourseModerationRecord;
  refresh: () => void;
}) {
  const [action, setAction] = useState<"dismiss" | "hide" | "restore">(),
    [reason, setReason] = useState(""),
    task = useCourseAction();
  return (
    <article className="course-problem" id={`report-${report.id}`}>
      <header>
        <strong>{report.reason}</strong>
        <span>{report.status}</span>
      </header>
      <p className="preserve-lines">{report.details}</p>
      <p className="small muted">
        {report.id} · Reporter {report.reporterId} ·{" "}
        <time dateTime={report.createdAt}>
          {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
            new Date(report.createdAt)
          )}
        </time>
      </p>
      {report.evidence.review && (
        <blockquote className="preserve-lines">{report.evidence.review.text}</blockquote>
      )}
      {report.note && <p>{report.note}</p>}
      {action ? (
        <form
          className="form-stack"
          onSubmit={event => {
            event.preventDefault();
            void task.run(
              { reason, action },
              input =>
                action === "dismiss"
                  ? courseOperations.dismiss(report.id, { requestId: input.requestId, reason })
                  : courseOperations.moderateReview(report.targetId, {
                      requestId: input.requestId,
                      reason,
                      action
                    }),
              () => {
                setAction(undefined);
                refresh();
              }
            );
          }}
        >
          <Field label="Reason" required>
            <textarea
              required
              value={reason}
              maxLength={5000}
              rows={3}
              disabled={task.pending}
              onChange={event => setReason(event.target.value)}
            />
          </Field>
          <ErrorBox error={task.error} />
          <div className="actions">
            <button
              className={action === "hide" ? "button danger" : "button subtle"}
              disabled={task.pending}
            >
              {action === "dismiss"
                ? "Dismiss Report"
                : action === "hide"
                  ? "Hide Review"
                  : "Restore Review"}
            </button>
            <button
              className="text-link"
              type="button"
              disabled={task.pending}
              onClick={() => setAction(undefined)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="actions">
          {report.status === "open" && (
            <button className="text-link" onClick={() => setAction("dismiss")}>
              Dismiss Report
            </button>
          )}
          {report.kind === "courseReviews" && (
            <>
              <button className="button danger" onClick={() => setAction("hide")}>
                Hide Review
              </button>
              <button className="text-link" onClick={() => setAction("restore")}>
                Restore Review
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
