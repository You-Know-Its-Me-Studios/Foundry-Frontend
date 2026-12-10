import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";

import { useExpansion } from "../app/expansion";

import { usePerson } from "../app/state";

import { DataState, dollars, PurchaseButton } from "../components/ExpansionUI";

import { Badge, ErrorBox, Field } from "../components/ui";

import { PageFrame } from "../components/PageFrame";
import { ShareButton } from "../components/ShareButton";

import type { CourseOverview as Overview } from "../domain/courses";

import { ListingImageCarousel } from "../components/ListingImages";
import { LightboxImage } from "../components/ImageLightbox";

import { courseFileUrl, courseServices } from "../services/courses";

import { CourseDownloads, CourseThumbnail, CourseVideo, difficultyLabel } from "./CourseMedia";

import { LearningInstruction as CourseInstruction } from "./LearningInstruction";

import { CourseStructure } from "./CourseStructure";

import { CourseReviews, CourseReportForm } from "./CourseReviews";

import { courseAuthoringTitle } from "./courseAuthoring";


import { coursePath, courseVersion, safeCourseReturn } from "./coursePaths";
import { request } from "../services/api";
import { InlineLoader, SectionLoader } from "../components/loading/Loaders";

import "./courses.css";

import "./courseLearner.css";
import "./course-authoring.css";

import "./foundry-learning.css";
import { profilePath } from "../domain/profile-path";
import { enumLabel } from "../domain/labels";
import { CompanionProducts, CourseGraduates, useCourseRelated } from "../components/MarketTrust";
import { courseOverviewResource } from "../app/pageResources";
import { ShareToAlloyAfterPublish } from "../components/ShareToAlloyModal";

export function CourseOverview({ preview = false }: { preview?: boolean }) {
  const { courseId = "" } = useParams();
  useCourseRelated(courseId, { enabled: !!courseId && !preview });
  return (
    <>
      <CourseOverviewContent key={`${courseId}:${preview}`} courseId={courseId} preview={preview} />
      {!preview && <ShareToAlloyAfterPublish />}
    </>
  );
}

