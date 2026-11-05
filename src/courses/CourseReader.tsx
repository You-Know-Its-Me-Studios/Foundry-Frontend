import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CaretDown } from "@phosphor-icons/react";
import { PageFrame } from "../components/PageFrame";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";
import type { CourseOverview as Overview, CourseProgress } from "../domain/courses";
import { courseServices } from "../services/courses";
import { CourseEnrollment, CoursePreviewBar } from "./CourseOverview";
import { CourseDownloads, CourseVideo, useCourseFileSource } from "./CourseMedia";
import { LearningInstruction as CourseInstruction } from "./LearningInstruction";
import { CourseStructure } from "./CourseStructure";
import { CourseQuiz } from "./CourseQuiz";
import { CourseExerciseFeedback, CourseLessonProblem, CourseLinkedRecords } from "./CourseFeedback";
import CourseTest from "./CourseTest";
import { coursePath, courseVersion } from "./coursePaths";
import "./courses.css";
import "./courseLearner.css";
import "./foundry-learning.css";

export function CourseReader({ preview = false, test = false }: { preview?: boolean; test?: boolean }) {
  const { courseId = "", lessonId, testId } = useParams(), [params] = useSearchParams();
  return <Reader key={`${courseId}:${lessonId}:${testId}:${params.get("version")}:${preview}`} courseId={courseId} lessonId={lessonId} testId={test ? testId : undefined} preview={preview} />;
}
function Reader({ courseId, lessonId, testId, preview }: { courseId: string; lessonId?: string; testId?: string; preview: boolean }) {
  const [params] = useSearchParams(), requestedVersion = courseVersion(params), fromStage = params.get("fromStage");
  const overview = useExpansion(`course-read-overview:${courseId}:${requestedVersion}:${preview}`, () => courseServices.overview(courseId, requestedVersion, preview));
  const data = overview.data;
  const progress = useExpansion(`course-lesson-progress:${courseId}:${data?.version}:${data?.enrolled}:${preview}`, () => data?.enrolled && !preview ? courseServices.progress(courseId, data.version) : Promise.resolve(undefined), { enabled: !!data?.enrolled && !preview });
  const currentTest = data?.assessments.find(test => test.id === testId);
  return <PageFrame className={`course-page learning-reader-page${testId ? " learning-assessment-page" : ""}`}>
    {preview && <CoursePreviewBar courseId={courseId} fromStage={fromStage} />}
    {!preview && <CourseLinkedRecords courseId={courseId} />}
    <DataState loading={overview.loading} hasData={overview.data !== undefined} error={overview.error} retry={() => void overview.refresh()}>{data && <>
      <header className="learning-reader-heading"><div><Link to={coursePath(courseId, { version: data.version, preview, fromStage })} className="learning-reader-back"><ArrowLeft size={18} aria-hidden="true" /><span>{testId ? "Back to Course" : data.details.title || "Course"}</span></Link></div>{!testId && <div className="learning-reader-progress">{progress.data ? <><span>{progress.data.lessonIds.length} of {data.lessons.length} lessons complete</span><progress value={progress.data.lessonIds.length} max={data.lessons.length || 1} aria-label="Lessons complete" /></> : data.enrolled ? <span role="status">{progress.error ? "Progress unavailable" : "Loading progress…"}</span> : <span>Free lesson preview</span>}</div>}{!testId && lessonId && data.enrolled && !preview && <CourseLessonProblem courseId={courseId} lessonId={lessonId} version={data.version} compact />}</header>
      {testId && <header className="learning-assessment-heading"><div><h1>{currentTest?.title || "Course Test"}</h1><p>{data.details.title}</p></div><span>Course v{data.version}</span></header>}
      <div className={testId ? "learning-assessment-content" : "course-reader-layout"}>{!testId && <CourseLessonNavigation overview={data} lessonId={lessonId} testId={testId} fromStage={fromStage} progress={progress.data} />}<article className="course-reader-content">
        {testId ? data.entitled ? <CourseTest courseId={courseId} version={data.version} assessmentId={testId} preview={preview} onProgress={() => void overview.refresh({ background: true })} /> : <><h1>Enroll to Take This Test</h1><CourseEnrollment overview={data} refresh={() => void overview.refresh()} /></> : lessonId && <Lesson key={`${lessonId}:${data.version}:${data.enrolled}`} overview={data} lessonId={lessonId} fromStage={fromStage} refresh={() => void overview.refresh()} />}
      </article></div>
    </>}</DataState>
  </PageFrame>;
}
type LessonNavigationProps = { overview: Overview; lessonId?: string; testId?: string; fromStage?: string | null; progress?: CourseProgress };
export function CourseLessonNavigation(props: LessonNavigationProps) {
  const { overview: data, lessonId, testId, fromStage } = props;
  return <nav className="course-lesson-nav" aria-label="Course Lessons">

    <div className="course-outline-desktop"><h2>Course Outline</h2><CourseStructure data={data} lessonId={lessonId} testId={testId} fromStage={fromStage} progress={props.progress} /></div>
    <CourseOutline {...props} compact />
  </nav>;
}
function CourseOutline({ overview: data, lessonId, testId, fromStage, compact, progress }: LessonNavigationProps & { compact: boolean }) {
  // Each responsive disclosure has the same server/client initial state. CSS
  // selects the visible version without a viewport-dependent first render.
  const [expanded, setExpanded] = useState(!compact);
  return <details className={compact ? "course-outline-mobile" : "course-outline-desktop"} open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>Course Outline<CaretDown size={16} aria-hidden="true" /></summary>
    <CourseStructure data={data} lessonId={lessonId} testId={testId} fromStage={fromStage} progress={progress} />
  </details>;
}
function Lesson({ overview: data, lessonId, fromStage, refresh }: { overview: Overview; lessonId: string; fromStage?: string | null; refresh: () => void }) {
  const fileSource = useCourseFileSource();
  const navigate = useNavigate();
  const courseId = data.course.id, preview = data.preview, index = data.lessons.findIndex(lesson => lesson.id === lessonId), canRead = index === 0 || data.entitled;
  const content = useExpansion(`course-lesson:${courseId}:${data.version}:${lessonId}:${preview}:${canRead}`, () => canRead ? courseServices.lesson(courseId, lessonId, data.version, preview) : Promise.resolve(undefined));
  const progress = useExpansion(`course-lesson-progress:${courseId}:${data.version}:${data.enrolled}:${preview}`, () => data.enrolled && !preview ? courseServices.progress(courseId, data.version) : Promise.resolve(undefined));
  const busy = useRef(false), [pending, setPending] = useState(false), [error, setError] = useState<Error>(), [profileSelection, setProfileSelection] = useState<boolean>();
  const writeGeneration = useRef(0), visit = useRef<{ generation: number; promise: Promise<CourseProgress> } | undefined>(undefined);
  useEffect(() => {
    if (preview || !data.enrolled || !content.data) return;
    visit.current ||= { generation: ++writeGeneration.current, promise: courseServices.saveProgress(courseId, data.version, { lessonId }) };
    const request = visit.current; let current = true;
    void request.promise.then(value => { if (current && request.generation === writeGeneration.current) progress.update(value); }).catch(e => { if (current && request.generation === writeGeneration.current) setError(e instanceof Error ? e : new Error("Your place could not be saved. Retry.")); });
    return () => { current = false; };
  }, [courseId, data.version, data.enrolled, preview, lessonId, content.data, progress.update]);
  const saveProgress = async (input: { complete?: boolean; showOnProfile?: boolean }, destination?: string) => {
    if (preview || !data.enrolled || busy.current) return;
    busy.current = true; setPending(true); setError(undefined);
    writeGeneration.current++;
    if (input.showOnProfile !== undefined) setProfileSelection(input.showOnProfile);
    try { progress.update(await courseServices.saveProgress(courseId, data.version, { lessonId, ...input })); if (destination) navigate(destination); }
    catch (e) { setError(e instanceof Error ? e : new Error("Your progress could not be saved. Retry.")); }
    finally { busy.current = false; setPending(false); setProfileSelection(undefined); }
  };
  if (!canRead) return <><h1>{data.lessons[index]?.title || "Course Lesson"}</h1><p>Enroll to open this lesson.</p><CourseEnrollment overview={data} refresh={refresh} /></>;
  const lesson = content.data?.lesson, next = data.lessons[index + 1], previous = data.lessons[index - 1];
  const sectionEnd = lesson?.sectionId && next?.sectionId !== lesson.sectionId;
  const tests = data.assessments.filter(item => item.kind === "test" && (item.afterLessonId ? item.afterLessonId === lessonId : item.sectionId ? sectionEnd && item.sectionId === lesson?.sectionId : !next));
  return <DataState loading={content.loading} hasData={content.data !== undefined} error={content.error} retry={() => void content.refresh()}>{lesson && <>
    <p className="learning-lesson-kicker">Lesson {index + 1}{lesson.sectionId && data.details.sections.find(section => section.id === lesson.sectionId) && ` · ${data.details.sections.find(section => section.id === lesson.sectionId)!.title}`}</p><h1>{lesson.title || "Untitled Lesson"}</h1>{lesson.instruction.trim() !== lesson.objective.trim() && <p className="course-lesson-objective">{lesson.objective}</p>}
    {lesson.videoId && <CourseVideo courseId={courseId} fileId={lesson.videoId} version={data.version} preview={preview} label={lesson.title || "Lesson Video"} />}
    {lesson.transcript && <details className="course-transcript"><summary>Transcript</summary><CourseInstruction text={lesson.transcript} /></details>}
    {lesson.instruction && <CourseInstruction text={lesson.instruction} />}
    {!!lesson.illustrationIds.length && <div className="course-lesson-illustrations">{lesson.illustrationIds.map(fileId => <ResponsiveMedia key={fileId} src={fileSource(courseId, fileId, data.version, preview)} alt={lesson.illustrationAlt?.[fileId] || "Lesson illustration"} loading="lazy" />)}</div>}
    {lesson.exampleApplicable && lesson.workedExample && <section><h2>Worked Example</h2><CourseInstruction text={lesson.workedExample} /></section>}
    {content.data!.exercises.map(exercise => <section className="course-practical-activity" key={exercise.id} id={`exercise-${exercise.id}`}><h2>{exercise.title}</h2><CourseInstruction text={exercise.instructions} />{(exercise.checkingCriteria || exercise.solution) && <details className="learning-check-result"><summary>Check Your Result</summary>{exercise.checkingCriteria && <CourseInstruction text={exercise.checkingCriteria} />}{exercise.solution && <><h3>Explained Solution</h3><CourseInstruction text={exercise.solution} /></>}</details>}{data.enrolled && !preview && <CourseExerciseFeedback courseId={courseId} exerciseId={exercise.id} version={data.version} />}</section>)}
    <CourseDownloads courseId={courseId} ids={[...new Set([...lesson.starterIds, ...lesson.referenceIds])]} version={data.version} preview={preview} title="Lesson Files" />
    {lesson.takeaway && <section><h2>Takeaway</h2><CourseInstruction text={lesson.takeaway} /></section>}
    {content.data!.quizzes.map(quiz => <CourseQuiz key={quiz.id} courseId={courseId} version={data.version} assessment={quiz} preview={preview} />)}
    {!!tests.length && <section><h2>Tests</h2><ul>{tests.map(item => <li key={item.id}><Link to={coursePath(courseId, { testId: item.id, version: data.version, preview, fromStage })}>{item.title}</Link>{progress.data?.passedTestIds.includes(item.id) && <span className="small"> · Passed</span>}</li>)}</ul></section>}
    {data.enrolled && !preview && <><ErrorBox error={progress.error || error} />{progress.error && <button className="text-link" onClick={() => void progress.refresh()}>Retry Progress</button>}{progress.data?.lessonIds.includes(lessonId) && <button type="button" className="text-link learning-mark-incomplete" disabled={pending} onClick={() => void saveProgress({ complete: false })}>Mark Incomplete</button>}{progress.data?.completedAt && <CourseCompletion progress={{ ...progress.data, showOnProfile: profileSelection ?? progress.data.showOnProfile }} pending={pending} update={value => void saveProgress({ showOnProfile: value })} />}</>}
    {!data.enrolled && !preview && <CourseEnrollment overview={data} refresh={refresh} />}
    <nav className="course-lesson-footer" aria-label="Lesson Navigation">{previous ? <Link className="button subtle" to={coursePath(courseId, { lessonId: previous.id, version: data.version, preview, fromStage })}><ArrowLeft size={15} />Previous Lesson</Link> : <Link className="button subtle" to={coursePath(courseId, { version: data.version, preview, fromStage })}><ArrowLeft size={15} />Back to Course</Link>}{data.enrolled && !preview ? <button type="button" className="button" disabled={pending || progress.loading || !progress.data || !!progress.error} onClick={() => void saveProgress({ complete: true }, next ? coursePath(courseId, { lessonId: next.id, version: data.version }) : tests[0] ? coursePath(courseId, { testId: tests[0].id, version: data.version }) : undefined)}>{pending ? "Saving…" : next || tests.length ? "Mark Complete & Continue" : "Mark Lesson Complete"}<ArrowRight size={15} /></button> : next && <Link className="button subtle" to={coursePath(courseId, { lessonId: next.id, version: data.version, preview, fromStage })}>Next Lesson<ArrowRight size={15} /></Link>}</nav>
  </>}</DataState>;
}
function CourseCompletion({ progress, pending, update }: { progress: CourseProgress; pending: boolean; update: (value: boolean) => void }) {
  return <section className="course-completion-state"><h2>Course Completed</h2><p>Version {progress.version} · <time dateTime={progress.completedAt}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(progress.completedAt!))}</time></p><label><input type="checkbox" checked={progress.showOnProfile} disabled={pending} onChange={event => update(event.target.checked)} />Show Course Completed on My Profile</label></section>;
}
