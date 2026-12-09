import { LearningEmpty } from "./LearningEmpty";
import { CoursesDirectory } from "../components/LearningDirectory";
import { PageNavigation } from "../components/PageNavigation";
import { useEffect, useRef, useState } from "react";
import { BookOpen, BookmarkSimple, MagnifyingGlass, ArrowLeft, ArrowRight, Plus, X } from "@/components/icons";
import { useRelatedData } from "../app/data";
import { PageFrame } from "../components/PageFrame";
import {
  BrowseCreatorPrompt,
  BrowseHeader,
  BrowseLayout,
  BrowseToolbar,
  FEW_RESULTS
} from "../components/browse/BrowseLayout";
import { BrowseQuickFilters, type QuickFilter } from "../components/browse/BrowseFilters";
import {
  BrowseCardAside,
  BrowseCardMain,
  BrowseCardTitle,
  BrowseFacts,
  BrowseMedia
} from "../components/browse/BrowseCard";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, dollars } from "../components/ExpansionUI";
import { ActiveFilters } from "../components/LiveControls";
import { Badge, Empty, ErrorBox, PageHead } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ListingMigrationModal } from "../components/ListingMigrationModal";
import { courseServices, type CourseCatalogueItem } from "../services/courses";
import { CourseThumbnail, difficultyLabel, useCourseFileSource } from "./CourseMedia";
import { LearningNavigation } from "./LearningNavigation";
import { coursePath } from "./coursePaths";
import { courseAuthoringTitle } from "./courseAuthoring";
import { RESOURCE_TYPES } from "../domain/learning";
import "./courses.css";
import "./courseLearner.css";
import "./foundry-learning.css";
import "../pages/foundry-creator.css";
import { courseListQuery, courseListResource } from "../app/pageResources";

/** The course catalog filters by title and summary text and by level, not by category, so these
 * topics are searches. */
const COURSE_TOPICS: QuickFilter[] = [
  { label: "All", params: {} },
  { label: "Agents", params: { q: "agent" } },
  { label: "MCP", params: { q: "MCP" } },
  { label: "Tools", params: { q: "tool" } },
  { label: "Automation", params: { q: "automation" } },
  { label: "Games", params: { q: "game" } }
];

/** /learning has no page of its own: Resource type links open Resources, everything else opens Courses. */
export function LearningHome() {
  const location = useLocation();
  const resourceEntry = RESOURCE_TYPES.some(
    ({ value }) => value === new URLSearchParams(location.search).get("kind")
  );
  return (
    <Navigate
      replace
      state={location.state}
      to={{
        pathname: resourceEntry ? "/learning/resources" : "/learning/courses",
        search: location.search,
        hash: location.hash
      }}
    />
  );
}