function CourseOverviewContent({ courseId, preview }: { courseId: string; preview: boolean }) {
  const person = usePerson(),
    [params] = useSearchParams(),
    version = courseVersion(params),
    returnTo = params.get("returnTo");

  const overviewResource = courseOverviewResource(courseId, version, preview);
  const state = useExpansion(overviewResource.key, overviewResource.load);

  const data = state.data;

  return (
    <PageFrame className="course-page learning-course-overview">
      {preview ? (
        <CoursePreviewBar courseId={courseId} returnTo={returnTo} />
      ) : (
        <nav className="learning-course-breadcrumb detail-breadcrumb" aria-label="Breadcrumb">
          <Link to="/learning/courses">Courses</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{data?.details.title || "Course"}</span>
        </nav>
      )}

      <DataState
        variant="page"
        errorHeadingLevel={1}
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {data && (
          <>
                <header className="course-page-heading">
                  <div>
                    {!!data.details.categories.length && (
                      <ul className="learning-pills" aria-label="Course categories">
                        {data.details.categories.map(category => (
                          <li key={category}>{enumLabel(category)}</li>
                        ))}
                      </ul>
                    )}
                    <div className="page-head-title detail-title-row">
                      <h1>
                        {preview ? courseAuthoringTitle(data.details.title) : data.details.title}
                      </h1>
                      {!preview && data.course.state === "published" && (
                        <ShareButton
                          path={`/learning/courses/${encodeURIComponent(courseId)}`}
                          title={data.details.title}
                        />
                      )}
                    </div>
                    {data.course.demo && <Badge>Sample</Badge>}
                    {data.details.summary && (
                      <p className="course-overview-summary">{data.details.summary}</p>
                    )}
                    {data.creator && (
                      <p className="course-overview-byline">
                        by <Link to={profilePath(data.creator)}>{data.creator.name}</Link>
                      </p>
                    )}
                  </div>
                  {!preview && person?.id === data.course.ownerId && (
                    <Link
                      className="button subtle"
                      to={`/workspace/courses/${encodeURIComponent(courseId)}/edit`}
                    >
                      Manage Course
                    </Link>
                  )}
                </header>
                <div className="course-overview-grid detail-layout">
                  <div className="course-overview-main detail-main">
                    {/* The cover keeps its 16:9 frame, even on a draft without one. */}
                    <div className="course-overview-cover detail-media">
                      {data.details.imageIds?.length ? (
                        <ListingImageCarousel
                          title={data.details.title}
                          images={data.details.imageIds.map(id => ({
                            id,
                            src: courseFileUrl(courseId, id, data.version, preview)
                          }))}
                        />
                      ) : data.details.thumbnailId ? (
                        <LightboxImage
                          items={[{ src: courseFileUrl(courseId, data.details.thumbnailId, data.version, preview), alt: `${data.details.title} cover` }]}
                        >
                          {failed => (
                            <CourseThumbnail
                              courseId={courseId}
                              fileId={data.details.thumbnailId}
                              difficulty={data.details.difficulty}
                              version={data.version}
                              preview={preview}
                              onError={failed}
                            />
                          )}
                        </LightboxImage>
                      ) : (
                        <CourseThumbnail
                          courseId={courseId}
                          difficulty={data.details.difficulty}
                          version={data.version}
                          preview={preview}
                        />
                      )}
                    </div>
                    {data.details.introVideoId && (
                      <section className="course-overview-intro">
                        <h2>Introduction</h2>
                        <CourseVideo
                          courseId={courseId}
                          fileId={data.details.introVideoId}
                          version={data.version}
                          preview={preview}
                          label="Course Introduction"
                        />
                      </section>
                    )}
                    <section>
                      <h2>About This Course</h2>
                      <CourseInstruction text={data.details.description} />
                    </section>
                    {data.details.outcomes.length ? (
                      <section>
                        <h2>What You'll Learn</h2>
                        <ul>
                          {data.details.outcomes.map((outcome, index) => (
                            <li key={index}>{outcome}</li>
                          ))}
                        </ul>
                      </section>
                    ) : (
                      preview && (
                        <section>
                          <h2>What You'll Learn</h2>
                          <p className="muted">No outcomes added yet.</p>
                        </section>
                      )
                    )}
                    <section>
                      <h2>Lesson Outline</h2>
                      {data.lessons.length ? (
                        <CourseStructure data={data} returnTo={returnTo} overview />
                      ) : (
                        <p className="muted">No lessons added yet.</p>
                      )}
                    </section>
                    {!!data.materials?.downloadIds?.length && (
                      <CourseDownloads
                        courseId={courseId}
                        ids={data.materials.downloadIds}
                        version={data.version}
                        preview={preview}
                        title="Course Files"
                        includeVideos
                        names={data.materials.downloadNames}
                      />
                    )}
                    {(!!data.details.prerequisites || !!data.details.tools.length) && (
                      <section>
                        <h2>Before You Start</h2>
                        <dl className="course-facts">
                          {data.details.prerequisites && (
                            <>
                              <dt>Prerequisites</dt>
                              <dd>
                                <CourseInstruction text={data.details.prerequisites} />
                              </dd>
                            </>
                          )}
                          {!!data.details.tools.length && (
                            <>
                              <dt>Software & Tools</dt>
                              <dd>
                                <ul>
                                  {data.details.tools.map((tool, index) => (
                                    <li key={index}>
                                      {tool.name} {tool.version}
                                    </li>
                                  ))}
                                </ul>
                              </dd>
                            </>
                          )}
                        </dl>
                      </section>
                    )}
                    {data.details.buildOriented && (
                      <section>
                        <h2>Finished Result</h2>
                        <CourseInstruction text={data.details.finishedResult} />
                      </section>
                    )}
                    {!preview && <CompanionProducts courseId={courseId} />}
                    {!preview && <CourseGraduates courseId={courseId} />}
                    {data.materials?.validationInstruction && (
                      <section>
                        <h2>Validation & Recovery</h2>
                        <CourseInstruction text={data.materials.validationInstruction} />
                      </section>
                    )}
                    {!!data.exercises.some(exercise => exercise.feedback) && (
                      <section>
                        <h2>Exercise Feedback</h2>
                        <ul>
                          {data.exercises
                            .filter(exercise => exercise.feedback)
                            .map(exercise => {
                              const feedback = exercise.feedback;
                              if (!feedback) return null;
                              return (
                                <li key={exercise.id}>
                                  <strong>{exercise.title}</strong>: Response within{" "}
                                  {new Intl.NumberFormat().format(feedback.responseHours)}{" "}
                                  {feedback.responseHours === 1 ? "hour" : "hours"}.
                                  {feedback.maxRounds !== undefined && (
                                    <>
                                      {" "}
                                      Up to {feedback.maxRounds}{" "}
                                      {feedback.maxRounds === 1 ? "round" : "rounds"}.
                                    </>
                                  )}
                                </li>
                              );
                            })}
                        </ul>
                      </section>
                    )}
                    <section className="course-overview-license">
                      <h2>Code & Asset Reuse</h2>
                      <p>{data.license.title}</p>
                      <details>
                        <summary>View License Terms</summary>
                        <p className="preserve-lines">{data.license.text}</p>
                        {data.details.attribution && (
                          <>
                            <h3>Attribution</h3>
                            <CourseInstruction text={data.details.attribution} />
                          </>
                        )}
                      </details>
                    </section>
                  </div>
                  <aside className="course-overview-aside detail-aside" aria-label="Course Access">
                    <div className="course-overview-card detail-panel">
                      {preview && (
                        <>
                          <div className="course-buy-head">
                            <h2 className="learning-enrollment-price detail-price">
                              {data.details.pricing.mode === "paid"
                                ? dollars(data.details.pricing.amount)
                                : "Free"}
                            </h2>
                            <CourseAccessPills difficulty={data.details.difficulty} />
                          </div>
                          <CourseFacts overview={data} />
                          <button type="button" className="button" disabled>
                            Draft Preview
                          </button>
                        </>
                      )}
                      <CourseEnrollment
                        overview={data}
                        refresh={() => void state.refresh()}
                        returnTo={returnTo}
                        openOnEnroll
                        badge={<CourseAccessPills difficulty={data.details.difficulty} />}
                      />
                      <dl className="course-buy-specs">
                        <div>
                          <dt>AI Disclosure</dt>
                          <dd>
                            {[
                              ...(data.details.teachesAiWorkflow ? ["Teaches an AI Workflow"] : []),
                              ...data.details.aiUses.map(
                                use =>
                                  ({
                                    writing: "AI-Assisted Writing",
                                    narration: "AI-Assisted Narration",
                                    images: "AI-Assisted Images",
                                    code: "AI-Assisted Code"
                                  })[use]
                              )
                            ].join(" · ") || "No AI Used"}
                          </dd>
                        </div>
                      </dl>
                      {!preview && (
                        <footer className="course-overview-links">
                          <Link to="/terms">Purchase & Refund Terms</Link>
                        </footer>
                      )}
                    </div>
                    {!preview && (
                      <details className="learning-course-version-tools course-overview-card detail-panel">
                        <summary>Version {data.version} &amp; Update History</summary>
                        <CourseVersions
                          courseId={courseId}
                          selected={data.version}
                          entitled={data.entitled}
                          latest={data.course.publishedVersion}
                        />
                      </details>
                    )}
                  </aside>
                </div>
            {!preview && (
              <>
                <CourseReviews courseId={courseId} ownerId={data.course.ownerId} />
                <div className="course-secondary-actions">
                  <CourseReportForm courseId={courseId} />
                </div>
              </>
            )}
          </>
        )}
      </DataState>
    </PageFrame>
  );
}

