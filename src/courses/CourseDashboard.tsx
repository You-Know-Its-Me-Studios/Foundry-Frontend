import { LearningInstruction } from "./LearningInstruction";
import { LearningEmpty } from "./LearningEmpty";
import { useParams, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { DataState, dollars } from "../components/ExpansionUI";
import { Badge, PageHead } from "../components/ui";
import { AssetActionRail, AssetEditorShell } from "../components/AssetActionRail";
import { RatingStars } from "../components/StarRating";
import { courseOperations, type CourseDashboardData } from "./courseOperations";
import { CourseProblemRecord, CourseSubmission } from "./CourseFeedback";
import { CourseReviews } from "./CourseReviews";
import { CoursePagination } from "./CourseCatalog";
import { CourseVersions } from "./CourseOverview";
import { coursePath, courseVersion } from "./coursePaths";
import { ArrowLeft, ArrowRight, PencilSimple } from "@/components/icons";
import "./foundry-learning.css";
import "./course-authoring.css";

export function CourseDashboard() {
  const { courseId = "" } = useParams(),
    [params, setParams] = useSearchParams(),
    requested = courseVersion(params);
  const selectedProblem = params.get("problem"),
    selectedSubmission = params.get("submission");
  const selected = useExpansion<{ version: number } | undefined>(
    `course-dashboard-source:${courseId}:${selectedProblem}:${selectedSubmission}`,
    () =>
      selectedProblem
        ? courseOperations.problem(courseId, selectedProblem)
        : selectedSubmission
          ? courseOperations.submission(courseId, selectedSubmission)
          : Promise.resolve(undefined),
    { enabled: !!selectedProblem || !!selectedSubmission }
  );
  const version = requested ?? selected.data?.version,
    waitingForContext = !requested && !!(selectedProblem || selectedSubmission) && !selected.data;
  const state = useExpansion(
    `course-dashboard:${courseId}:${version}`,
    () => courseOperations.dashboard(courseId, version),
    { enabled: !waitingForContext }
  );
  const data = state.data,
    rawTab = params.get("tab"),
    tab = selectedProblem
      ? "problems"
      : selectedSubmission
        ? "submissions"
        : rawTab === "problems" || rawTab === "submissions"
          ? rawTab
          : "tests";
  function selectTab(value: string) {
    const next = new URLSearchParams(params);
    next.set("tab", value);
    next.delete("problem");
    next.delete("submission");
    next.delete("page");
    setParams(next, { preventScrollReset: true });
  }
  return (
    <div className="course-page course-operational learning-course-dashboard">
      <Link className="back-link" to="/workspace/courses">
        <ArrowLeft size={16} aria-hidden="true" />
        Your Courses
      </Link>
      <PageHead
        variant="operational"
        title="Course Dashboard"
        body={
          data
            ? `${data.course.title || "Untitled Course"}${data.version ? ` · Version ${data.version}` : " · Private Draft"}`
            : undefined
        }
      />
      <DataState
        loading={state.loading || (waitingForContext && !selected.error)}
        hasData={data !== undefined}
        error={selected.error || state.error}
        retry={() => {
          if (waitingForContext) void selected.refresh();
          else void state.refresh();
        }}
        retainContent
      >
        {data && (
          <AssetEditorShell
            rail={
              <AssetActionRail
                eyebrow="Course"
                ariaLabel="Course dashboard summary and actions"
                status={
                  <Badge tone={data.course.publishedVersion ? "active" : "neutral"}>
                    {data.course.publishedVersion ? `v${data.version || data.course.publishedVersion}` : "Draft"}
                  </Badge>
                }
                summary={[
                  { label: "Enrollments", value: data.enrollments.toLocaleString("en-US") },
                  { label: "Completions", value: data.completions.toLocaleString("en-US") },
                  {
                    label: "Rating",
                    value:
                      data.ratings.count && data.ratings.average !== null
                        ? `${data.ratings.average.toFixed(1)} (${data.ratings.count})`
                        : "No ratings yet"
                  }
                ]}
                actions={
                  <>
                    <Link
                      className="button"
                      to={`/workspace/courses/${encodeURIComponent(courseId)}/edit`}
                    >
                      <PencilSimple size={16} aria-hidden="true" />
                      Edit Course
                    </Link>
                    <Link
                      className="button subtle"
                      to={coursePath(
                        courseId,
                        version ? { version } : data.course.publishedVersion ? {} : { preview: true }
                      )}
                    >
                      View Course
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </>
                }
              />
            }
          >
            {data.course.demo && <Badge>Sample</Badge>}
            {data.course.enrollmentLock && (
              <section className="course-moderation-corrections">
                <h2>Required Corrections</h2>
                <p>{data.course.enrollmentLock.reason}</p>
                <ul>
                  {data.course.enrollmentLock.checklist.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
                <p className="small">
                  New enrollments are paused until Foundry verifies the corrections.
                </p>
              </section>
            )}
            {data.course.takedown && (
              <section className="course-moderation-corrections">
                <h2>Course Unavailable</h2>
                <p>{data.course.takedown.reason}</p>
              </section>
            )}
            <dl className="course-dashboard-stats">
              <div>
                <dt>Enrollments · All Versions</dt>
                <dd>{data.enrollments}</dd>
              </div>
              <div>
                <dt>Completions · All Versions</dt>
                <dd>{data.completions}</dd>
              </div>
              <div>
                <dt>Rating</dt>
                <dd>
                  {data.ratings.count && data.ratings.average !== null ? (
                    <span className="rating-summary">
                      <RatingStars value={data.ratings.average} />
                      <span aria-hidden="true">
                        {new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(data.ratings.average)} / 5
                      </span>
                    </span>
                  ) : (
                    "No Ratings"
                  )}
                </dd>
              </div>
              <div>
                <dt>Purchases</dt>
                <dd>{data.sales.purchases}</dd>
              </div>
              <div>
                <dt>Gross Sales</dt>
                <dd>{dollars(data.sales.gross)}</dd>
              </div>
              <div>
                <dt>Refunded</dt>
                <dd>{dollars(data.sales.refunded)}</dd>
              </div>
            </dl>
            <nav className="learning-dashboard-tabs" aria-label="Course Dashboard">
              <button
                type="button"
                aria-pressed={tab === "tests"}
                onClick={() => selectTab("tests")}
              >
                Test Performance
              </button>
              <button
                type="button"
                aria-pressed={tab === "problems"}
                onClick={() => selectTab("problems")}
              >
                Lesson Problem Reports{" "}
                <span>{data.problemCounts.open + data.problemCounts.resolved}</span>
              </button>
              <button
                type="button"
                aria-pressed={tab === "submissions"}
                onClick={() => selectTab("submissions")}
              >
                Exercise Submissions <span>{data.submissionCount ?? 0}</span>
              </button>
            </nav>
            <div className="learning-dashboard-layout">
              <div>
                {tab === "tests" ? (
                  <TestPerformance data={data} />
                ) : tab === "problems" ? (
                  <CourseProblems
                    courseId={courseId}
                    version={data.version || undefined}
                    onMutation={() => void state.refresh({ background: true })}
                  />
                ) : (
                  <CourseSubmissions courseId={courseId} version={data.version || undefined} />
                )}
              </div>
              <aside className="learning-dashboard-summary">
                <h2>
                  {tab === "problems"
                    ? "Reports for This Course Version"
                    : tab === "submissions"
                      ? "Exercise Feedback"
                      : "Course Activity"}
                </h2>
                {data.version > 0 && <p>Version {data.version}</p>}
                <dl>
                  {tab === "problems" ? (
                    <>
                      <div>
                        <dt>Open</dt>
                        <dd>{data.problemCounts.open}</dd>
                      </div>
                      <div>
                        <dt>Resolved</dt>
                        <dd>{data.problemCounts.resolved}</dd>
                      </div>
                    </>
                  ) : tab === "submissions" ? (
                    <div>
                      <dt>Submissions</dt>
                      <dd>{data.submissionCount}</dd>
                    </div>
                  ) : (
                    <>
                      <div>
                        <dt>Enrollments</dt>
                        <dd>{data.enrollments}</dd>
                      </div>
                      <div>
                        <dt>Completions</dt>
                        <dd>{data.completions}</dd>
                      </div>
                    </>
                  )}
                </dl>
                <p>
                  {tab === "problems"
                    ? "Once you fix an issue, mark the report resolved and explain what changed."
                    : tab === "submissions"
                      ? "Reply within the response window promised at enrollment."
                      : "Test results reflect the selected course version."}
                </p>
              </aside>
            </div>
            {(data.version > 0 || (data.course.publishedVersion > 0 && !data.course.takedown)) && (
              <details className="learning-course-commercial">
                <summary>Versions &amp; Reviews</summary>
                {data.version > 0 && (
                  <CourseVersions
                    courseId={courseId}
                    selected={data.version}
                    entitled
                    latest={data.course.publishedVersion}
                  />
                )}
                {data.course.publishedVersion > 0 && !data.course.takedown && (
                  <CourseReviews courseId={courseId} ownerId={data.course.ownerId} />
                )}
              </details>
            )}
          </AssetEditorShell>
        )}
      </DataState>
    </div>
  );
}
function TestPerformance({ data }: { data: CourseDashboardData }) {
  return (
    <section className="course-dashboard-section">
      <h2>Test Performance</h2>
      {data.tests.length ? (
        data.tests.map(test => (
          <section key={test.id}>
            <h3>{test.title}</h3>
            <div className="course-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Question</th>
                    <th scope="col">Submitted</th>
                    <th scope="col">Correct</th>
                    <th scope="col">Success Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {test.questions.map(question => (
                    <tr key={question.id}>
                      <th scope="row">
                        <LearningInstruction text={question.prompt} />
                      </th>
                      <td>{question.submitted}</td>
                      <td>{question.correct}</td>
                      <td>
                        {question.submitted
                          ? `${Math.round((question.correct / question.submitted) * 100)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      ) : (
        <LearningEmpty title="No tests in this version." />
      )}
    </section>
  );
}
function CourseProblems({
  courseId,
  version,
  onMutation
}: {
  courseId: string;
  version?: number;
  onMutation: () => void;
}) {
  const [params, setParams] = useSearchParams(),
    selected = params.get("problem"),
    page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-problems:${courseId}:${version}:${page}`, () =>
    courseOperations.problems(courseId, page, version)
  );
  const detail = useExpansion(
    `course-owner-problem:${courseId}:${selected}`,
    () => (selected ? courseOperations.problem(courseId, selected) : Promise.resolve(undefined)),
    { enabled: !!selected }
  );
  function select(problem?: string) {
    const next = new URLSearchParams(params);
    problem ? next.set("problem", problem) : next.delete("problem");
    next.set("tab", "problems");
    setParams(next);
  }
  return (
    <section className="course-dashboard-section" aria-label="Lesson Problem Reports">
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
        retainContent
      >
        {state.data && (
          <>
            {state.data.items.length ? (
              <div className="course-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Lesson</th>
                      <th scope="col">Issue</th>
                      <th scope="col">Reporter</th>
                      <th scope="col">Status</th>
                      <th scope="col">Reported</th>
                      <th scope="col">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.data.items.map(problem => (
                      <tr key={problem.id} data-selected={problem.id === selected || undefined}>
                        <th scope="row">{problem.lessonTitle}</th>
                        <td>{problem.reason.replaceAll("-", " ")}</td>
                        <td>{problem.reporter?.name || "Member"}</td>
                        <td>
                          <Badge>{problem.status === "open" ? "Open" : "Resolved"}</Badge>
                        </td>
                        <td>
                          <time dateTime={problem.createdAt}>
                            {new Date(problem.createdAt).toLocaleDateString()}
                          </time>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="text-link"
                            aria-expanded={problem.id === selected}
                            onClick={() => select(problem.id === selected ? undefined : problem.id)}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <LearningEmpty title="No lesson reports." />
            )}
            <CoursePagination
              page={page}
              next={state.data.next}
              pending={state.loading}
              onPage={value => {
                const next = new URLSearchParams(params);
                value > 1 ? next.set("page", String(value)) : next.delete("page");
                setParams(next);
              }}
            />
          </>
        )}
      </DataState>
      {selected && (
        <DataState
          loading={detail.loading}
          hasData={detail.data !== undefined}
          error={detail.error}
          retry={() => void detail.refresh()}
        >
          {detail.data && (
            <CourseProblemRecord
              key={detail.data.id}
              problem={detail.data}
              owner
              defaultOpen
              onClose={() => select()}
              refresh={() => {
                void detail.refresh();
                void state.refresh({ background: true });
                onMutation();
              }}
            />
          )}
        </DataState>
      )}
    </section>
  );
}
function CourseSubmissions({ courseId, version }: { courseId: string; version?: number }) {
  const [params, setParams] = useSearchParams(),
    selected = params.get("submission"),
    page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-owner-submissions:${courseId}:${version}:${page}`, () =>
    courseOperations.courseSubmissions(courseId, page, version)
  );
  const detail = useExpansion(
    `course-owner-submission:${courseId}:${selected}`,
    () => (selected ? courseOperations.submission(courseId, selected) : Promise.resolve(undefined)),
    { enabled: !!selected }
  );
  return (
    <section className="course-dashboard-section" aria-label="Exercise Submissions">
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
        retainContent
      >
        {state.data && (
          <>
            {state.data.items.length ? (
              <div className="course-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Exercise</th>
                      <th scope="col">Learner</th>
                      <th scope="col">Round</th>
                      <th scope="col">Feedback</th>
                      <th scope="col">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.data.items.map(item => (
                      <tr key={item.id} data-selected={item.id === selected || undefined}>
                        <th scope="row">{item.exerciseTitle}</th>
                        <td>{item.learner?.name || "Member"}</td>
                        <td>{item.round}</td>
                        <td>{item.feedback ? "Sent" : "Awaiting Feedback"}</td>
                        <td>
                          <button
                            className="text-link"
                            type="button"
                            aria-expanded={item.id === selected}
                            onClick={() => {
                              const next = new URLSearchParams(params);
                              item.id === selected
                                ? next.delete("submission")
                                : next.set("submission", item.id);
                              setParams(next);
                            }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <LearningEmpty title="No exercise submissions yet." />
            )}
            <CoursePagination
              page={page}
              next={state.data.next}
              pending={state.loading}
              onPage={value => {
                const next = new URLSearchParams(params);
                next.set("page", String(value));
                setParams(next);
              }}
            />
          </>
        )}
      </DataState>
      {selected && (
        <DataState
          loading={detail.loading}
          hasData={detail.data !== undefined}
          error={detail.error}
          retry={() => void detail.refresh()}
        >
          {detail.data && (
            <CourseSubmission
              submission={detail.data}
              owner
              refresh={() => {
                void detail.refresh();
                void state.refresh({ background: true });
              }}
            />
          )}
        </DataState>
      )}
    </section>
  );
}
