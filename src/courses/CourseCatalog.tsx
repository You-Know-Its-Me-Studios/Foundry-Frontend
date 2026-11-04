import { useEffect, useRef, useState } from "react";
import { BookmarkSimple, MagnifyingGlass, ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { useRelatedData } from "../app/data";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader, BrowseLayout, BrowseToolbar, BrowseFilterToggle } from "../components/browse/BrowseLayout";
import { BrowseMedia, BrowseCardTitle, BrowseMetadata } from "../components/browse/BrowseCard";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, dollars } from "../components/ExpansionUI";
import { Badge, Empty, ErrorBox, PageHead } from "../components/ui";
import { courseServices, type CourseCatalogueItem } from "../services/courses";
import type { CourseData } from "../domain/courses";
import { CourseThumbnail, difficultyLabel } from "./CourseMedia";
import { LearningNavigation } from "./LearningNavigation";
import { coursePath } from "./coursePaths";
import { Learning } from "../pages/Learning";
import { RESOURCE_TYPES } from "../domain/learning";
import "./courses.css";
import "./courseLearner.css";
import "./foundry-learning.css";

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
    page = Math.max(1, Number(params.get("page")) || 1),
    q = params.get("q")?.trim() || "",
    difficulty = (["beginner", "intermediate", "advanced"].includes(params.get("difficulty") || "") ? params.get("difficulty") : undefined) as CourseData["difficulty"];
  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);
  const state = useExpansion(`courses:${mine}:${page}${q || difficulty ? `:${q}:${difficulty || ""}` : ""}`, () =>
    courseServices.list(page, mine, { q, difficulty }),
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
      <PageFrame className="browse-page foundry-course-catalog">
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
            <form className="course-catalog-search" role="search" onSubmit={event => { event.preventDefault(); const next = new URLSearchParams(params); search.trim() ? next.set("q", search.trim()) : next.delete("q"); next.delete("page"); setParams(next); }}><MagnifyingGlass size={18} aria-hidden="true" /><input aria-label="Search Courses" placeholder="Search courses…" value={search} onChange={event => setSearch(event.target.value)} /><button type="submit" className="sr-only">Search Courses</button></form>
            <label className="course-catalog-level"><span className="sr-only">Course Level</span><select value={difficulty || ""} onChange={event => { const next = new URLSearchParams(params); event.target.value ? next.set("difficulty", event.target.value) : next.delete("difficulty"); next.delete("page"); setParams(next); }}><option value="">All Levels</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
            <BrowseFilterToggle
              label="Explore Learning"
              open={navigationOpen}
              onClick={() => setNavigationOpen(true)}
            />
          </BrowseToolbar>
          <h2 className="course-catalog-results-heading">Published Courses</h2>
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
                          action={<CourseBookmarkButton course={course} onChange={active => state.update(current => current && ({ ...current, items: current.items.map(item => item.id === course.id ? { ...item, saved: active } : item) }))} />}
                        />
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
                          {creator && <Link className="course-card-creator" to={`/people/${creator.id}`}>{creator.name}</Link>}
                        </BrowseMetadata>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  title={q || difficulty ? "No Matching Courses" : "No Courses Published Yet"}
                  body={q || difficulty ? "Try another search or level." : "Published courses will appear here."}
                />
              ))}
          </DataState>
          <CoursePagination
            page={page}
            next={state.data?.next}
            pending={state.loading}
            total={state.data?.total}
            pageSize={state.data?.pageSize}
            onPage={(value) => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); }}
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
export function CoursePagination({ page, next, pending, onPage, total, pageSize = 12 }: { page: number; next?: number; pending: boolean; onPage: (page: number) => void; total?: number; pageSize?: number }) {
  if (total === undefined && page === 1 && !next) return null;
  return <nav className="pagination course-pagination" aria-label="Course Pages">{total !== undefined && <span className="course-page-count">{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} courses` : "0 courses"}</span>}<div className="actions"><button type="button" className="button subtle" aria-label="Previous Course Page" disabled={page <= 1 || pending} onClick={() => onPage(page - 1)}><ArrowLeft size={15} /><span className="sr-only">Previous</span></button><span aria-current="page" className="course-current-page">{page}</span><button type="button" className="button subtle" aria-label="Next Course Page" disabled={!next || pending} onClick={() => next && onPage(next)}><ArrowRight size={15} /><span className="sr-only">Next</span></button></div></nav>;
}
export function CourseBookmarkButton({ course, onChange }: { course: Pick<CourseCatalogueItem, "id" | "title" | "saved">; onChange: (active: boolean) => void }) {
  const person = usePerson(), navigate = useNavigate(), location = useLocation(), busy = useRef(false);
  const [pending, setPending] = useState(false), [error, setError] = useState<Error>();
  async function toggle() {
    if (busy.current) return;
    if (!person) { navigate(`/sign-in?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`); return; }
    busy.current = true; setPending(true); setError(undefined);
    try { const result = await courseServices.bookmark(course.id, !course.saved); onChange(result.active); }
    catch (value) { setError(value instanceof Error ? value : new Error("The bookmark could not be saved. Retry.")); }
    finally { busy.current = false; setPending(false); }
  }
  return <span className="course-bookmark"><button type="button" className="icon-button" aria-label={course.saved ? `Remove ${course.title} from Bookmarks` : `Bookmark ${course.title}`} aria-pressed={course.saved} disabled={pending} onClick={() => void toggle()}><BookmarkSimple size={19} weight={course.saved ? "fill" : "regular"} aria-hidden="true" /></button>{error && <span role="alert" className="course-bookmark-error">{error.message}<button type="button" className="text-link" onClick={() => void toggle()}>Retry</button></span>}</span>;
}
export function CourseBookmarkGallery() {
  const person = usePerson()!, [params, setParams] = useSearchParams(), page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-bookmarks:${person.id}:${page}`, () => courseServices.bookmarks(page));
  return <div className="foundry-course-bookmarks"><DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()} retainContent>{state.data && (state.data.items.length ? <div className="browse-grid">{state.data.items.map(course => course.available ? <article className="browse-card" key={course.id}><BrowseMedia to={coursePath(course.id)} badge={course.demo ? "Demo" : undefined}><CourseThumbnail browse courseId={course.id} fileId={course.thumbnailId} /></BrowseMedia><BrowseCardTitle to={coursePath(course.id)} title={course.title} action={<CourseBookmarkButton course={course} onChange={() => void state.refresh({ background: true })} />} /><p className="browse-card-description">{course.summary}</p><BrowseMetadata>{difficultyLabel(course.difficulty)}<span>Self-Paced Course</span></BrowseMetadata></article> : <article className="browse-card course-unavailable-bookmark" key={course.id}><CourseThumbnail browse courseId={course.id} /><div className="browse-card-title"><h2>{course.title}</h2><CourseBookmarkButton course={course} onChange={() => void state.refresh({ background: true })} /></div><p>{course.summary}</p></article>)}</div> : <Empty title="No Bookmarked Courses" body="Bookmark a course to find it here. Enrolled courses remain in My Learning." action={<Link className="button" to="/learning">Explore Courses</Link>} />)}</DataState><CoursePagination page={page} next={state.data?.next} pending={state.loading} total={state.data?.total} onPage={value => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); }} /></div>;
}
export function CourseLibrary({ embedded = false }: { embedded?: boolean }) {
  const [params, setParams] = useSearchParams(), page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-library:${page}`, () => courseServices.library(page));
  return <div className="course-page">
    {!embedded && <PageHead variant="operational" title="My Learning" actions={<><Link className="button subtle" to="/learning">Explore Courses</Link><Link className="text-link" to="/workspace/learning">Other Learning Activity</Link></>} />}
    <DataState loading={state.loading} hasData={state.data !== undefined} error={state.error} retry={() => void state.refresh()}>
      {state.data && (state.data.items.length ? ([ ["not-started", "Not Started"], ["in-progress", "In Progress"], ["completed", "Completed"], ["unavailable", "Unavailable History"] ] as const).map(([status, heading]) => {
        const rows = state.data!.items.filter(row => row.status === status);
        return rows.length ? <section className="course-library-group" key={status}><h2>{heading}</h2><div className="course-catalog-grid">{rows.map(row => {
          if (row.status === "unavailable") return <article className="course-catalog-item" key={row.course.id}><CourseThumbnail courseId={row.course.id} /><div><h3>{row.course.title}</h3>{row.course.demo && <Badge>Demo</Badge>}<p>{row.unavailableReason}</p>{row.historicalCompletion && <p className="small">Completed Version {row.historicalCompletion.version}</p>}{row.orderId && <Link className="text-link" to="/workspace/billing">View Purchase History</Link>}</div></article>;
          return <article className="course-catalog-item" key={row.course.id}><CourseThumbnail courseId={row.course.id} fileId={row.course.thumbnailId} difficulty={row.course.difficulty} version={row.version} /><div><h3><Link to={coursePath(row.course.id)}>{row.course.title}</Link></h3>{row.course.demo && <Badge>Demo</Badge>}{row.historicalCompletion && <p className="small">Completed Version {row.historicalCompletion.version}</p>}{row.updatedAvailable && <p className="small">Updated Material Available</p>}<Link className="button subtle" to={coursePath(row.course.id, { lessonId: row.continueLessonId, version: row.version })}>{status === "not-started" ? "Start Learning" : "Continue"}</Link></div></article>;
        })}</div></section> : null;
      }) : <Empty title="No Enrolled Courses" body="Your courses will appear here after enrollment." action={<Link className="button" to="/learning">Explore Courses</Link>} />)}
    </DataState>
    <CoursePagination page={page} next={state.data?.next} pending={state.loading} onPage={value => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); }} />
  </div>;
}
