import { useEffect, useRef, useState } from "react";
import { useRelatedData } from "../app/data";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader, BrowseLayout, BrowseToolbar, BrowseFilterToggle } from "../components/browse/BrowseLayout";
import { BrowseMedia, BrowseCardTitle, BrowseMetadata } from "../components/browse/BrowseCard";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, dollars } from "../components/ExpansionUI";
import { Badge, Empty, ErrorBox, PageHead } from "../components/ui";
import { courseServices } from "../services/courses";
import { CourseThumbnail, difficultyLabel } from "./CourseMedia";
import { LearningNavigation } from "./LearningNavigation";
import { coursePath } from "./coursePaths";
import { Learning } from "../pages/Learning";
import { RESOURCE_TYPES } from "../domain/learning";
import "./courses.css";
import "./courseLearner.css";

/** Generic search/sort parameters never change the destination's content family. */
export function LearningHome() {
  const [params] = useSearchParams();
  const location = useLocation(), navigate = useNavigate();
  const legacyResource = RESOURCE_TYPES.some(({ value }) => value === params.get("kind"));
  useEffect(() => {
    if (legacyResource) navigate({ pathname: "/learning/resources", search: location.search, hash: location.hash }, { replace: true, state: location.state });
  }, [legacyResource, location.search, location.hash, location.state, navigate]);
  // Preserve supported historical links that explicitly name a Resource kind.
  return legacyResource ? <Learning /> : <CourseCatalog />;
}

