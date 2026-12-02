import type { ReactNode } from "react";
import { ArrowRight, BookOpen, CalendarBlank, UsersThree } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { BrowseLink } from "./BrowseReturn";
import { dollars, label, recordPath } from "./ExpansionUI";
import { listingImageIds } from "./ListingImages";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { SplitDirectory } from "./SplitDirectory";
import { DateLabel, useViewerTimeZone } from "./ui";
import { mergeView, useRelatedData } from "../app/data";
import { useApp } from "../app/state";
import { CourseThumbnail, difficultyLabel } from "../courses/CourseMedia";
import { coursePath } from "../courses/coursePaths";
import type {
  LearningChallenge,
  LearningResource,
  LearningSession,
  MemberSession
} from "../domain/expansion";
import { enumLabel } from "../domain/labels";
import { resourceTypeLabel } from "../domain/learning";
import { profilePath } from "../domain/profile-path";
import type { CourseCatalogueItem } from "../services/courses";
import { sprintPath, type Sprint } from "../services/sprints";

type Creator = { id: string; name: string; slug?: string };

function coursePriceText(course: CourseCatalogueItem): string {
  if (course.pricingMode === "paid" && course.price) {
    return dollars(course.purchaseAmount ?? course.price.amount);
  }
  return "Free";
}

function resourcePriceShort(resource: LearningResource): string {
  if (resource.access === "free") return "Free";
  if (resource.plusIncluded && resource.price.amount === 0) return "Plus";
  return dollars(resource.price.amount);
}

function resourcePriceFull(resource: LearningResource): string {
  if (resource.access === "free") return "Free";
  if (resource.plusIncluded) {
    return `${resource.price.amount > 0 ? `${dollars(resource.price.amount)} · ` : ""}Included With Plus and Pro`;
  }
  return dollars(resource.price.amount);
}

