import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { DataState, dollars } from "../components/ExpansionUI";
import { Badge, PageHead } from "../components/ui";
import { courseOperations } from "./courseOperations";
import { CourseProblemRecord, CourseSubmission } from "./CourseFeedback";
import { CourseReviews } from "./CourseReviews";
import { CoursePagination } from "./CourseCatalog";
import { courseVersion } from "./coursePaths";
export function CourseDashboard() {
  const { courseId = "" } = useParams(), [params] = useSearchParams(), version = courseVersion(params);
  const state = useExpansion(`course-dashboard:${courseId}:${version}`, () => courseOperations.dashboard(courseId, version));
  const data = state.data;
  return <div className="course-page course-operational"><PageHead variant="operational" title="Course Dashboard" actions={<Link className="button subtle" to={`/workspace/courses/${encodeURIComponent(courseId)}`}>Manage Course</Link>} /><DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()}>{data && <>
    <h2>{data.course.title || "Untitled Course"}</h2>{data.course.demo && <Badge>Demo</Badge>}{data.course.enrollmentLock && <section className="course-moderation-corrections"><h2>Required Corrections</h2><p>{data.course.enrollmentLock.reason}</p><ul>{data.course.enrollmentLock.checklist.map((item, index) => <li key={index}>{item}</li>)}</ul><p className="small">New enrollments are paused until Foundry verifies the corrections.</p></section>}{data.course.takedown && <section className="course-moderation-corrections"><h2>Course Unavailable</h2><p>{data.course.takedown.reason}</p></section>}
    <dl className="course-dashboard-stats"><div><dt>Enrollments</dt><dd>{data.enrollments}</dd></div><div><dt>Completions</dt><dd>{data.completions}</dd></div><div><dt>Rating</dt><dd>{data.ratings.count ? `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(data.ratings.average || 0)} / 5` : "No Ratings"}</dd></div><div><dt>Purchases</dt><dd>{data.sales.purchases}</dd></div><div><dt>Gross Sales</dt><dd>{dollars(data.sales.gross)}</dd></div><div><dt>Refunded</dt><dd>{dollars(data.sales.refunded)}</dd></div></dl>
    <CourseProblems courseId={courseId} />
    <CourseSubmissions courseId={courseId} />
    {!!data.tests.length && <section className="course-dashboard-section"><h2>Test Performance</h2><p className="small muted">Version {data.version}</p>{data.tests.map(test => <section key={test.id}><h3>{test.title}</h3><div className="course-table-scroll"><table><thead><tr><th scope="col">Question</th><th scope="col">Submitted</th><th scope="col">Correct</th></tr></thead><tbody>{test.questions.map(question => <tr key={question.id}><th scope="row">{question.prompt}</th><td>{question.submitted}</td><td>{question.correct}</td></tr>)}</tbody></table></div></section>)}</section>}
    {data.course.publishedVersion > 0 && !data.course.takedown && <CourseReviews courseId={courseId} ownerId={data.course.ownerId} />}
  </>}</DataState></div>;
}
function CourseProblems({ courseId }: { courseId: string }) {
  const [params] = useSearchParams(), selected = params.get("problem"), [page, setPage] = useState(1);
  const state = useExpansion(`course-problems:${courseId}:${page}:${selected}`, async () => selected ? { items: [await courseOperations.problem(courseId, selected)], next: undefined } : courseOperations.problems(courseId, page));
  return <section className="course-dashboard-section"><h2>Lesson Problem Reports</h2>{selected && <Link className="text-link" to={`/workspace/courses/${encodeURIComponent(courseId)}/dashboard`}>All Lesson Reports</Link>}<DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()}>{state.data && <>{state.data.items.length ? state.data.items.map(problem => <CourseProblemRecord problem={problem} key={problem.id} owner refresh={() => void state.refresh()} />) : <p>No lesson reports yet.</p>}<CoursePagination page={page} next={state.data.next} pending={state.loading} onPage={setPage} /></>}</DataState></section>;
}
function CourseSubmissions({ courseId }: { courseId: string }) {
  const [params] = useSearchParams(), selected = params.get("submission"), [page, setPage] = useState(1);
  const state = useExpansion(`course-owner-submissions:${courseId}:${page}:${selected}`, async () => selected ? { items: [await courseOperations.submission(courseId, selected)], next: undefined } : courseOperations.courseSubmissions(courseId, page));
  return <section className="course-dashboard-section"><h2>Exercise Submissions</h2>{selected && <Link className="text-link" to={`/workspace/courses/${encodeURIComponent(courseId)}/dashboard`}>All Submissions</Link>}<DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()}>{state.data && <>{state.data.items.length ? state.data.items.map(submission => <div key={submission.id}><h3>{submission.exerciseTitle}</h3><CourseSubmission submission={submission} owner refresh={() => void state.refresh()} /></div>) : <p>No exercise submissions yet.</p>}<CoursePagination page={page} next={state.data.next} pending={state.loading} onPage={setPage} /></>}</DataState></section>;
}
