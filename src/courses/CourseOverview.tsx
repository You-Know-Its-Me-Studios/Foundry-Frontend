import { buttonVariants } from "@/components/ui/button";

import { useRef, useState } from "react";

import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";

import { useExpansion } from "../app/expansion";

import { usePerson } from "../app/state";

import { DataState, dollars, PurchaseButton } from "../components/ExpansionUI";

import { Badge, ErrorBox, Field } from "../components/ui";

import { PageFrame } from "../components/PageFrame";

import type { CourseOverview as Overview } from "../domain/courses";

import { ListingImageCarousel } from "../components/ListingImages";

import { courseFileUrl, courseServices } from "../services/courses";

import { CourseDownloads, CourseThumbnail, CourseVideo } from "./CourseMedia";

import { LearningInstruction as CourseInstruction } from "./LearningInstruction";

import { CourseStructure } from "./CourseStructure";

import { CourseReviews, CourseReportForm } from "./CourseReviews";

import { courseAuthoringTitle } from "./courseAuthoring";

import { CourseListingCard } from "./CourseListingCard";

import { coursePath, courseVersion, safeCourseReturn } from "./coursePaths";
import { InlineLoader, SectionLoader } from "../components/loading/Loaders";

import "./courses.css";

import "./courseLearner.css";
import "./course-authoring.css";

import "./foundry-learning.css";
import { profilePath } from "../domain/profile-path";
import { CourseGraduates, useCourseGraduates } from "../components/MarketTrust";
import { courseOverviewResource } from "../app/pageResources";

export function CourseOverview({ preview = false }: { preview?: boolean }) {
  const { courseId = "" } = useParams();
  useCourseGraduates(courseId, { enabled: !!courseId && !preview });
  return (
    <CourseOverviewContent key={`${courseId}:${preview}`} courseId={courseId} preview={preview} />
  );
}