export function CoursesDirectory({
  courses,
  creators,
  renderBookmark
}: {
  courses: CourseCatalogueItem[];
  creators: Creator[];
  renderBookmark: (course: CourseCatalogueItem) => ReactNode;
}) {
  return (
    <SplitDirectory
      items={courses}
      listLabel="Courses"
      detailLabel="Selected course details"
      modalTitle={course => course.title}
      renderRow={(course, { index }) => {
        const creator = creators.find(profile => profile.id === course.ownerId);
        const level = course.difficulty ? difficultyLabel(course.difficulty) : "";
        const subtitle = [creator?.name, level || "Self-Paced Course"].filter(Boolean).join(" · ");
        return (
          <>
            <span className="split-row-thumb" aria-hidden="true">
              <CourseThumbnail
                browse
                courseId={course.id}
                fileId={course.thumbnailId}
                priority={index < 4}
              />
            </span>
            <span className="split-row-body">
              <span className="split-row-title-line">
                <span className="split-row-name">{course.title}</span>
                {course.demo && <span className="split-row-badge">Demo</span>}
              </span>
              {subtitle && <span className="split-row-sub">{subtitle}</span>}
            </span>
            <span className="split-row-aside">
              <span className="split-row-price">{coursePriceText(course)}</span>
            </span>
          </>
        );
      }}
      renderPreview={(course, { inModal }) => {
        const href = coursePath(course.id);
        const creator = creators.find(profile => profile.id === course.ownerId);
        const onSale =
          course.pricingMode === "paid" &&
          course.price &&
          course.purchaseAmount !== undefined &&
          course.purchaseAmount < course.price.amount;
        const topics = (course.categories || []).map(enumLabel).filter(Boolean);

        return (
          <article
            key={course.id}
            className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
            aria-label={`${course.title} preview`}
          >
            {course.thumbnailId && (
              <BrowseLink
                className="split-preview-banner"
                to={href}
                tabIndex={-1}
                aria-hidden="true"
              >
                <CourseThumbnail browse courseId={course.id} fileId={course.thumbnailId} priority />
              </BrowseLink>
            )}

            <div className="split-preview-head">
              <div className="split-preview-identity">
                {!inModal && (
                  <h2 className="split-preview-name">
                    <BrowseLink to={href}>{course.title}</BrowseLink>
                  </h2>
                )}
                {(creator || course.demo) && (
                  <div className="split-preview-submeta">
                    {creator && <Link to={profilePath(creator)}>{creator.name}</Link>}
                    {course.demo && <span className="split-preview-sample">Demo</span>}
                  </div>
                )}
              </div>
              <div className="split-preview-utility">{renderBookmark(course)}</div>
            </div>

            <div className="split-preview-meta" aria-label="Course details">
              <strong className="split-preview-price">
                {coursePriceText(course)}
                {onSale && course.price ? (
                  <>
                    {" "}
                    <s>{dollars(course.price.amount)}</s>
                  </>
                ) : null}
              </strong>
              {course.difficulty && (
                <span className="split-preview-fact">{difficultyLabel(course.difficulty)}</span>
              )}
              <span className="split-preview-fact">Self-Paced Course</span>
            </div>

            {course.summary && (
              <section className="split-preview-section">
                <h3>Overview</h3>
                <p className="split-preview-body">{course.summary}</p>
              </section>
            )}

            {topics.length > 0 && (
              <section className="split-preview-section">
                <h3>Topics</h3>
                <ul className="split-preview-chips split-preview-chips-muted" aria-label="Topics">
                  {topics.slice(0, 6).map(topic => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </section>
            )}

            <div className="split-preview-actions">
              <BrowseLink className="button" to={href}>
                View Course
                <ArrowRight size={16} />
              </BrowseLink>
            </div>
          </article>
        );
      }}
    />
  );
}

function ResourcePreviewCard({
  resource,
  inModal = false
}: {
  resource: LearningResource;
  inModal?: boolean;
}) {
  const { data: base } = useApp();
  const related = useRelatedData(
    { profileIds: resource.ownerId },
    !base.profiles.some(person => person.id === resource.ownerId)
  );
  const data = mergeView(base, related.data);
  const author = data.profiles.find(profile => profile.id === resource.ownerId);
  const href = recordPath("resources", resource.id);
  const tags = [
    ...(resource.disciplines || []).map(enumLabel),
    ...(resource.tools || [])
  ].filter(Boolean);

  return (
    <article
      className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
      aria-label={`${resource.title} preview`}
    >
      {(resource.thumbnailMediaId || resource.thumbnail) && (
        <BrowseLink className="split-preview-banner" to={href} tabIndex={-1} aria-hidden="true">
          <ResponsiveMedia
            mediaId={resource.thumbnailMediaId}
            media={resource.thumbnail}
            alt=""
            loading="eager"
            imageWidth={768}
            sizes="(max-width: 859px) 92vw, 560px"
            retryable={false}
          />
        </BrowseLink>
      )}

      <div className="split-preview-head">
        <div className="split-preview-identity">
          {!inModal && (
            <h2 className="split-preview-name">
              <BrowseLink to={href}>{resource.title}</BrowseLink>
            </h2>
          )}
          <div className="split-preview-submeta">
            {resource.authorKind === "foundry" ? (
              <span>Foundry</span>
            ) : author ? (
              <Link to={profilePath(author)}>{author.name}</Link>
            ) : null}
            {resource.demo && <span className="split-preview-sample">Demo</span>}
          </div>
        </div>
      </div>

      <div className="split-preview-meta" aria-label="Resource details">
        <strong className="split-preview-price">{resourcePriceFull(resource)}</strong>
        <span className="split-preview-fact">{resourceTypeLabel(resource.kind)}</span>
        <span className="split-preview-fact">{label(resource.difficulty)}</span>
        <span className="split-preview-fact">{label(resource.format)}</span>
      </div>

      {resource.summary && (
        <section className="split-preview-section">
          <h3>Overview</h3>
          <p className="split-preview-body">{resource.summary}</p>
        </section>
      )}

      {tags.length > 0 && (
        <section className="split-preview-section">
          <h3>Topics &amp; Tools</h3>
          <ul className="split-preview-chips split-preview-chips-muted" aria-label="Topics and tools">
            {tags.slice(0, 8).map(tag => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="split-preview-actions">
        <BrowseLink className="button" to={href}>
          Open Resource
          <ArrowRight size={16} />
        </BrowseLink>
      </div>
    </article>
  );
}

export function ResourcesDirectory({ resources }: { resources: LearningResource[] }) {
  return (
    <SplitDirectory
      items={resources}
      listLabel="Learning resources"
      detailLabel="Selected resource details"
      modalTitle={resource => resource.title}
      renderRow={(resource, { index }) => {
        const subtitle = [resourceTypeLabel(resource.kind), label(resource.difficulty)]
          .filter(Boolean)
          .join(" · ");
        return (
          <>
            <span className="split-row-thumb" aria-hidden="true">
              {resource.thumbnailMediaId || resource.thumbnail ? (
                <ResponsiveMedia
                  mediaId={resource.thumbnailMediaId}
                  media={resource.thumbnail}
                  alt=""
                  loading={index < 4 ? "eager" : "lazy"}
                  imageWidth={128}
                  sizes="44px"
                  retryable={false}
                />
              ) : (
                <BookOpen size={20} weight="thin" />
              )}
            </span>
            <span className="split-row-body">
              <span className="split-row-title-line">
                <span className="split-row-name">{resource.title}</span>
                {resource.demo && <span className="split-row-badge">Demo</span>}
              </span>
              {subtitle && <span className="split-row-sub">{subtitle}</span>}
            </span>
            <span className="split-row-aside">
              <span className="split-row-price">{resourcePriceShort(resource)}</span>
            </span>
          </>
        );
      }}
      renderPreview={(resource, { inModal }) => (
        <ResourcePreviewCard key={resource.id} resource={resource} inModal={inModal} />
      )}
    />
  );
}

function SessionRow({ session, priority }: { session: LearningSession; priority: boolean }) {
  const timeZone = useViewerTimeZone();
  const isChallenge = session.kind === "challenge";
  const mediaId = listingImageIds(session)[0];
  const media = session.images?.find(image => image.id === mediaId);

  if (isChallenge) {
    const challenge = session as LearningChallenge;
    const price = challenge.access === "free" ? "Free" : dollars(challenge.price.amount);
    return (
      <>
        <span className="split-row-thumb" aria-hidden="true">
          {mediaId ? (
            <ResponsiveMedia
              mediaId={mediaId}
              media={media}
              alt=""
              loading={priority ? "eager" : "lazy"}
              imageWidth={128}
              sizes="44px"
              retryable={false}
            />
          ) : (
            <BookOpen size={20} weight="thin" />
          )}
        </span>
        <span className="split-row-body">
          <span className="split-row-title-line">
            <span className="split-row-name">{challenge.title}</span>
            {challenge.demo && <span className="split-row-badge">Demo</span>}
          </span>
          <span className="split-row-sub">Challenge</span>
        </span>
        <span className="split-row-aside">
          <span className="split-row-price">{price}</span>
        </span>
      </>
    );
  }

  const timed = session as MemberSession;
  const date = new Date(timed.startsAt);
  const hasDate = Number.isFinite(date.getTime());
  const subtitle = [
    label(timed.kind),
    hasDate
      ? date.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone
        })
      : ""
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <span className="split-row-thumb" aria-hidden="true">
        {mediaId ? (
          <ResponsiveMedia
            mediaId={mediaId}
            media={media}
            alt=""
            loading={priority ? "eager" : "lazy"}
            imageWidth={128}
            sizes="44px"
            retryable={false}
          />
        ) : hasDate ? (
          <span className="split-row-date-badge">
            <strong>{date.toLocaleDateString("en-US", { day: "numeric", timeZone })}</strong>
            <span>{date.toLocaleDateString("en-US", { month: "short", timeZone })}</span>
          </span>
        ) : (
          <CalendarBlank size={20} weight="thin" />
        )}
      </span>
      <span className="split-row-body">
        <span className="split-row-title-line">
          <span className="split-row-name">{timed.title}</span>
          {timed.demo && <span className="split-row-badge">Demo</span>}
        </span>
        {subtitle && <span className="split-row-sub">{subtitle}</span>}
      </span>
      <span className="split-row-aside">
        <span className="split-row-price">
          {timed.price.amount ? dollars(timed.price.amount) : "Free"}
        </span>
      </span>
    </>
  );
}

function SessionPreviewCard({
  session,
  inModal = false
}: {
  session: LearningSession;
  inModal?: boolean;
}) {
  const { data } = useApp();
  const timeZone = useViewerTimeZone();
  const creator = data.profiles.find(profile => profile.id === session.ownerId);
  const isChallenge = session.kind === "challenge";
  const href = isChallenge
    ? recordPath("sessions", session.id, "challenge")
    : recordPath("sessions", session.id);
  const mediaId = listingImageIds(session)[0];
  const media = session.images?.find(image => image.id === mediaId);

  const price = isChallenge
    ? session.access === "free"
      ? "Free"
      : `${dollars(session.price.amount)} · One-Time Purchase`
    : session.price.amount
      ? dollars(session.price.amount)
      : "Free";

  const date = !isChallenge ? new Date(session.startsAt) : undefined;
  const hasDate = Boolean(date && Number.isFinite(date.getTime()));

  return (
    <article
      className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
      aria-label={`${session.title} preview`}
    >
      {mediaId && (
        <BrowseLink className="split-preview-banner" to={href} tabIndex={-1} aria-hidden="true">
          <ResponsiveMedia
            mediaId={mediaId}
            media={media}
            alt=""
            loading="eager"
            imageWidth={768}
            sizes="(max-width: 859px) 92vw, 560px"
            retryable={false}
          />
        </BrowseLink>
      )}

      <div className="split-preview-head">
        <div className="split-preview-identity">
          {!inModal && (
            <h2 className="split-preview-name">
              <BrowseLink to={href}>{session.title}</BrowseLink>
            </h2>
          )}
          {(creator || session.demo) && (
            <div className="split-preview-submeta">
              {creator && <Link to={profilePath(creator)}>{creator.name}</Link>}
              {session.demo && <span className="split-preview-sample">Demo</span>}
            </div>
          )}
        </div>
      </div>

      <div className="split-preview-meta" aria-label={isChallenge ? "Challenge details" : "Session details"}>
        <strong className="split-preview-price">{price}</strong>
        <span className="split-preview-fact">{isChallenge ? "Challenge" : label(session.kind)}</span>
        {hasDate && date && (
          <span className="split-preview-fact">
            <CalendarBlank size={14} />
            {date.toLocaleString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZoneName: "short",
              timeZone
            })}
          </span>
        )}
      </div>

      {session.summary && (
        <section className="split-preview-section">
          <h3>Overview</h3>
          <p className="split-preview-body">{session.summary}</p>
        </section>
      )}

      <div className="split-preview-actions">
        <BrowseLink className="button" to={href}>
          {isChallenge ? "View Challenge" : "View Session"}
          <ArrowRight size={16} />
        </BrowseLink>
      </div>
    </article>
  );
}

export function SessionsDirectory({
  sessions,
  challenges = false
}: {
  sessions: LearningSession[];
  challenges?: boolean;
}) {
  return (
    <SplitDirectory
      items={sessions}
      listLabel={challenges ? "Challenges" : "Sessions"}
      detailLabel={challenges ? "Selected challenge details" : "Selected session details"}
      modalTitle={session => session.title}
      renderRow={(session, { index }) => <SessionRow session={session} priority={index < 4} />}
      renderPreview={(session, { inModal }) => (
        <SessionPreviewCard key={session.id} session={session} inModal={inModal} />
      )}
    />
  );
}

const SPRINT_PHASE_LABEL: Record<Sprint["phase"], string> = {
  upcoming: "Upcoming",
  running: "Running Now",
  ended: "Ended"
};

function sprintTone(sprint: Sprint): string | undefined {
  if (sprint.state === "draft") return undefined;
  if (sprint.phase === "running") return "open";
  if (sprint.phase === "upcoming") return "limited";
  return undefined;
}

function SprintRow({ sprint }: { sprint: Sprint }) {
  const timeZone = useViewerTimeZone();
  const status = sprint.state === "draft" ? "Draft" : SPRINT_PHASE_LABEL[sprint.phase];
  const date = new Date(sprint.startsAt);
  const hasDate = Number.isFinite(date.getTime());
  return (
    <>
      <span className="split-row-thumb" aria-hidden="true">
        {hasDate ? (
          <span className="split-row-date-badge">
            <strong>{date.toLocaleDateString("en-US", { day: "numeric", timeZone })}</strong>
            <span>{date.toLocaleDateString("en-US", { month: "short", timeZone })}</span>
          </span>
        ) : (
          <CalendarBlank size={20} weight="thin" />
        )}
      </span>
      <span className="split-row-body">
        <span className="split-row-title-line">
          <span className="split-row-name">{sprint.title}</span>
        </span>
        <span className="split-row-sub">Teams of up to {sprint.teamSize}</span>
      </span>
      <span className="split-row-aside">
        <span className="split-row-status" data-tone={sprintTone(sprint)}>
          <span className="split-row-status-dot" aria-hidden="true" />
          <span className="split-row-status-text">{status}</span>
        </span>
      </span>
    </>
  );
}

export function SprintsDirectory({ sprints }: { sprints: Sprint[] }) {
  return (
    <SplitDirectory
      items={sprints}
      listLabel="Sprints"
      detailLabel="Selected sprint details"
      modalTitle={sprint => sprint.title}
      renderRow={sprint => <SprintRow sprint={sprint} />}
      renderPreview={(sprint, { inModal }) => {
        const href = sprintPath(sprint.slug);
        const status = sprint.state === "draft" ? "Draft" : SPRINT_PHASE_LABEL[sprint.phase];
        return (
          <article
            key={sprint.id}
            className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
            aria-label={`${sprint.title} preview`}
          >
            <div className="split-preview-head">
              <div className="split-preview-identity">
                {!inModal && (
                  <h2 className="split-preview-name">
                    <Link to={href}>{sprint.title}</Link>
                  </h2>
                )}
                {sprint.theme && <p className="split-preview-headline">Theme: {sprint.theme}</p>}
              </div>
            </div>

            <div className="split-preview-meta" aria-label="Sprint schedule and team size">
              <span className="split-preview-status" data-tone={sprintTone(sprint)}>
                {status}
              </span>
              <span className="split-preview-fact">
                <UsersThree size={14} />
                Teams of up to {sprint.teamSize}
              </span>
              <span className="split-preview-fact">
                <CalendarBlank size={14} />
                <DateLabel value={sprint.startsAt} /> to <DateLabel value={sprint.endsAt} />
              </span>
            </div>

            {sprint.summary && (
              <section className="split-preview-section">
                <h3>Overview</h3>
                <p className="split-preview-body">{sprint.summary}</p>
              </section>
            )}

            {sprint.roles.length > 0 && (
              <section className="split-preview-section">
                <h3>Roles</h3>
                <ul className="split-preview-chips split-preview-chips-muted" aria-label="Roles">
                  {sprint.roles.map(role => (
                    <li key={role}>{role}</li>
                  ))}
                </ul>
              </section>
            )}

            <div className="split-preview-actions">
              <Link className="button" to={href}>
                View Sprint
                <ArrowRight size={16} />
              </Link>
            </div>
          </article>
        );
      }}
    />
  );
}