export function CourseCatalog({
  mine = false,
  embedded = false
}: {
  mine?: boolean;
  embedded?: boolean;
}) {
  const person = usePerson(),
    location = useLocation(),
    navigate = useNavigate(),
    [params, setParams] = useSearchParams(),
    listQuery = courseListQuery(params),
    { page, q, difficulty } = listQuery;
  const [search, setSearch] = useState(q);
  // The search this field last wrote to the address, so its own echo never overwrites newer typing.
  const writtenSearch = useRef(q);
  useEffect(() => {
    if (q === writtenSearch.current) return;
    writtenSearch.current = q;
    setSearch(q);
  }, [q]);
  // Typing settles briefly before the course list reloads.
  useEffect(() => {
    if (mine || search.trim() === q) return;
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(params);
      search.trim() ? next.set("q", search.trim()) : next.delete("q");
      next.delete("page");
      writtenSearch.current = search.trim();
      setParams(next, { replace: true, preventScrollReset: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [mine, search, q, params, setParams]);
  const clearSearch = () => {
    writtenSearch.current = "";
    setSearch("");
    const next = new URLSearchParams(params);
    next.delete("q");
    next.delete("page");
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const listResource = courseListResource(mine, listQuery);
  const state = useExpansion(listResource.key, listResource.load);
  const creators = useRelatedData(
    {
      profileIds: [...new Set(state.data?.items.map(course => course.ownerId) || [])].join(",")
    },
    !mine
  );
  const [status, setStatus] = useState<"all" | CourseCatalogueItem["state"]>("all");
  const [mineQuery, setMineQuery] = useState("");
  const [migrating, setMigrating] = useState<{ id: string; title: string }>();
  const courseFileSource = useCourseFileSource();
  const needle = mineQuery.trim().toLowerCase();
  const ownCourses =
    state.data?.items.filter(course => {
      if (status !== "all" && course.state !== status) return false;
      if (needle) {
        const hay = `${course.title || ""} ${course.summary || ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    }) || [];
  const [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    creating = useRef(false);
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
      const key = `foundry:course-create:${person.id}`;
      let requestId = sessionStorage.getItem(key);
      if (
        !requestId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          requestId
        )
      ) {
        requestId = crypto.randomUUID();
        sessionStorage.setItem(key, requestId);
      }
      const draft = await courseServices.create(requestId);
      navigate(`/workspace/courses/${encodeURIComponent(draft.courseId)}/edit`);
      if (sessionStorage.getItem(key) === requestId) sessionStorage.removeItem(key);
    } catch (e) {
      setError(e instanceof Error ? e : new Error("The course could not be created. Retry."));
    } finally {
      creating.current = false;
      setPending(false);
    }
  };
  if (!mine)
    return (
      <PageFrame className="browse-page browse-learning-page foundry-course-catalog">
        <LearningNavigation active="courses" />
        <BrowseHeader
          title="Courses"
          body="Self-paced courses with hands-on exercises."
          actions={
            <>
              {person && (
                <Link className="text-link" to="/workspace/learning/courses">
                  My Learning
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
              <button
                className="button browse-mobile-hide-create"
                disabled={pending}
                onClick={() => void create()}
              >
                {pending ? "Creating…" : "+ Create Course"}
              </button>
            </>
          }
        />
        <ErrorBox error={error} />
        <BrowseLayout>
          <BrowseQuickFilters
            label="Course Topics"
            keys={["q"]}
            options={COURSE_TOPICS}
            onSelect={option => {
              // The chosen topic replaces unsettled typing, so its pending write never overwrites the topic.
              const topic = option.params.q || "";
              writtenSearch.current = topic;
              setSearch(topic);
            }}
          />
          <BrowseToolbar>
            <form
              className="browse-search"
              role="search"
              onSubmit={event => {
                event.preventDefault();
                const next = new URLSearchParams(params);
                search.trim() ? next.set("q", search.trim()) : next.delete("q");
                next.delete("page");
                writtenSearch.current = search.trim();
                setParams(next, { preventScrollReset: true });
              }}
            >
              <MagnifyingGlass size={21} aria-hidden="true" />
              <input
                aria-label="Search Courses"
                placeholder="Search courses or topics"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Clear Search"
                  onClick={clearSearch}
                >
                  <X size={17} />
                </button>
              )}
              <button type="submit" className="sr-only">
                Search Courses
              </button>
            </form>
            <label className="browse-sort">
              <span>Level</span>
              <select
                value={difficulty || ""}
                onChange={event => {
                  const next = new URLSearchParams(params);
                  event.target.value
                    ? next.set("difficulty", event.target.value)
                    : next.delete("difficulty");
                  next.delete("page");
                  setParams(next, { preventScrollReset: true });
                }}
              >
                <option value="">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
            {state.data && (
              <p className="browse-result-count" role="status">
                {state.data.total} {state.data.total === 1 ? "Course" : "Courses"}
              </p>
            )}
          </BrowseToolbar>
          <ActiveFilters parameterLabels={{ q: "Search", difficulty: "Level" }} />
          <DataState
            variant="page"
            loading={state.loading}
            hasData={state.data !== undefined}
            error={state.error}
            retry={() => void state.refresh()}
            retainContent
          >
            {state.data && <h2 className="course-catalog-results-heading">Published Courses</h2>}
            {state.data &&
              (state.data.items.length ? (
                <CoursesDirectory
                  courses={state.data.items}
                  creators={creators.data?.profiles || []}
                  renderBookmark={course => (
                    <CourseBookmarkButton
                      course={course}
                      labelled
                      onChange={active =>
                        state.update(
                          current =>
                            current && {
                              ...current,
                              items: current.items.map(item =>
                                item.id === course.id ? { ...item, saved: active } : item
                              )
                            }
                        )
                      }
                    />
                  )}
                />
              ) : !(q || difficulty) && !state.data.total ? (
                <div className="learning-empty">
                  <Empty
                    icon="learning"
                    title="No courses available yet."
                    body="Self-paced courses with hands-on exercises and quizzes from Foundry builders will appear here. Start a draft course or explore our starter guides in Resources."
                    action={
                      person ? (
                        <button className="button" disabled={pending} onClick={() => void create()}>
                          {pending ? "Creating…" : "+ Create Course"}
                        </button>
                      ) : (
                        <div className="actions">
                          <Link className="button" to={authenticationPath("/register", "foundry")}>
                            Create Free Account
                          </Link>
                          <Link className="button subtle" to="/learning/resources">
                            Explore Resources
                          </Link>
                        </div>
                      )
                    }
                  />
                </div>
              ) : (
                <LearningEmpty
                  title="No courses available yet."
                  matching="No matching courses"
                  filtered={!!(q || difficulty)}
                  pageEmpty={!!state.data.total}
                  action={
                    <button className="button" disabled={pending} onClick={() => void create()}>
                      {pending ? "Creating…" : "+ Create Course"}
                    </button>
                  }
                />
              ))}
            {/* An empty, unfiltered catalog already offers Create Course in its empty state. */}
            {state.data &&
              !state.error &&
              state.data.total < FEW_RESULTS &&
              (state.data.total > 0 || !!(q || difficulty)) && (
                <BrowseCreatorPrompt
                  title="Teach what you know"
                  body="Write a course for other builders. It stays a private draft until you publish it."
                  action={
                    <button
                      className="button subtle"
                      disabled={pending}
                      onClick={() => void create()}
                    >
                      {pending ? "Creating…" : "+ Create Course"}
                    </button>
                  }
                />
              )}
            {state.data && (
              <PageNavigation
                page={page}
                pageSize={state.data.pageSize}
                total={state.data.total}
                pending={state.loading}
                label="Course Pages"
                onPage={value => {
                  const next = new URLSearchParams(params);
                  value > 1 ? next.set("page", String(value)) : next.delete("page");
                  setParams(next);
                }}
              />
            )}
          </DataState>
        </BrowseLayout>
      </PageFrame>
    );
  return (
    <div className={embedded ? "course-page course-operational" : "course-page course-operational commerce-studio-page"}>
      {typeof location.state?.deletedCourse === "string" && (
        <p className="notice" role="status">
          {location.state.deletedCourse} was permanently deleted.
        </p>
      )}
      {!embedded && (
        <PageHead
          variant="operational"
          title="My Courses"
          actions={
            <Link className="text-link" to="/learning">
              Explore Courses
            </Link>
          }
        />
      )}
      <div className="commerce-products-toolbar">
        <div className="commerce-filter-pills" role="group" aria-label="Course Status">
          {(
            [
              ["all", "All"],
              ["published", "Published"],
              ["draft", "Drafts"],
              ["unpublished", "Unpublished"]
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={status === value ? "active" : ""}
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="commerce-products-search"
          value={mineQuery}
          placeholder="Search courses"
          aria-label="Search Courses"
          onChange={e => setMineQuery(e.target.value)}
        />
        <button className="button" disabled={pending} onClick={() => void create()}>
          <Plus size={18} aria-hidden="true" />
          {pending ? "Creating…" : "New Course"}
        </button>
      </div>
      <ErrorBox error={error} />
      <DataState
        variant="page"
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (ownCourses.length ? (
            <div className="commerce-studio-products">
              {ownCourses.map(course => {
                const editHref = `/workspace/courses/${encodeURIComponent(course.id)}/edit`;
                const thumbSrc = course.thumbnailId
                  ? courseFileSource(course.id, course.thumbnailId, undefined, true)
                  : undefined;
                const priceText =
                  course.pricingMode === "paid" && course.price
                    ? dollars(course.purchaseAmount ?? course.price.amount)
                    : "Free";
                const statusLabel =
                  course.state === "draft"
                    ? "Draft"
                    : course.state === "published"
                      ? course.hasDraft
                        ? "Published (Draft)"
                        : "Published"
                      : "Unpublished";
                const subtitle = [
                  course.difficulty ? difficultyLabel(course.difficulty) : undefined,
                  course.summary
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <article className="commerce-studio-product" key={course.id}>
                    {thumbSrc ? (
                      <div className="commerce-studio-thumb">
                        <ResponsiveMedia src={thumbSrc} alt="" loading="lazy" retryable />
                      </div>
                    ) : (
                      <div className="commerce-studio-product-fallback" aria-hidden="true">
                        <BookOpen size={28} />
                      </div>
                    )}
                    <div>
                      <h3>
                        <Link to={editHref}>{courseAuthoringTitle(course.title)}</Link>
                      </h3>
                      {subtitle && <p>{subtitle}</p>}
                    </div>
                    <div>
                      <strong>{priceText}</strong>
                    </div>
                    <span className="commerce-release-label">
                      {course.publishedVersion ? `v${course.publishedVersion}` : "Draft"}
                    </span>
                    <Badge tone={course.state === "published" ? "commerce-published" : "neutral"}>
                      {statusLabel}
                    </Badge>
                    <div className="actions">
                      <Link className="text-link" to={editHref}>
                        Edit
                      </Link>
                      <Link
                        className="text-link commerce-quiet-link"
                        to={`/workspace/courses/${encodeURIComponent(course.id)}/dashboard`}
                      >
                        Dashboard
                      </Link>
                      {course.publishedVersion > 0 && (
                        <Link className="text-link commerce-quiet-link" to={coursePath(course.id)}>
                          View
                        </Link>
                      )}
                      <button
                        type="button"
                        className="text-link commerce-quiet-link"
                        onClick={() =>
                          setMigrating({ id: course.id, title: courseAuthoringTitle(course.title) })
                        }
                      >
                        Move
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <LearningEmpty
              title="No courses created yet."
              matching="No matching courses"
              filtered={status !== "all" || !!needle}
              pageEmpty={status === "all" && !needle && !!state.data.total}
            />
          ))}
      </DataState>
      <CoursePagination
        page={page}
        next={state.data?.next}
        pending={state.loading}
        onPage={value =>
          setParams(previous => {
            const next = new URLSearchParams(previous);
            next.set("page", String(value));
            return next;
          })
        }
      />
      {migrating && (
        <ListingMigrationModal
          sourceKind="course"
          sourceId={migrating.id}
          sourceTitle={migrating.title}
          onClose={() => setMigrating(undefined)}
          onMigrated={() => void state.refresh()}
        />
      )}
    </div>
  );
}
export function CoursePagination({
  page,
  next,
  pending,
  onPage,
  total,
  pageSize = 15
}: {
  page: number;
  next?: number;
  pending: boolean;
  onPage: (page: number) => void;
  total?: number;
  pageSize?: number;
}) {
  if (page === 1 && !next && (total === undefined || total <= pageSize)) return null;
  return (
    <nav className="pagination course-pagination" aria-label="Course Pages">
      {total !== undefined && (
        <span className="course-page-count">
          {total
            ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} courses`
            : "0 courses"}
        </span>
      )}
      <div className="actions">
        <button
          type="button"
          className="button subtle"
          aria-label="Previous Course Page"
          disabled={page <= 1 || pending}
          onClick={() => onPage(page - 1)}
        >
          <ArrowLeft size={15} />
          <span className="sr-only">Previous</span>
        </button>
        <span aria-current="page" className="course-current-page">
          {page}
        </span>
        <button
          type="button"
          className="button subtle"
          aria-label="Next Course Page"
          disabled={!next || pending}
          onClick={() => next && onPage(next)}
        >
          <ArrowRight size={15} />
          <span className="sr-only">Next</span>
        </button>
      </div>
    </nav>
  );
}
export function CourseBookmarkButton({
  course,
  onChange,
  labelled = false
}: {
  course: Pick<CourseCatalogueItem, "id" | "title" | "saved">;
  onChange: (active: boolean) => void;
  /** Shows the word "Bookmark" beside the icon, as the catalogue's large listings do. */
  labelled?: boolean;
}) {
  const person = usePerson(),
    navigate = useNavigate(),
    location = useLocation(),
    busy = useRef(false);
  const [pending, setPending] = useState(false),
    [error, setError] = useState<Error>();
  async function toggle() {
    if (busy.current) return;
    if (!person) {
      navigate(
        `/sign-in?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`
      );
      return;
    }
    busy.current = true;
    setPending(true);
    setError(undefined);
    try {
      const result = await courseServices.bookmark(course.id, !course.saved);
      onChange(result.active);
    } catch (value) {
      setError(
        value instanceof Error ? value : new Error("The bookmark could not be saved. Retry.")
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <span className="course-bookmark">
      <button
        type="button"
        className={labelled ? "course-bookmark-labelled" : "icon-button"}
        aria-label={
          course.saved ? `Remove ${course.title} from Bookmarks` : `Bookmark ${course.title}`
        }
        aria-pressed={course.saved}
        disabled={pending}
        onClick={() => void toggle()}
      >
        <BookmarkSimple
          size={labelled ? 18 : 19}
          weight={course.saved ? "fill" : "regular"}
          aria-hidden="true"
        />
        {labelled && "Bookmark"}
      </button>
      {error && (
        <span role="alert" className="course-bookmark-error">
          {error.message}
          <button type="button" className="text-link" onClick={() => void toggle()}>
            Retry
          </button>
        </span>
      )}
    </span>
  );
}
export function CourseBookmarkGallery() {
  const person = usePerson()!,
    [params, setParams] = useSearchParams(),
    page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-bookmarks:${person.id}:${page}`, () =>
    courseServices.bookmarks(page)
  );
  return (
    <div className="foundry-course-bookmarks">
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
        retainContent
      >
        {state.data &&
          (state.data.items.length ? (
            <div className="browse-grid learning-catalog-grid">
              {state.data.items.map(course =>
                course.available ? (
                  <article className="browse-card" key={course.id}>
                    <BrowseMedia
                      to={coursePath(course.id)}
                      badge={course.demo ? "Demo" : undefined}
                    >
                      <CourseThumbnail browse courseId={course.id} fileId={course.thumbnailId} />
                    </BrowseMedia>
                    <BrowseCardMain>
                      <BrowseCardTitle to={coursePath(course.id)} title={course.title} />
                      <p className="browse-card-description">{course.summary}</p>
                    </BrowseCardMain>
                    <BrowseCardAside>
                      <BrowseFacts
                        facts={[
                          !!course.difficulty && ["Level", difficultyLabel(course.difficulty)],
                          ["Format", "Self-Paced Course"]
                        ]}
                      />
                      <div className="browse-card-actions">
                        <Link className="text-link" to={coursePath(course.id)}>
                          View course
                          <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                        <CourseBookmarkButton
                          course={course}
                          onChange={() => void state.refresh({ background: true })}
                        />
                      </div>
                    </BrowseCardAside>
                  </article>
                ) : (
                  <article className="browse-card course-unavailable-bookmark" key={course.id}>
                    <CourseThumbnail browse courseId={course.id} />
                    <div className="browse-card-title">
                      <h2>{course.title}</h2>
                      <CourseBookmarkButton
                        course={course}
                        onChange={() => void state.refresh({ background: true })}
                      />
                    </div>
                    <p>{course.summary}</p>
                  </article>
                )
              )}
            </div>
          ) : (
            <LearningEmpty title="No bookmarked courses yet." pageEmpty={!!state.data.total} />
          ))}
      </DataState>
      <CoursePagination
        page={page}
        next={state.data?.next}
        pending={state.loading}
        total={state.data?.total}
        onPage={value => {
          const next = new URLSearchParams(params);
          value > 1 ? next.set("page", String(value)) : next.delete("page");
          setParams(next);
        }}
      />
    </div>
  );
}
export function CourseLibrary({ embedded = false }: { embedded?: boolean }) {
  const [params, setParams] = useSearchParams(),
    page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`course-library:${page}`, () => courseServices.library(page));
  return (
    <div className="course-page course-library">
      {!embedded && (
        <PageHead
          variant="operational"
          title="My Learning"
          actions={
            <>
              <Link className="text-link" to="/learning">
                Explore Courses
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="text-link" to="/workspace/learning">
                Other Learning Activity
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </>
          }
        />
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (state.data.items.length ? (
            (
              [
                ["not-started", "Not Started"],
                ["in-progress", "In Progress"],
                ["completed", "Completed"],
                ["unavailable", "Unavailable History"]
              ] as const
            ).map(([status, heading]) => {
              const rows = state.data!.items.filter(row => row.status === status);
              return rows.length ? (
                <section className="course-library-group" key={status}>
                  <h2>{heading}</h2>
                  <div className="course-catalog-grid">
                    {rows.map(row => {
                      if (row.status === "unavailable")
                        return (
                          <article className="course-catalog-item" key={row.course.id}>
                            <CourseThumbnail courseId={row.course.id} />
                            <div>
                              <h3>{row.course.title}</h3>
                              {row.course.demo && <Badge>Sample</Badge>}
                              <p>{row.unavailableReason}</p>
                              {row.historicalCompletion && (
                                <p className="small">
                                  Completed Version {row.historicalCompletion.version}
                                </p>
                              )}
                              {row.orderId && (
                                <Link className="text-link" to="/workspace/billing">
                                  View Purchase History
                                </Link>
                              )}
                            </div>
                          </article>
                        );
                      return (
                        <article className="course-catalog-item" key={row.course.id}>
                          <CourseThumbnail
                            courseId={row.course.id}
                            fileId={row.course.thumbnailId}
                            difficulty={row.course.difficulty}
                            version={row.version}
                          />
                          <div>
                            <ul className="learning-pills" aria-label="Course status">
                              <li
                                data-tone={
                                  status === "in-progress"
                                    ? "info"
                                    : status === "completed"
                                      ? "success"
                                      : undefined
                                }
                              >
                                {heading}
                              </li>
                            </ul>
                            <h3>
                              <Link to={coursePath(row.course.id)}>{row.course.title}</Link>
                            </h3>
                            {row.course.demo && <Badge>Sample</Badge>}
                            {row.historicalCompletion && (
                              <p className="small">
                                Completed Version {row.historicalCompletion.version}
                              </p>
                            )}
                            {row.updatedAvailable && (
                              <p className="small">Updated Material Available</p>
                            )}
                            <Link
                              className="button small"
                              to={coursePath(row.course.id, {
                                lessonId: row.continueLessonId,
                                version: row.version
                              })}
                            >
                              {status === "not-started" ? "Start Learning" : "Continue"}
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ) : null;
            })
          ) : (
            <LearningEmpty title="No enrolled courses yet." />
          ))}
      </DataState>
      <CoursePagination
        page={page}
        next={state.data?.next}
        pending={state.loading}
        onPage={value => {
          const next = new URLSearchParams(params);
          value > 1 ? next.set("page", String(value)) : next.delete("page");
          setParams(next);
        }}
      />
    </div>
  );
}