export function CoursePreviewBar({
  courseId,
  returnTo
}: {
  courseId: string;
  returnTo?: string | null;
}) {
  const [narrow, setNarrow] = useState(false);

  return (
    <div className={`course-learner-preview${narrow ? " course-preview-narrow" : ""}`}>
      <p>
        <strong>Learner Preview</strong>{" "}
        <span className="muted">Working Draft · No learner progress is recorded</span>
      </p>
      <div className="actions">
        <button
          type="button"
          className="button subtle"
          aria-pressed={narrow}
          onClick={() => setNarrow(value => !value)}
        >
          {narrow ? "Desktop Width" : "Narrow Width"}
        </button>
        <Link
          className="button subtle"
          to={
            safeCourseReturn(courseId, returnTo) ||
            `/workspace/courses/${encodeURIComponent(courseId)}/edit?area=lessons`
          }
        >
          Back to Editor
        </Link>
      </div>
    </div>
  );
}

/** The course's format and level, shown under the price. */
function CourseAccessPills({ difficulty }: { difficulty?: Overview["details"]["difficulty"] }) {
  const level = difficultyLabel(difficulty);
  return (
    <ul className="learning-pills" aria-label="Course format">
      <li>Self-Paced</li>
      {level && <li>{level}</li>}
    </ul>
  );
}