export function CourseCatalog({ mine = false }: { mine?: boolean }) {
  const person = usePerson(),
    navigate = useNavigate(),
    [params, setParams] = useSearchParams(),
    page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`courses:${mine}:${page}`, () =>
    courseServices.list(page, mine),
  );
  const creators = useRelatedData(
    {
      profileIds: [
        ...new Set(state.data?.items.map((course) => course.ownerId) || []),
      ].join(","),
    },
    !mine,
  );
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    creating = useRef(false),
    requestId = useRef(crypto.randomUUID());
  const create = async () => {
    if (creating.current) return;
    if (!person) {
      navigate("/sign-in?next=%2Fworkspace%2Fcourses");
      return;
    }
    creating.current = true;
    setPending(true);
    setError(undefined);
    try {
      const draft = await courseServices.create(requestId.current);
      navigate(`/workspace/courses/${encodeURIComponent(draft.courseId)}/edit`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e
          : new Error("The course could not be created. Retry."),
      );
    } finally {
      creating.current = false;
      setPending(false);
    }
  };
  if (!mine)
    return (
      <PageFrame className="browse-page">
        <BrowseHeader
          title="Courses"
          body="Self-paced instruction with practical work."
          actions={
            <>
              <Link className="button subtle" to="/workspace/learning/courses">
                My Learning
              </Link>
              <Link className="button subtle" to="/workspace/courses">
                Manage Courses
              </Link>
            </>
          }
        />
        <BrowseLayout
          open={navigationOpen}
          onClose={() => setNavigationOpen(false)}
          filterTitle="Explore Learning"
          filters={
            <>
              <LearningNavigation active="courses" />
              <div className="browse-sidebar-links">
                <Link to="/workspace/learning/courses">My Learning</Link>
                <Link to="/learning/start/join">Prepare to Join a Project</Link>
              </div>
            </>
          }
        >
          <BrowseToolbar>
            <p className="browse-result-count">
              Published Courses{page > 1 && ` · Page ${page}`}
            </p>
            <BrowseFilterToggle
              label="Explore Learning"
              open={navigationOpen}
              onClick={() => setNavigationOpen(true)}
            />
          </BrowseToolbar>
          <DataState
            loading={state.loading} hasData={state.data !== undefined}
            error={state.error}
            retry={() => void state.refresh()}
            retainContent
          >
            {state.data &&
              (state.data.items.length ? (
                <div className="browse-grid">
                  {state.data.items.map((course) => {
                    const creator = creators.data?.profiles.find(
                      (profile) => profile.id === course.ownerId,
                    );
                    return (
                      <article className="browse-card" key={course.id}>
                        <BrowseMedia to={coursePath(course.id)} badge={course.demo ? "Demo" : undefined}>
                          <CourseThumbnail
                            browse
                            courseId={course.id}
                            fileId={course.thumbnailId}
                          />
                        </BrowseMedia>
                        <BrowseCardTitle
                          to={coursePath(course.id)}
                          title={course.title || "Untitled Course"}
                        />
                        {creator && (
                          <p className="browse-card-secondary">
                            <Link to={`/people/${creator.id}`}>
                              {creator.name}
                            </Link>
                          </p>
                        )}
                        <strong className="browse-card-price">
                          {course.pricingMode === "paid" && course.price ? (
                            <>
                              {dollars(
                                course.purchaseAmount ?? course.price.amount,
                              )}
                              {course.purchaseAmount !== undefined &&
                                course.purchaseAmount < course.price.amount && (
                                  <>
                                    {" "}
                                    <s>{dollars(course.price.amount)}</s>
                                  </>
                                )}
                            </>
                          ) : (
                            "Free"
                          )}
                        </strong>
                        <p className="browse-card-description">
                          {course.summary}
                        </p>
                        <BrowseMetadata>
                          {course.difficulty && (
                            <span>{difficultyLabel(course.difficulty)}</span>
                          )}
                          <span>Self-Paced Course</span>
                        </BrowseMetadata>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  title="No Courses Published Yet"
                  body="Published courses will appear here."
                />
              ))}
          </DataState>
          <CoursePagination
            page={page}
            next={state.data?.next}
            pending={state.loading}
            onPage={(value) => setParams({ page: String(value) })}
          />
        </BrowseLayout>
      </PageFrame>
    );
  return (
    <div className="course-page course-operational">
      <PageHead
        variant="operational"
        title="My Courses"
        actions={
          <>
            <Link className="button subtle" to="/learning">
              Explore Courses
            </Link>
            <button
              className="button"
              disabled={pending}
              onClick={() => void create()}
            >
              {pending ? "Creating…" : "Create Course"}
            </button>
          </>
        }
      />
      <ErrorBox error={error} />
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (state.data.items.length ? (
            <div className="course-catalog-grid">
              {state.data.items.map((course) => (
                <article className="course-catalog-item" key={course.id}>
                  <Link
                    to={`/workspace/courses/${encodeURIComponent(course.id)}`}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <CourseThumbnail
                      courseId={course.id}
                      fileId={course.thumbnailId}
                      difficulty={course.difficulty}
                      preview={!course.publishedVersion}
                    />
                  </Link>
                  <div>
                    <h2>
                      <Link
                        to={`/workspace/courses/${encodeURIComponent(course.id)}`}
                      >
                        {course.title || "Untitled Course"}
                      </Link>
                    </h2>
                    <p>{course.summary}</p>
                    <div className="course-card-meta">
                      {course.demo && <Badge>Demo</Badge>}
                      <span>
                        {course.state === "draft"
                          ? "Draft"
                          : course.state === "published"
                            ? "Published"
                            : "Unpublished"}
                      </span>
                      <strong>
                        {course.pricingMode === "paid" && course.price ? (
                          <>
                            {dollars(
                              course.purchaseAmount ?? course.price.amount,
                            )}
                            {course.purchaseAmount !== undefined &&
                              course.purchaseAmount < course.price.amount && (
                                <>
                                  {" "}
                                  <s className="muted small">
                                    {dollars(course.price.amount)}
                                  </s>
                                </>
                              )}
                          </>
                        ) : course.publishedVersion ? (
                          "Free"
                        ) : (
                          "Unpublished"
                        )}
                      </strong>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title="No Courses Yet"
              body="Create a private draft to start teaching."
            />
          ))}
      </DataState>
      <CoursePagination
        page={page}
        next={state.data?.next}
        pending={state.loading}
        onPage={(value) => setParams({ page: String(value) })}
      />
    </div>
  );
}
export function CoursePagination({ page, next, pending, onPage }: { page: number; next?: number; pending: boolean; onPage: (page: number) => void }) {
  if (page === 1 && !next) return null;
  return <nav className="pagination" aria-label="Course Pages"><button className="button subtle" disabled={page <= 1 || pending} onClick={() => onPage(page - 1)}>Previous</button><span>Page {page}</span><button className="button subtle" disabled={!next || pending} onClick={() => next && onPage(next)}>Next</button></nav>;
}
export function CourseLibrary() {
  const [params, setParams] = useSearchParams(), page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-library:${page}`, () => courseServices.library(page));
  return <div className="course-page">
    <PageHead variant="operational" title="My Learning" actions={<><Link className="button subtle" to="/learning">Explore Courses</Link><Link className="text-link" to="/workspace/learning">Other Learning Activity</Link></>} />
    <DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()}>
      {state.data && (state.data.items.length ? ([ ["not-started", "Not Started"], ["in-progress", "In Progress"], ["completed", "Completed"], ["unavailable", "Unavailable History"] ] as const).map(([status, heading]) => {
        const rows = state.data!.items.filter(row => row.status === status);
        return rows.length ? <section className="course-library-group" key={status}><h2>{heading}</h2><div className="course-catalog-grid">{rows.map(row => {
          if (row.status === "unavailable") return <article className="course-catalog-item" key={row.course.id}><CourseThumbnail courseId={row.course.id} /><div><h3>{row.course.title}</h3>{row.course.demo && <Badge>Demo</Badge>}<p>{row.unavailableReason}</p>{row.historicalCompletion && <p className="small">Completed Version {row.historicalCompletion.version}</p>}{row.orderId && <Link className="text-link" to="/workspace/billing">View Purchase History</Link>}</div></article>;
          return <article className="course-catalog-item" key={row.course.id}><CourseThumbnail courseId={row.course.id} fileId={row.course.thumbnailId} difficulty={row.course.difficulty} version={row.version} /><div><h3><Link to={coursePath(row.course.id)}>{row.course.title}</Link></h3>{row.course.demo && <Badge>Demo</Badge>}{row.historicalCompletion && <p className="small">Completed Version {row.historicalCompletion.version}</p>}{row.updatedAvailable && <p className="small">Updated Material Available</p>}<Link className="button subtle" to={coursePath(row.course.id, { lessonId: row.continueLessonId, version: row.version })}>{status === "not-started" ? "Start Learning" : "Continue"}</Link></div></article>;
        })}</div></section> : null;
      }) : <Empty title="No Enrolled Courses" body="Your courses will appear here after enrollment." action={<Link className="button" to="/learning">Explore Courses</Link>} />)}
    </DataState>
    <CoursePagination page={page} next={state.data?.next} pending={state.loading} onPage={value => setParams({ page: String(value) })} />
  </div>;
}
