import { PricingCard } from "@/components/ui/bento-pricing";
import { buttonVariants } from "@/components/ui/button";
import { useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, dollars, PurchaseButton } from "../components/ExpansionUI";
import { Badge, ErrorBox, Field } from "../components/ui";
import type { CourseOverview as Overview } from "../domain/courses";
import { courseServices } from "../services/courses";
import { CourseDownloads, CourseThumbnail, CourseVideo, CourseResultMedia } from "./CourseMedia";
import { CourseInstruction } from "./CourseInstruction";
import { CourseReviews, CourseReportForm } from "./CourseReviews";
import { coursePath, courseVersion } from "./coursePaths";
import "./courses.css";
import "./courseLearner.css";

export function CourseOverview({ preview = false }: { preview?: boolean }) {
  const { courseId = "" } = useParams();
  return <CourseOverviewContent key={`${courseId}:${preview}`} courseId={courseId} preview={preview} />;
}
function CourseOverviewContent({ courseId, preview }: { courseId: string; preview: boolean }) {
  const person = usePerson(), [params] = useSearchParams(), version = courseVersion(params), fromStage = params.get("fromStage");
  const state = useExpansion(`course-overview:${courseId}:${version}:${preview}`, () => courseServices.overview(courseId, version, preview));
  const data = state.data;
  return <div className="container section course-page detail-page">
    {preview ? <CoursePreviewBar courseId={courseId} fromStage={fromStage} /> : <Link className="text-link" to="/learning">Back to Courses</Link>}
    <DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()}>{data && <>
      <header className="course-page-heading"><div><h1>{data.details.title || "Untitled Course"}</h1>{data.course.demo && <Badge>Demo</Badge>}<p>{data.details.summary}</p>{data.creator && <p className="small">By <Link to={`/people/${encodeURIComponent(data.creator.id)}`}>{data.creator.name}</Link></p>}</div>{!preview && person?.id === data.course.ownerId && <Link className="button subtle" to={`/workspace/courses/${encodeURIComponent(courseId)}`}>Manage Course</Link>}</header>
      {!preview && <CourseVersions courseId={courseId} selected={data.version} entitled={data.entitled} latest={data.course.publishedVersion} />}
      <div className="course-overview-grid"><div className="course-overview-main">
        <section><h2>About This Course</h2><CourseInstruction text={data.details.description} /></section>
        <section><h2>Learning Outcomes</h2>{data.details.outcomes.length ? <ul>{data.details.outcomes.map((outcome, index) => <li key={index}>{outcome}</li>)}</ul> : <p className="muted">No outcomes added yet.</p>}</section>
        <section><h2>Lesson Outline</h2>{data.lessons.length ? <ol className="course-outline">{data.lessons.map((lesson, index) => <li key={lesson.id}>
          <Link to={coursePath(courseId, { lessonId: lesson.id, version: data.version, preview, fromStage })}><span>{index + 1}. {lesson.title || "Untitled Lesson"}</span>{index === 0 && !preview && <small>Free Lesson</small>}</Link><p>{lesson.objective}</p>
        </li>)}</ol> : <p className="muted">No lessons added yet.</p>}
        {data.assessments.some(item => item.kind === "test") && <><h3>Tests</h3><ul>{data.assessments.filter(item => item.kind === "test").map(item => <li key={item.id}><Link to={coursePath(courseId, { testId: item.id, version: data.version, preview, fromStage })}>{item.title || "Untitled Test"}</Link></li>)}</ul></>}
        </section>
        <section><h2>Before You Start</h2><dl className="course-facts"><div><dt>Prerequisites</dt><dd>{data.details.prerequisites || "Not added yet."}</dd></div><div><dt>Software & Tools</dt><dd>{data.details.tools.length ? <ul>{data.details.tools.map((tool, index) => <li key={index}>{tool.name} {tool.version}</li>)}</ul> : "Not added yet."}</dd></div><div><dt>Additional Learner Costs</dt><dd>{data.details.additionalCosts || "Not added yet."}</dd></div></dl></section>
        {data.details.buildOriented && <section><h2>Finished Result</h2><CourseInstruction text={data.details.finishedResult} /><div className="course-result-media">{data.details.resultMediaIds.map(fileId => <CourseResultMedia key={fileId} courseId={courseId} fileId={fileId} version={data.version} preview={preview} />)}</div>{data.materials && <CourseDownloads courseId={courseId} ids={data.materials.finishedReferenceIds} version={data.version} preview={preview} title="Finished Reference Files" />}</section>}
        {data.materials?.validationInstruction && <section><h2>Validation & Recovery</h2><CourseInstruction text={data.materials.validationInstruction} /></section>}
        <section><h2>Code & Asset Reuse</h2><h3>{data.license.title}</h3><p className="preserve-lines">{data.license.text}</p>{data.details.attribution && <><h3>Attribution</h3><p className="preserve-lines">{data.details.attribution}</p></>}</section>
        {!!data.exercises.some(exercise => exercise.feedback) && <section><h2>Exercise Feedback</h2><ul>{data.exercises.filter(exercise => exercise.feedback).map(exercise => <li key={exercise.id}><strong>{exercise.title}</strong>: Response within {new Intl.NumberFormat().format(exercise.feedback!.responseHours)} {exercise.feedback!.responseHours === 1 ? "hour" : "hours"}.{exercise.feedback!.maxRounds !== undefined && <> Up to {exercise.feedback!.maxRounds} {exercise.feedback!.maxRounds === 1 ? "round" : "rounds"}.</>}</li>)}</ul></section>}
        {!!data.details.aiUses.length && <section><h2>AI Involvement</h2><p>{data.details.aiUses.map(use => ({ writing: "Writing", narration: "Narration", images: "Images", code: "Code" })[use]).join(" · ")}</p></section>}
      </div><aside className="course-overview-aside"><CourseThumbnail courseId={courseId} fileId={data.details.thumbnailId} difficulty={data.details.difficulty} version={data.version} preview={preview} />
        {data.details.introVideoId && <section><h2>Introduction</h2><CourseVideo courseId={courseId} fileId={data.details.introVideoId} version={data.version} preview={preview} label="Course Introduction" /></section>}
        <CourseEnrollment overview={data} refresh={() => void state.refresh()} fromStage={fromStage} />
        {!preview && <div className="small"><Link to="/terms">Purchase & Refund Terms</Link></div>}
      </aside></div>{!preview && <><CourseReviews courseId={courseId} ownerId={data.course.ownerId} /><div className="course-secondary-actions"><CourseReportForm courseId={courseId} /></div></>}
    </>}</DataState>
  </div>;
}
export function CoursePreviewBar({ courseId, fromStage }: { courseId: string; fromStage?: string | null }) {
  return <div className="course-learner-preview"><p><strong>Learner Preview</strong> <span className="muted">Unpublished Draft</span></p><Link className="button subtle" to={`/workspace/courses/${encodeURIComponent(courseId)}/edit?stage=${fromStage && /^[0-4]$/.test(fromStage) ? fromStage : "4"}`}>Back to Editor</Link></div>;
}
export function CourseEnrollment({ overview: data, refresh, fromStage }: { overview: Overview; refresh: () => void; fromStage?: string | null }) {
  const person = usePerson(), location = useLocation(), [pending, setPending] = useState(false), [error, setError] = useState<Error>(), busy = useRef(false);
  const progress = useExpansion(`course-enroll-progress:${data.course.id}:${data.version}:${data.enrolled}:${data.preview}`, () => data.enrolled && !data.preview ? courseServices.progress(data.course.id, data.version) : Promise.resolve(undefined));
  const first = data.lessons[0], resume = progress.data?.lastLessonId || first?.id;
  const enroll = async () => { if (busy.current) return; busy.current = true; setPending(true); setError(undefined); try { await courseServices.enroll(data.course.id); refresh(); } catch (e) { setError(e instanceof Error ? e : new Error("Enrollment failed. Retry.")); } finally { busy.current = false; setPending(false); } };
  if (data.preview) return first ? <Link className={buttonVariants()} to={coursePath(data.course.id, { lessonId: first.id, preview: true, fromStage })}>Preview First Lesson</Link> : null;
  const paid = data.course.pricingMode === "paid", price = data.course.purchaseAmount ?? data.course.price?.amount ?? 0;
  return <PricingCard valueKind={paid ? "amount" : "text"} className="course-enrollment" titleBadge={data.enrolled ? "Enrolled" : "Course Access"} priceLabel={<>{paid ? dollars(price) : "Free"}{paid && data.course.price && price < data.course.price.amount && <> <s className="muted small">{dollars(data.course.price.amount)}</s></>}</>} priceSuffix={paid ? "once" : undefined} features={paid ? ["One-time purchase", "Includes future published updates"] : []}>
    <div className="actions">{data.enrolled ? <Link className={buttonVariants()} to={coursePath(data.course.id, { lessonId: resume, version: data.version })}>{progress.data?.lastLessonId ? "Continue Learning" : "Start Learning"}</Link> : data.entitled && person?.id === data.course.ownerId ? <Link className={buttonVariants({ variant: "outline" })} to={coursePath(data.course.id, { lessonId: first?.id, version: data.version })}>View Lessons</Link> : data.course.enrollmentsPaused || data.course.state !== "published" ? <p>New enrollments are paused.</p> : paid ? <PurchaseButton kind="course" targetId={data.course.id} title="Buy Course" className={buttonVariants()} /> : person ? <button className={buttonVariants()} disabled={pending} onClick={() => void enroll()}>{pending ? "Enrolling…" : "Enroll Free"}</button> : <Link className={buttonVariants()} to={`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`}>Sign In to Enroll</Link>}
    {!data.enrolled && first && <Link className="text-link" to={coursePath(data.course.id, { lessonId: first.id, version: data.version })}>Read the Free Lesson</Link>}</div><ErrorBox error={error} />
  </PricingCard>;
}
type CourseVersionProps = { courseId: string; selected: number; entitled: boolean; latest?: number; lessonId?: string; testId?: string };
export function CourseVersions(props: CourseVersionProps) { return <CourseVersionHistory key={props.courseId} {...props} />; }
function CourseVersionHistory({ courseId, selected, entitled, latest, lessonId, testId }: CourseVersionProps) {
  const [historyOpen, setHistoryOpen] = useState(false), [choosing, setChoosing] = useState(false), [boundaries, setBoundaries] = useState<(number | undefined)[]>([undefined]);
  const before = boundaries[boundaries.length - 1];
  const state = useExpansion(`course-history:${courseId}:${before || "latest"}:${selected}`, () => courseServices.updates(courseId, before, selected), { enabled: historyOpen || choosing });
  const [params, setParams] = useSearchParams(), navigate = useNavigate();
  const choices = [...new Map([...(state.data?.selectedVersion ? [state.data.selectedVersion] : []), ...(state.data?.versions || [])].map(item => [item.version, item])).values()];
  const pages = <div className="pagination" aria-label="Course Update Pages"><button type="button" className="button subtle" disabled={state.loading || boundaries.length === 1} onClick={() => setBoundaries(previous => previous.slice(0, -1))}>Newer Updates</button><button type="button" className="button subtle" disabled={state.loading || !state.data?.next} onClick={() => { const next = state.data?.next; if (next) setBoundaries(previous => [...previous, next]); }}>Older Updates</button></div>;
  return <div className="course-version-history">{entitled && Math.max(latest || 0, selected) > 1 && <Field label="Course Version"><select value={selected} onFocus={() => setChoosing(true)} onBlur={() => setChoosing(false)} onPointerDown={() => setChoosing(true)} onChange={event => { const next = new URLSearchParams(params); next.set("version", event.target.value); if (lessonId || testId) navigate(coursePath(courseId, { version: Number(event.target.value) })); else setParams(next); }}>{!choices.some(item => item.version === selected) && <option value={selected}>Version {selected}</option>}{choices.map(item => <option value={item.version} key={item.version}>Version {item.version}</option>)}</select>{choosing && state.loading && <p role="status">Loading Versions...</p>}</Field>}
    <details onToggle={event => setHistoryOpen(event.currentTarget.open)}><summary>Update History</summary><ErrorBox error={state.error} />{state.error && <button type="button" className="text-link" onClick={() => void state.refresh()}>Retry</button>}{state.loading && <p role="status">Loading Updates...</p>}<ol className="course-update-list">{state.data?.versions.map(item => <li key={item.version}><strong>Version {item.version}</strong> <time dateTime={item.publishedAt}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.publishedAt))}</time><p>{item.updateMessage || "First Publication"}</p></li>)}</ol>{(state.data?.next || boundaries.length > 1) && pages}</details>
  </div>;
}