/** Lesson and test counts, shown under the price. */
function CourseFacts({ overview: data }: { overview: Overview }) {
  const tests = data.assessments.filter(item => item.kind === "test").length;
  return (
    <p className="learning-enrollment-facts">
      {data.lessons.length} {data.lessons.length === 1 ? "lesson" : "lessons"}
      {tests > 0 && (
        <>
          {" "}
          · {tests} {tests === 1 ? "test" : "tests"}
        </>
      )}
    </p>
  );
}

export function CourseEnrollment({
  overview: data,
  refresh,
  returnTo,
  openOnEnroll = false,
  badge
}: {
  overview: Overview;
  refresh: () => void;
  returnTo?: string | null;
  /** Navigate straight into the first lesson after enrolling from the course overview. */
  openOnEnroll?: boolean;
  /** Shown beside the price. */
  badge?: ReactNode;
}) {
  const person = usePerson(),
    location = useLocation(),
    navigate = useNavigate(),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    busy = useRef(false);

  const progress = useExpansion(
    `course-enroll-progress:${data.course.id}:${data.version}:${data.enrolled}:${data.preview}`,
    () =>
      data.enrolled && !data.preview
        ? courseServices.progress(data.course.id, data.version)
        : Promise.resolve(undefined)
  );

  const first = data.lessons[0],
    resume = progress.data?.lastLessonId || first?.id;

  const enroll = async () => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    try {
      await courseServices.enroll(data.course.id);
      refresh();
      if (openOnEnroll && first) {
        navigate(coursePath(data.course.id, { lessonId: first.id, version: data.version }));
      }
    } catch (e) {
      setError(e instanceof Error ? e : new Error("Enrollment failed. Retry."));
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  if (data.preview)
    return first ? (
      <Link
        className="button"
        to={coursePath(data.course.id, { lessonId: first.id, preview: true, returnTo })}
      >
        Preview First Lesson
      </Link>
    ) : null;

  const paid = data.course.pricingMode === "paid",
    price = data.course.purchaseAmount ?? data.course.price?.amount ?? 0;

  return (
    <section className="course-enrollment" aria-label="Course Access">
      <div className="course-buy-head">
        <h2 className="learning-enrollment-price detail-price">
          {paid ? dollars(price) : "Free"}
          {paid && data.course.price && price < data.course.price.amount && (
            <>
              {" "}
              <s className="muted small">{dollars(data.course.price.amount)}</s>
            </>
          )}
        </h2>
        {badge}
      </div>

      <CourseFacts overview={data} />

      <CourseSeatTools
        courseId={data.course.id}
        paid={paid}
        enrolled={Boolean(data.enrolled)}
        personSignedIn={Boolean(person)}
        onClaimed={() => window.location.reload()}
      />

      <div className="actions">
        {data.enrolled ? (
          <Link
            className="button"
            to={coursePath(data.course.id, { lessonId: resume, version: data.version })}
          >
            {progress.data?.lastLessonId ? "Continue Learning" : "Start Learning"}
          </Link>
        ) : data.entitled && person?.id === data.course.ownerId ? (
          <Link
            className="button subtle"
            to={coursePath(data.course.id, { lessonId: first?.id, version: data.version })}
          >
            View Lessons
          </Link>
        ) : data.course.enrollmentsPaused || data.course.state !== "published" ? (
          <p>New enrollments are paused.</p>
        ) : paid && data.subscriptionIncluded && person ? (
          <button className="button" disabled={pending} onClick={() => void enroll()}>
            {pending ? "Enrolling…" : "Enroll with Your Membership"}
          </button>
        ) : paid ? (
          <PurchaseButton kind="course" targetId={data.course.id} title="Buy Course (1 Seat)" className="button" />
        ) : person ? (
          <button className="button" disabled={pending} onClick={() => void enroll()}>
            {pending ? "Enrolling…" : "Start Free Course"}
          </button>
        ) : (
          <Link
            className="button"
            to={`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`}
          >
            Sign In to Enroll
          </Link>
        )}

        {!data.enrolled && first && (
          <Link
            className="button subtle"
            to={coursePath(data.course.id, { lessonId: first.id, version: data.version })}
          >
            Read the Free Lesson
          </Link>
        )}
      </div>
      <ErrorBox error={error} />

      {paid &&
        (data.subscriptionIncluded ? (
          <p className="small muted">
            Included with an active Plus or Pro membership while this course is in the partner
            catalog.
          </p>
        ) : (
          <p className="small muted">One-time purchase · Includes future published updates</p>
        ))}
    </section>
  );
}

type CourseVersionProps = {
  courseId: string;
  selected: number;
  entitled: boolean;
  latest?: number;
  lessonId?: string;
  testId?: string;
};

export function CourseVersions(props: CourseVersionProps) {
  return <CourseVersionHistory key={props.courseId} {...props} />;
}

function CourseVersionHistory({
  courseId,
  selected,
  entitled,
  latest,
  lessonId,
  testId
}: CourseVersionProps) {
  const [historyOpen, setHistoryOpen] = useState(false),
    [choosing, setChoosing] = useState(false),
    [boundaries, setBoundaries] = useState<(number | undefined)[]>([undefined]);

  const before = boundaries[boundaries.length - 1];

  const state = useExpansion(
    `course-history:${courseId}:${before || "latest"}:${selected}`,
    () => courseServices.updates(courseId, before, selected),
    { enabled: historyOpen || choosing }
  );

  const [params, setParams] = useSearchParams(),
    navigate = useNavigate();

  const choices = [
    ...new Map(
      [
        ...(state.data?.selectedVersion ? [state.data.selectedVersion] : []),
        ...(state.data?.versions || [])
      ].map(item => [item.version, item])
    ).values()
  ];

  const pages = (
    <div className="pagination" aria-label="Course Update Pages">
      <button
        type="button"
        className="button subtle"
        disabled={state.loading || boundaries.length === 1}
        onClick={() => setBoundaries(previous => previous.slice(0, -1))}
      >
        Newer Updates
      </button>
      <button
        type="button"
        className="button subtle"
        disabled={state.loading || !state.data?.next}
        onClick={() => {
          const next = state.data?.next;
          if (next) setBoundaries(previous => [...previous, next]);
        }}
      >
        Older Updates
      </button>
    </div>
  );

  return (
    <div className="course-version-history">
      {entitled && Math.max(latest || 0, selected) > 1 && (
        <Field label="Course Version">
          <select
            value={selected}
            onFocus={() => setChoosing(true)}
            onBlur={() => setChoosing(false)}
            onPointerDown={() => setChoosing(true)}
            onChange={event => {
              const next = new URLSearchParams(params);
              next.set("version", event.target.value);
              if (lessonId || testId)
                navigate(coursePath(courseId, { version: Number(event.target.value) }));
              else setParams(next);
            }}
          >
            {!choices.some(item => item.version === selected) && (
              <option value={selected}>Version {selected}</option>
            )}
            {choices.map(item => (
              <option value={item.version} key={item.version}>
                Version {item.version}
              </option>
            ))}
          </select>
          {choosing && state.loading && (
            <p>
              <InlineLoader status label="Loading Versions…" />
            </p>
          )}
        </Field>
      )}

      <details onToggle={event => setHistoryOpen(event.currentTarget.open)}>
        <summary>Update History</summary>
        <ErrorBox error={state.error} />
        {state.error && (
          <button type="button" className="text-link" onClick={() => void state.refresh()}>
            Retry
          </button>
        )}
        {state.loading && <SectionLoader label="Loading Updates…" />}
        <ol className="course-update-list">
          {state.data?.versions.map(item => (
            <li key={item.version}>
              <strong>Version {item.version}</strong>{" "}
              <time dateTime={item.publishedAt}>
                {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
                  new Date(item.publishedAt)
                )}
              </time>
              <p>{item.updateMessage || "First Publication"}</p>
            </li>
          ))}
        </ol>
        {(state.data?.next || boundaries.length > 1) && pages}
      </details>
    </div>
  );
}

