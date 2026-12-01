import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowLeft, ArrowRight, CaretDown, SidebarSimple } from "@/components/icons";
import { PageFrame } from "../components/PageFrame";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";
import {
  LESSON_KIND_LABELS,
  lessonKind,
  type CourseOverview as Overview,
  type CourseProgress
} from "../domain/courses";
import { LessonKindIcon } from "./LessonKindIcon";
import { courseServices } from "../services/courses";
import { CourseEnrollment, CoursePreviewBar } from "./CourseOverview";
import { CourseContent } from "./CourseContent";
import { CourseExerciseContent } from "./CourseExerciseContent";
import { CourseStructure, learnerOutline } from "./CourseStructure";
import { CourseQuiz } from "./CourseQuiz";
import { CourseExerciseFeedback, CourseLessonProblem, CourseLinkedRecords } from "./CourseFeedback";
import CourseTest from "./CourseTest";
import { coursePath, courseVersion } from "./coursePaths";
import { InlineLoader } from "../components/loading/Loaders";
import { CompanionProducts } from "../components/MarketTrust";
import { LessonPopOut, LessonPopOutElsewhere, useLessonPopOutLifetime } from "./LessonPopOut";
import "./courses.css";
import "./courseLearner.css";
import "./foundry-learning.css";

export function CourseReader({
  preview = false,
  test = false
}: {
  preview?: boolean;
  test?: boolean;
}) {
  const { courseId = "", lessonId, testId } = useParams(),
    [params] = useSearchParams();
  useLessonPopOutLifetime();
  return (
    <Reader
      key={`${courseId}:${lessonId}:${testId}:${params.get("version")}:${preview}`}
      courseId={courseId}
      lessonId={lessonId}
      testId={test ? testId : undefined}
      preview={preview}
    />
  );
}
function Reader({
  courseId,
  lessonId,
  testId,
  preview
}: {
  courseId: string;
  lessonId?: string;
  testId?: string;
  preview: boolean;
}) {
  const [params] = useSearchParams(),
    requestedVersion = courseVersion(params),
    returnTo = params.get("returnTo");
  const overview = useExpansion(
    `course-read-overview:${courseId}:${requestedVersion}:${preview}`,
    () => courseServices.overview(courseId, requestedVersion, preview)
  );
  const data = overview.data;
  const progress = useExpansion(
    `course-lesson-progress:${courseId}:${data?.version}:${data?.enrolled}:${preview}`,
    () =>
      data?.enrolled && !preview
        ? courseServices.progress(courseId, data.version)
        : Promise.resolve(undefined),
    { enabled: !!data?.enrolled && !preview }
  );
  const currentTest = data?.assessments.find(test => test.id === testId);
  // Expanded by default (and on the server); readers can fold the desktop outline away.
  const [outlineCollapsed, setOutlineCollapsed] = useState(false);
  return (
    <PageFrame
      className={`course-page learning-reader-page${testId ? " learning-assessment-page" : ""}`}
    >
      {preview && <CoursePreviewBar courseId={courseId} returnTo={returnTo} />}
      {!preview && <CourseLinkedRecords courseId={courseId} />}
      <DataState
        variant="page"
        errorHeadingLevel={1}
        loading={overview.loading}
        hasData={overview.data !== undefined}
        error={overview.error}
        retry={() => void overview.refresh()}
      >
        {data && (
          <>
            <header className="learning-reader-heading">
              <div>
                <Link
                  to={coursePath(courseId, { version: data.version, preview, returnTo })}
                  className="learning-reader-back"
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                  <span>{testId ? "Back to Course" : data.details.title || "Course"}</span>
                </Link>
              </div>
              {!testId && (
                <div className="learning-reader-progress">
                  {preview ? (
                    <span>Learner preview</span>
                  ) : progress.data ? (
                    <>
                      <span>
                        {progress.data.lessonIds.length} of {data.lessons.length} lessons complete
                      </span>
                      <progress
                        value={progress.data.lessonIds.length}
                        max={data.lessons.length || 1}
                        aria-label="Lessons complete"
                      />
                    </>
                  ) : data.enrolled ? (
                    progress.error ? (
                      <span role="status">Progress unavailable</span>
                    ) : (
                      <InlineLoader status label="Loading progress…" />
                    )
                  ) : (
                    <span>
                      {data.entitled
                        ? "Course preview"
                        : data.lessons[0]?.id === lessonId
                          ? "Free lesson preview"
                          : "Enrollment required"}
                    </span>
                  )}
                </div>
              )}
              {!testId && (
                <button
                  type="button"
                  className="button subtle small learning-outline-toggle"
                  aria-expanded={!outlineCollapsed}
                  aria-controls="course-reader-outline"
                  onClick={() => setOutlineCollapsed(!outlineCollapsed)}
                >
                  <SidebarSimple size={16} aria-hidden="true" />
                  {outlineCollapsed ? "Show Outline" : "Hide Outline"}
                </button>
              )}
              {!testId && lessonId && data.enrolled && !preview && (
                <CourseLessonProblem
                  courseId={courseId}
                  lessonId={lessonId}
                  version={data.version}
                  compact
                />
              )}
            </header>
            {testId && (
              <header className="learning-assessment-heading">
                <div>
                  <h1>
                    {currentTest?.title ||
                      (currentTest?.kind === "quiz" ? "Course Quiz" : "Course Test")}
                  </h1>
                  <p>{data.details.title}</p>
                </div>
                <span>Course v{data.version}</span>
              </header>
            )}
            <div
              className={testId ? "learning-assessment-content" : "course-reader-layout"}
              data-outline={!testId && outlineCollapsed ? "collapsed" : undefined}
            >
              {!testId && (
                <CourseLessonNavigation
                  overview={data}
                  lessonId={lessonId}
                  testId={testId}
                  returnTo={returnTo}
                  progress={progress.data}
                />
              )}
              <article className="course-reader-content">
                {testId && <LessonPopOutElsewhere />}
                {testId ? (
                  data.entitled ? (
                    <AssessmentPage
                      overview={data}
                      assessmentId={testId}
                      returnTo={returnTo}
                      onProgress={() => void progress.refresh({ background: true })}
                    />
                  ) : (
                    <>
                      <h1>Enroll to Open This Assessment</h1>
                      <CourseEnrollment overview={data} refresh={() => void overview.refresh()} />
                    </>
                  )
                ) : (
                  lessonId && (
                    <Lesson
                      key={`${lessonId}:${data.version}:${data.enrolled}`}
                      overview={data}
                      lessonId={lessonId}
                      returnTo={returnTo}
                      refresh={() => void overview.refresh()}
                    />
                  )
                )}
              </article>
            </div>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}

function AssessmentPage({
  overview: data,
  assessmentId,
  returnTo,
  onProgress
}: {
  overview: Overview;
  assessmentId: string;
  returnTo?: string | null;
  onProgress: () => void;
}) {
  const state = useExpansion(
    `course-assessment:${data.course.id}:${data.version}:${assessmentId}:${data.preview}`,
    () => courseServices.assessment(data.course.id, assessmentId, data.version, data.preview)
  );
  const entries = learnerOutline(data).filter(item => item.kind !== "section"),
    index = entries.findIndex(item => item.id === assessmentId),
    next = entries[index + 1],
    previous = entries[index - 1];
  const destination = (item: typeof next) =>
    coursePath(data.course.id, {
      ...(item?.kind === "lesson" ? { lessonId: item.id } : item ? { testId: item.id } : {}),
      version: data.version,
      preview: data.preview,
      returnTo
    });
  return (
    <DataState
      variant="page"
      errorHeadingLevel={1}
      loading={state.loading}
      hasData={state.data !== undefined}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {state.data && (
        <>
          {state.data.assessment.kind === "quiz" ? (
            <CourseQuiz
              courseId={data.course.id}
              version={data.version}
              assessment={state.data.assessment}
              preview={data.preview}
            />
          ) : (
            <CourseTest
              courseId={data.course.id}
              version={data.version}
              assessmentId={assessmentId}
              preview={data.preview}
              onProgress={onProgress}
            />
          )}
          <nav className="course-lesson-footer" aria-label="Assessment Navigation">
            <Link className="button subtle" to={destination(previous)}>
              <ArrowLeft size={15} />
              {previous ? "Previous" : "Back to Course"}
            </Link>
            {next && (
              <Link className="button subtle" to={destination(next)}>
                Continue
                <ArrowRight size={15} />
              </Link>
            )}
          </nav>
        </>
      )}
    </DataState>
  );
}
type LessonNavigationProps = {
  overview: Overview;
  lessonId?: string;
  testId?: string;
  returnTo?: string | null;
  progress?: CourseProgress;
};
export function CourseLessonNavigation(props: LessonNavigationProps) {
  const { overview: data, lessonId, testId, returnTo } = props;
  return (
    <nav id="course-reader-outline" className="course-lesson-nav" aria-label="Course Lessons">
      <div className="course-outline-desktop">
        <h2>Course Outline</h2>
        <CourseStructure
          data={data}
          lessonId={lessonId}
          testId={testId}
          returnTo={returnTo}
          progress={props.progress}
        />
      </div>
      <CourseOutline {...props} compact />
    </nav>
  );
}
function CourseOutline({
  overview: data,
  lessonId,
  testId,
  returnTo,
  compact,
  progress
}: LessonNavigationProps & { compact: boolean }) {
  // Each responsive disclosure has the same server/client initial state. CSS
  // selects the visible version without a viewport-dependent first render.
  const [expanded, setExpanded] = useState(!compact);
  return (
    <details
      className={compact ? "course-outline-mobile" : "course-outline-desktop"}
      open={expanded}
      onToggle={event => setExpanded(event.currentTarget.open)}
    >
      <summary>
        Course Outline
        <CaretDown size={16} aria-hidden="true" />
      </summary>
      <CourseStructure
        data={data}
        lessonId={lessonId}
        testId={testId}
        returnTo={returnTo}
        progress={progress}
      />
    </details>
  );
}
function Lesson({
  overview: data,
  lessonId,
  returnTo,
  refresh
}: {
  overview: Overview;
  lessonId: string;
  returnTo?: string | null;
  refresh: () => void;
}) {
  const navigate = useNavigate();
  const courseId = data.course.id,
    preview = data.preview,
    index = data.lessons.findIndex(lesson => lesson.id === lessonId),
    canRead = index >= 0 && (index === 0 || data.entitled);
  const content = useExpansion(
    `course-lesson:${courseId}:${data.version}:${lessonId}:${preview}:${canRead}`,
    () =>
      canRead
        ? courseServices.lesson(courseId, lessonId, data.version, preview)
        : Promise.resolve(undefined)
  );
  const progress = useExpansion(
    `course-lesson-progress:${courseId}:${data.version}:${data.enrolled}:${preview}`,
    () =>
      data.enrolled && !preview
        ? courseServices.progress(courseId, data.version)
        : Promise.resolve(undefined)
  );
  const busy = useRef(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    [profileSelection, setProfileSelection] = useState<boolean>();
  const writeGeneration = useRef(0),
    visit = useRef<{ generation: number; promise: Promise<CourseProgress> } | undefined>(undefined);
  const updateProgress = progress.update;
  useEffect(() => {
    if (preview || !data.enrolled || !content.data) return;
    visit.current ||= {
      generation: ++writeGeneration.current,
      promise: courseServices.saveProgress(courseId, data.version, { lessonId })
    };
    const request = visit.current;
    let current = true;
    void request.promise
      .then(value => {
        if (current && request.generation === writeGeneration.current) updateProgress(value);
      })
      .catch(e => {
        if (current && request.generation === writeGeneration.current)
          setError(e instanceof Error ? e : new Error("Your place could not be saved. Retry."));
      });
    return () => {
      current = false;
    };
  }, [courseId, data.version, data.enrolled, preview, lessonId, content.data, updateProgress]);
  const saveProgress = async (
    input: { complete?: boolean; showOnProfile?: boolean },
    destination?: string
  ) => {
    if (preview || !data.enrolled || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    writeGeneration.current++;
    if (input.showOnProfile !== undefined) setProfileSelection(input.showOnProfile);
    try {
      progress.update(
        await courseServices.saveProgress(courseId, data.version, { lessonId, ...input })
      );
      if (destination) navigate(destination);
    } catch (e) {
      setError(e instanceof Error ? e : new Error("Your progress could not be saved. Retry."));
    } finally {
      busy.current = false;
      setPending(false);
      setProfileSelection(undefined);
    }
  };
  if (index < 0)
    return (
      <>
        <h1>Lesson Unavailable</h1>
        <p>This lesson is not part of this course version.</p>
        <Link to={coursePath(courseId, { version: data.version, preview, returnTo })}>
          Back to Course
        </Link>
      </>
    );
  if (!canRead)
    return (
      <>
        <h1>{data.lessons[index]?.title || "Course Lesson"}</h1>
        <p>Enroll to open this lesson.</p>
        <CourseEnrollment overview={data} refresh={refresh} />
      </>
    );
  const lesson = content.data?.lesson,
    unit = lessonKind(data.lessons[index] || {}),
    sequence = learnerOutline(data).filter(item => item.kind !== "section"),
    position = sequence.findIndex(item => item.id === lessonId),
    next = sequence[position + 1],
    previous = sequence[position - 1];
  const destination = (item: typeof next) =>
    coursePath(courseId, {
      ...(item?.kind === "lesson" ? { lessonId: item.id } : item ? { testId: item.id } : {}),
      version: data.version,
      preview,
      returnTo
    });
  return (
    <DataState
      variant="page"
      errorHeadingLevel={1}
      loading={content.loading}
      hasData={content.data !== undefined}
      error={content.error}
      retry={() => void content.refresh()}
    >
      {lesson && (
        <LessonPopOut title={lesson.title || "Untitled Lesson"}>
          <p className="learning-lesson-kicker">
            {unit === "lesson" ? (
              `Lesson ${index + 1}`
            ) : (
              <>
                <LessonKindIcon kind={unit} size={15} />
                {LESSON_KIND_LABELS[unit]}
              </>
            )}
            {lesson.sectionId &&
              data.details.sections.find(section => section.id === lesson.sectionId) &&
              ` · ${data.details.sections.find(section => section.id === lesson.sectionId)!.title}`}
          </p>
          <h1>{lesson.title || "Untitled Lesson"}</h1>
          <CourseContent
            document={lesson.body}
            courseId={courseId}
            version={data.version}
            preview={preview}
            downloadsAvailable={content.data!.downloadsAvailable}
            downloadNames={content.data!.downloadNames}
            renderExercise={id => {
              const exercise = content.data!.exercises.find(item => item.id === id);
              return exercise ? (
                <CourseExerciseContent
                  exercise={exercise}
                  feedback={
                    data.enrolled && !preview ? (
                      <CourseExerciseFeedback
                        courseId={courseId}
                        exerciseId={id}
                        version={data.version}
                      />
                    ) : undefined
                  }
                />
              ) : (
                <p role="status">This exercise is unavailable.</p>
              );
            }}
            renderAssessment={id => {
              const quiz = content.data!.quizzes.find(item => item.id === id);
              if (quiz)
                return (
                  <CourseQuiz
                    courseId={courseId}
                    version={data.version}
                    assessment={quiz}
                    preview={preview}
                  />
                );
              const assessment = data.assessments.find(item => item.id === id);
              return assessment?.kind === "test" ? (
                <section className="course-inline-test">
                  <h2>{assessment.title || "Test"}</h2>
                  {data.entitled ? (
                    <CourseTest
                      courseId={courseId}
                      version={data.version}
                      assessmentId={id}
                      preview={preview}
                      embedded
                      onProgress={() => void progress.refresh({ background: true })}
                    />
                  ) : (
                    <p>Enroll to take this test.</p>
                  )}
                </section>
              ) : (
                <p role="status">This assessment is unavailable.</p>
              );
            }}
          />
          {data.enrolled && !preview && (
            <>
              <ErrorBox error={progress.error || error} />
              {progress.error && (
                <button className="text-link" onClick={() => void progress.refresh()}>
                  Retry Progress
                </button>
              )}
              {progress.data?.lessonIds.includes(lessonId) && (
                <button
                  type="button"
                  className="text-link learning-mark-incomplete"
                  disabled={pending}
                  onClick={() => void saveProgress({ complete: false })}
                >
                  Mark Incomplete
                </button>
              )}
              {progress.data?.completedAt && (
                <CourseCompletion
                  progress={{
                    ...progress.data,
                    showOnProfile: profileSelection ?? progress.data.showOnProfile
                  }}
                  pending={pending}
                  update={value => void saveProgress({ showOnProfile: value })}
                />
              )}
            </>
          )}
          {!data.enrolled && !preview && <CourseEnrollment overview={data} refresh={refresh} />}
          {!next && !preview && <CompanionProducts courseId={courseId} />}
          <nav className="course-lesson-footer" aria-label="Lesson Navigation">
            <Link className="button subtle" to={destination(previous)}>
              <ArrowLeft size={15} />
              {previous ? "Previous" : "Back to Course"}
            </Link>
            {data.enrolled && !preview && progress.data?.lessonIds.includes(lessonId) ? (
              next ? (
                <Link className="button" to={destination(next)}>
                  {next.kind === "lesson" ? "Next Lesson" : "Continue"}
                  <ArrowRight size={15} />
                </Link>
              ) : (
                <Link
                  className="button"
                  to={coursePath(courseId, { version: data.version, preview, returnTo })}
                >
                  {progress.data.completedAt ? "Course Complete" : "Back to Course"}
                </Link>
              )
            ) : data.enrolled && !preview ? (
              <button
                type="button"
                className="button"
                disabled={pending || progress.loading || !progress.data || !!progress.error}
                onClick={() =>
                  void saveProgress({ complete: true }, next ? destination(next) : undefined)
                }
              >
                {next ? "Mark Complete & Continue" : "Mark Lesson Complete"}
                <ArrowRight size={15} />
              </button>
            ) : (
              next && (
                <Link className="button subtle" to={destination(next)}>
                  Continue
                  <ArrowRight size={15} />
                </Link>
              )
            )}
          </nav>
        </LessonPopOut>
      )}
    </DataState>
  );
}
function CourseCompletion({
  progress,
  pending,
  update
}: {
  progress: CourseProgress;
  pending: boolean;
  update: (value: boolean) => void;
}) {
  return (
    <section className="course-completion-state">
      <h2>Course Completed</h2>
      <p>
        Version {progress.version} ·{" "}
        <time dateTime={progress.completedAt}>
          {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
            new Date(progress.completedAt!)
          )}
        </time>
      </p>
      <label>
        <input
          type="checkbox"
          checked={progress.showOnProfile}
          disabled={pending}
          onChange={event => update(event.target.checked)}
        />
        Show this completed course on my profile
      </label>
    </section>
  );
}
