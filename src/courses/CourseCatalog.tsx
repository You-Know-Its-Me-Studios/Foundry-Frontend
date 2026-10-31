import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, dollars } from "../components/ExpansionUI";
import { Empty, ErrorBox, PageHead } from "../components/ui";
import { courseServices } from "../services/courses";
import { CourseThumbnail } from "./CourseMedia";
import { LearningNavigation } from "./LearningNavigation";
import { coursePath } from "./coursePaths";
import { Learning } from "../pages/Learning";
import "./courses.css";
import "./courseLearner.css";

/** Retain historical resource-filter links while the primary destination becomes Courses. */
export function LearningHome() {
  const [params] = useSearchParams();
  return ["kind", "disciplines", "categories", "access", "difficulty", "tools", "q", "sort"].some(key => params.has(key)) ? <Learning /> : <CourseCatalog />;
}

export function CourseCatalog({ mine = false }: { mine?: boolean }) {
  const person = usePerson(), navigate = useNavigate(), [params, setParams] = useSearchParams(), page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`courses:${mine}:${page}`, () => courseServices.list(page, mine));
  const [pending, setPending] = useState(false), [error, setError] = useState<Error>(), creating = useRef(false), requestId = useRef(crypto.randomUUID());
  const create = async () => {
    if (creating.current) return;
    if (!person) { navigate("/sign-in?next=%2Fworkspace%2Fcourses"); return; }
    creating.current = true; setPending(true); setError(undefined);
    try { const draft = await courseServices.create(requestId.current); navigate(`/workspace/courses/${encodeURIComponent(draft.courseId)}/edit`); }
    catch (e) { setError(e instanceof Error ? e : new Error("The course could not be created. Retry.")); }
    finally { creating.current = false; setPending(false); }
  };
  return <div className={mine ? "course-page" : "container section course-page"}>
    <PageHead title={mine ? "My Courses" : "Courses"} body={mine ? undefined : "Self-paced instruction with practical work."} actions={<><Link className="button subtle" to={mine ? "/learning" : "/workspace/learning/courses"}>{mine ? "Explore Courses" : "My Learning"}</Link>{!mine && <Link className="button subtle" to="/workspace/courses">Manage Courses</Link>}{mine && <button className="button" disabled={pending} onClick={() => void create()}>{pending ? "Creating…" : "Create Course"}</button>}</>} />
    {!mine && <LearningNavigation active="courses" />}<ErrorBox error={error} />
    <DataState loading={state.loading} error={state.error} retry={() => void state.refresh()}>{state.data && (state.data.items.length ? <div className="course-catalog-grid">{state.data.items.map(course => <article className="course-catalog-item" key={course.id}>
      <Link to={mine ? `/workspace/courses/${encodeURIComponent(course.id)}` : coursePath(course.id)} tabIndex={-1} aria-hidden="true"><CourseThumbnail courseId={course.id} fileId={course.thumbnailId} difficulty={course.difficulty} preview={mine && !course.publishedVersion} /></Link>
      <div><h2><Link to={mine ? `/workspace/courses/${encodeURIComponent(course.id)}` : coursePath(course.id)}>{course.title || "Untitled Course"}</Link></h2><p>{course.summary}</p><div className="course-card-meta">{mine && <span>{course.state === "draft" ? "Draft" : course.state === "published" ? "Published" : "Unpublished"}</span>}<strong>{course.pricingMode === "paid" && course.price ? <>{dollars(course.purchaseAmount ?? course.price.amount)}{course.purchaseAmount !== undefined && course.purchaseAmount < course.price.amount && <> <s className="muted small">{dollars(course.price.amount)}</s></>}</> : course.publishedVersion ? "Free" : "Unpublished"}</strong></div></div>
    </article>)}</div> : <Empty title={mine ? "No Courses Yet" : "No Courses Published Yet"} body={mine ? "Create a private draft to start teaching." : "Published courses will appear here."} />)}</DataState>
    <CoursePagination page={page} next={state.data?.next} pending={state.loading} onPage={value => setParams({ page: String(value) })} />
    {!mine && <div className="course-secondary-actions"><Link className="text-link" to="/learning/resources">Browse Existing Resources</Link></div>}
  </div>;
}
export function CoursePagination({ page, next, pending, onPage }: { page: number; next?: number; pending: boolean; onPage: (page: number) => void }) {
  if (page === 1 && !next) return null;
  return <nav className="pagination" aria-label="Course Pages"><button className="button subtle" disabled={page <= 1 || pending} onClick={() => onPage(page - 1)}>Previous</button><span>Page {page}</span><button className="button subtle" disabled={!next || pending} onClick={() => next && onPage(next)}>Next</button></nav>;
}
export function CourseLibrary() {
  const [params, setParams] = useSearchParams(), page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-library:${page}`, () => courseServices.library(page));
  return <div className="course-page"><PageHead title="My Learning" actions={<><Link className="button subtle" to="/learning">Explore Courses</Link><Link className="text-link" to="/workspace/learning">Other Learning Activity</Link></>} /><DataState loading={state.loading} error={state.error} retry={() => void state.refresh()}>{state.data && (state.data.items.length ? ([ ["not-started", "Not Started"], ["in-progress", "In Progress"], ["completed", "Completed"] ] as const).map(([status, heading]) => {
    const rows = state.data!.items.filter(row => row.status === status);
    return rows.length ? <section className="course-library-group" key={status}><h2>{heading}</h2><div className="course-catalog-grid">{rows.map(row => <article className="course-catalog-item" key={row.course.id}><CourseThumbnail courseId={row.course.id} fileId={row.course.thumbnailId} difficulty={row.course.difficulty} version={row.version} /><div><h3><Link to={coursePath(row.course.id)}>{row.course.title}</Link></h3>{row.historicalCompletion && <p className="small">Completed Version {row.historicalCompletion.version}</p>}{row.updatedAvailable && <p className="small">Updated Material Available</p>}<Link className="button subtle" to={coursePath(row.course.id, { lessonId: row.continueLessonId, version: row.version })}>{status === "not-started" ? "Start Learning" : "Continue"}</Link></div></article>)}</div></section> : null;
  }) : <Empty title="No Enrolled Courses" body="Your courses will appear here after enrollment." action={<Link className="button" to="/learning">Explore Courses</Link>} />)}</DataState><CoursePagination page={page} next={state.data?.next} pending={state.loading} onPage={value => setParams({ page: String(value) })} /></div>;
}