function CourseSeatTools({
  courseId,
  paid,
  enrolled,
  personSignedIn,
  onClaimed
}: {
  courseId: string;
  paid: boolean;
  enrolled: boolean;
  personSignedIn: boolean;
  onClaimed: () => void;
}) {
  const [params] = useSearchParams();
  const claimToken = params.get("claimSeat") || "";
  const [teamSeats, setTeamSeats] = useState(5);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState("");
  const [ownedSeats, setOwnedSeats] = useState<
    { id: string; token: string; seatIndex: number; status: string; claimedBy: { name: string } | null }[]
  >([]);

  useEffect(() => {
    if (!personSignedIn || !paid) return;
    request<{ items: typeof ownedSeats }>(`/courses/${encodeURIComponent(courseId)}/seats`)
      .then(res => setOwnedSeats(res.items || []))
      .catch(() => undefined);
  }, [courseId, paid, personSignedIn]);

  if (!paid && !claimToken) return null;

  return (
    <div className="form-stack" style={{ margin: "12px 0" }}>
      {claimToken && !enrolled && (
        <div className="info-box form-stack">
          <p>
            <strong>Team Course Seat Invitation</strong> · Claim your prepaid team seat to start
            learning immediately.
          </p>
          {claimError && <p className="error-box">{claimError}</p>}
          {personSignedIn ? (
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={claiming}
                onClick={async () => {
                  setClaiming(true);
                  setClaimError("");
                  try {
                    await request(`/courses/seats/${encodeURIComponent(claimToken)}/claim`, "POST", {});
                    onClaimed();
                  } catch (err) {
                    setClaimError(err instanceof Error ? err.message : "Could not claim seat.");
                  } finally {
                    setClaiming(false);
                  }
                }}
              >
                {claiming ? "Claiming Seat…" : "Claim Prepaid Seat"}
              </button>
            </div>
          ) : (
            <Link
              className="button"
              to={`/sign-in?next=${encodeURIComponent(`/learning/courses/${courseId}?claimSeat=${claimToken}`)}`}
            >
              Sign In to Claim Seat
            </Link>
          )}
        </div>
      )}

      {paid && (
        <details className="panel" style={{ padding: 12 }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            Buy Multi-Seat Team Access (2 to 100 Seats)
          </summary>
          <div className="form-stack" style={{ marginTop: 10 }}>
            <p className="small muted">
              Purchase seats for your studio or classroom in one invoice, then share 1-click seat
              claim links with your team.
            </p>
            <div className="actions" style={{ alignItems: "flex-end" }}>
              <Field label="Team Seats">
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={teamSeats}
                  style={{ width: 110 }}
                  onChange={e => setTeamSeats(Math.max(2, Math.min(100, Number(e.target.value) || 2)))}
                />
              </Field>
              <PurchaseButton
                kind="course"
                targetId={courseId}
                seats={teamSeats}
                title={`Buy ${teamSeats} Team Seats`}
                className="button subtle"
              />
            </div>
          </div>
        </details>
      )}

      {ownedSeats.length > 0 && (
        <details className="panel" style={{ padding: 12 }} open>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            Purchased Team Seat Claim Links ({ownedSeats.filter(s => s.status === "available").length} available of {ownedSeats.length})
          </summary>
          <div className="form-stack" style={{ marginTop: 10 }}>
            {ownedSeats.map(seat => {
              const url = `${window.location.origin}/learning/courses/${encodeURIComponent(courseId)}?claimSeat=${encodeURIComponent(seat.token)}`;
              return (
                <div key={seat.id} className="actions" style={{ justifyContent: "space-between" }}>
                  <span className="small">
                    <strong>Seat #{seat.seatIndex}</strong> ·{" "}
                    {seat.status === "claimed"
                      ? `Claimed by ${seat.claimedBy?.name || "member"}`
                      : seat.status === "revoked"
                        ? "Revoked"
                        : "Ready to share"}
                  </span>
                  {seat.status === "available" && (
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => void navigator.clipboard.writeText(url)}
                    >
                      Copy Claim Link
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}