function CourseOverviewContent({ courseId, preview }: { courseId: string; preview: boolean }) {
  const person = usePerson(),
    [params] = useSearchParams(),
    version = courseVersion(params),
    returnTo = params.get("returnTo"),
    listing = preview && params.get("listing") === "true";

  const overviewResource = courseOverviewResource(courseId, version, preview);
  const state = useExpansion(overviewResource.key, overviewResource.load);

  const data = state.data;

  return (
    <PageFrame className="course-page learning-course-overview">
      {preview ? (
        <CoursePreviewBar courseId={courseId} returnTo={returnTo} />
      ) : (
        <nav className="learning-course-breadcrumb" aria-label="Breadcrumb">
          <Link to="/learning">Courses</Link>
          <span>/</span>
          <span>{data?.details.title || "Course"}</span>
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
            {listing ? (
              <section className="course-listing-preview">
                <h1>Listing Preview</h1>
                <p className="muted">
                  This is how the current draft appears in the course directory.
                </p>
                <CourseListingCard
                  preview
                  returnTo={returnTo}
                  creator={data.creator}
                  course={{
                    ...data.course,
                    title: data.details.title,
                    summary: data.details.summary,
                    thumbnailId: data.details.thumbnailId,
                    difficulty: data.details.difficulty,
                    pricingMode: data.details.pricing.mode,
                    price: { amount: data.details.pricing.amount, currency: "usd" }
                  }}
                />
              </section>
            ) : (
              <>
                <header className="course-page-heading">
                  <div>
                    <h1>
                      {preview ? courseAuthoringTitle(data.details.title) : data.details.title}
                    </h1>
                    {data.course.demo && <Badge>Sample</Badge>}
                    <p>{data.details.summary}</p>
                    {data.creator && (
                      <p className="small">
                        By{" "}
                        <Link to={profilePath(data.creator)}>
                          {data.creator.name}
                        </Link>
                      </p>
                    )}
                  </div>
                  {!preview && person?.id === data.course.ownerId && (
                    <Link
                      className="button subtle"
                      to={`/workspace/courses/${encodeURIComponent(courseId)}`}
                    >
                      Manage Course
                    </Link>
                  )}
                </header>
                <div className="course-overview-grid">
                  <div className="course-overview-preview">
                    {data.details.imageIds?.length ? (
                      <ListingImageCarousel
                        title={data.details.title}
                        images={data.details.imageIds.map(id => ({
                          id,
                          src: courseFileUrl(courseId, id, data.version, preview)
                        }))}
                      />
                    ) : (
                      <CourseThumbnail
                        courseId={courseId}
                        fileId={data.details.thumbnailId}
                        difficulty={data.details.difficulty}
                        version={data.version}
                        preview={preview}
                      />
                    )}

                    {data.details.introVideoId && (
                      <section>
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
                  </div>
                  <aside className="course-overview-aside ink">
                    <CourseEnrollment
                      overview={data}
                      refresh={() => void state.refresh()}
                      returnTo={returnTo}
                    />

                    {(data.creator || !preview) && (
                      <footer className="course-overview-links">
                        {data.creator && (
                          <Link to={profilePath(data.creator)}>
                            View Creator
                          </Link>
                        )}
                        {!preview && <Link to="/terms">Purchase & Refund Terms</Link>}
                      </footer>
                    )}
                  </aside>
                </div>
                <div className="course-overview-main">
                  <section>
                    <h2>About This Course</h2>
                    <CourseInstruction text={data.details.description} />
                  </section>

                  <section>
                    <h2>Learning Outcomes</h2>
                    {data.details.outcomes.length ? (
                      <ul>
                        {data.details.outcomes.map((outcome, index) => (
                          <li key={index}>{outcome}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">No outcomes added yet.</p>
                    )}
                  </section>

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

                  <div className="learning-course-preparation">
                    {" "}
                    <section>
                      <h2>Before You Start</h2>
                      <dl className="course-facts">
                        <div>
                          <dt>Prerequisites</dt>
                          <dd>
                            {data.details.prerequisites ? (
                              <CourseInstruction text={data.details.prerequisites} />
                            ) : (
                              "None specified."
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Software & Tools</dt>
                          <dd>
                            {data.details.tools.length ? (
                              <ul>
                                {data.details.tools.map((tool, index) => (
                                  <li key={index}>
                                    {tool.name} {tool.version}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              "None specified."
                            )}
                          </dd>
                        </div>
                      </dl>
                    </section>{" "}
                    <section>
                      <h2>Code & Asset Reuse</h2>
                      <h3>{data.license.title}</h3>
                      <p className="preserve-lines">{data.license.text}</p>
                      {data.details.attribution && (
                        <>
                          <h3>Attribution</h3>
                          <CourseInstruction text={data.details.attribution} />
                        </>
                      )}
                    </section>
                  </div>

                  {data.details.buildOriented && (
                    <section>
                      <h2>Finished Result</h2>
                      <CourseInstruction text={data.details.finishedResult} />
                    </section>
                  )}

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

                  {!!data.details.aiUses.length && (
                    <section>
                      <h2>AI Involvement</h2>
                      <p>
                        {data.details.aiUses
                          .map(
                            use =>
                              ({
                                writing: "Writing",
                                narration: "Narration",
                                images: "Images",
                                code: "Code"
                              })[use]
                          )
                          .join(" · ")}
                      </p>
                    </section>
                  )}

                  {!preview && (
                    <details className="learning-course-version-tools">
                      <summary>Version {data.version} &amp; Update History</summary>
                      <CourseVersions
                        courseId={courseId}
                        selected={data.version}
                        entitled={data.entitled}
                        latest={data.course.publishedVersion}
                      />
                    </details>
                  )}
                </div>
              </>
            )}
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

export function CourseEnrollment({
  overview: data,
  refresh,
  returnTo
}: {
  overview: Overview;
  refresh: () => void;
  returnTo?: string | null;
}) {
  const person = usePerson(),
    location = useLocation(),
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
        className={buttonVariants()}
        to={coursePath(data.course.id, { lessonId: first.id, preview: true, returnTo })}
      >
        Preview First Lesson
      </Link>
    ) : null;

  const paid = data.course.pricingMode === "paid",
    price = data.course.purchaseAmount ?? data.course.price?.amount ?? 0;

  return (
    <section className="course-enrollment" aria-label="Course Access">
      <h2 className="learning-enrollment-price">
        {paid ? dollars(price) : "Free"}
        {paid && data.course.price && price < data.course.price.amount && (
          <>
            {" "}
            <s className="muted small">{dollars(data.course.price.amount)}</s>
          </>
        )}
      </h2>

      <p className="learning-enrollment-facts">
        {data.lessons.length} {data.lessons.length === 1 ? "lesson" : "lessons"}
        {data.assessments.some(item => item.kind === "test") && (
          <>
            {" "}
            · {data.assessments.filter(item => item.kind === "test").length}{" "}
            {data.assessments.filter(item => item.kind === "test").length === 1 ? "test" : "tests"}
          </>
        )}
      </p>

      <div className="actions">
        {data.enrolled ? (
          <Link
            className={buttonVariants()}
            to={coursePath(data.course.id, { lessonId: resume, version: data.version })}
          >
            {progress.data?.lastLessonId ? "Continue Learning" : "Start Learning"}
          </Link>
        ) : data.entitled && person?.id === data.course.ownerId ? (
          <Link
            className={buttonVariants({ variant: "outline" })}
            to={coursePath(data.course.id, { lessonId: first?.id, version: data.version })}
          >
            View Lessons
          </Link>
        ) : data.course.enrollmentsPaused || data.course.state !== "published" ? (
          <p>New enrollments are paused.</p>
        ) : paid && data.subscriptionIncluded && person ? (
          <button className={buttonVariants()} disabled={pending} onClick={() => void enroll()}>
            {pending ? "Enrolling…" : "Enroll with Your Membership"}
          </button>
        ) : paid ? (
          <PurchaseButton
            kind="course"
            targetId={data.course.id}
            title="Buy Course"
            className={buttonVariants()}
          />
        ) : person ? (
          <button className={buttonVariants()} disabled={pending} onClick={() => void enroll()}>
            {pending ? "Enrolling…" : "Enroll Free"}
          </button>
        ) : (
          <Link
            className={buttonVariants()}
            to={`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`}
          >
            Sign In to Enroll
          </Link>
        )}

        {!data.enrolled && first && (
          <Link
            className="text-link"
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
            Included with your Plus or Pro membership while your membership is active and this
            course remains in the partner catalog.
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
