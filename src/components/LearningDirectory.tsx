import { Fragment, type ReactNode } from "react";
import { ArrowRight, BookOpen } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { BrowseLink } from "./BrowseReturn";
import { dollars, label, recordPath } from "./ExpansionUI";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { SessionCard } from "./SessionCard";
import { mergeView, useRelatedData } from "../app/data";
import { useApp } from "../app/state";
import { CourseThumbnail, difficultyLabel } from "../courses/CourseMedia";
import { coursePath } from "../courses/coursePaths";
import type { LearningResource, LearningSession } from "../domain/expansion";
import { enumLabel } from "../domain/labels";
import { resourceTypeLabel } from "../domain/learning";
import { profilePath } from "../domain/profile-path";
import type { CourseCatalogueItem } from "../services/courses";
import "../courses/foundry-learning.css";

type Creator = { id: string; name: string; slug?: string };

function coursePriceText(course: CourseCatalogueItem): string {
  if (course.pricingMode === "paid" && course.price) {
    return dollars(course.purchaseAmount ?? course.price.amount);
  }
  return "Free";
}

function resourcePriceFull(resource: LearningResource): string {
  if (resource.access === "free") return "Free";
  if (resource.plusIncluded) {
    return `${resource.price.amount > 0 ? `${dollars(resource.price.amount)} · ` : ""}Included with paid memberships`;
  }
  return dollars(resource.price.amount);
}

/** One course as a large listing: the thumbnail shown whole beside the course's facts. */
function CourseListing({
  course,
  creator,
  bookmark,
  priority
}: {
  course: CourseCatalogueItem;
  creator?: Creator;
  bookmark: ReactNode;
  priority: boolean;
}) {
  const href = coursePath(course.id);
  const level = course.difficulty ? difficultyLabel(course.difficulty) : undefined;
  const price = coursePriceText(course);
  const onSale =
    course.pricingMode === "paid" &&
    course.price &&
    course.purchaseAmount !== undefined &&
    course.purchaseAmount < course.price.amount;
  const topics = (course.categories || []).map(enumLabel).filter(Boolean);
  const facts: [string, ReactNode][] = [
    ["Format", "Self-Paced Course"],
    ...(level ? [["Level", level] as [string, ReactNode]] : []),
    [
      "Price",
      <>
        {price}
        {onSale && course.price ? (
          <>
            {" "}
            <s>{dollars(course.price.amount)}</s>
          </>
        ) : null}
      </>
    ]
  ];
  return (
    <article className="learning-course">
      <BrowseLink className="learning-course-media" to={href} tabIndex={-1} aria-hidden="true">
        <CourseThumbnail
          browse
          courseId={course.id}
          fileId={course.thumbnailId}
          priority={priority}
        />
      </BrowseLink>
      <div className="learning-course-body">
        <p className="learning-course-format">Self-Paced Course</p>
        <h2 className="learning-course-title">
          <BrowseLink to={href}>{course.title}</BrowseLink>
        </h2>
        {course.summary && <p className="learning-course-summary">{course.summary}</p>}
        {creator && (
          <p className="learning-byline">
            by <Link to={profilePath(creator)}>{creator.name}</Link>
          </p>
        )}
        <ul className="learning-pills" aria-label="Course details">
          <li data-tone={price === "Free" ? "free" : undefined}>{price}</li>
          {level && <li>{level}</li>}
          <li>Self-Paced</li>
          {topics.slice(0, 6).map(topic => (
            <li key={topic}>{topic}</li>
          ))}
          {course.demo && <li data-tone="demo">Demo</li>}
        </ul>
        <dl className="learning-course-facts">
          {facts.map(([term, value]) => (
            <Fragment key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
        <div className="learning-course-actions">
          <BrowseLink className="button large" to={href}>
            View course
            <ArrowRight size={18} aria-hidden="true" />
          </BrowseLink>
          {bookmark}
        </div>
      </div>
    </article>
  );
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
    <ul className="learning-course-list" aria-label="Courses">
      {courses.map((course, index) => (
        <li key={course.id}>
          <CourseListing
            course={course}
            creator={creators.find(profile => profile.id === course.ownerId)}
            bookmark={renderBookmark(course)}
            priority={index < 2}
          />
        </li>
      ))}
    </ul>
  );
}

function ResourceRow({
  resource,
  author,
  priority
}: {
  resource: LearningResource;
  author?: Creator;
  priority: boolean;
}) {
  const href = recordPath("resources", resource.id);
  const tags = [...(resource.disciplines || []).map(enumLabel), ...(resource.tools || [])].filter(
    Boolean
  );
  return (
    <article className="learning-row">
      <BrowseLink className="learning-row-media" to={href} tabIndex={-1} aria-hidden="true">
        {resource.thumbnailMediaId || resource.thumbnail ? (
          <ResponsiveMedia
            mediaId={resource.thumbnailMediaId}
            media={resource.thumbnail}
            alt=""
            loading={priority ? "eager" : "lazy"}
            imageWidth={512}
            sizes="(max-width: 759px) 96px, 172px"
            retryable={false}
          />
        ) : (
          <BookOpen size={32} weight="thin" />
        )}
      </BrowseLink>
      <div className="learning-row-main">
        <ul className="learning-pills" aria-label="Resource details">
          <li>{resourceTypeLabel(resource.kind)}</li>
          {resource.difficulty && <li>{label(resource.difficulty)}</li>}
          {resource.demo && <li data-tone="demo">Demo</li>}
        </ul>
        <h2 className="learning-row-title">
          <BrowseLink to={href}>{resource.title}</BrowseLink>
        </h2>
        {resource.summary && <p className="learning-row-summary">{resource.summary}</p>}
        {tags.length > 0 && (
          <p className="learning-row-topics">
            <span className="sr-only">Topics and tools: </span>
            {tags.slice(0, 8).join(" · ")}
          </p>
        )}
        {resource.authorKind === "foundry" ? (
          <p className="learning-byline">by Foundry</p>
        ) : author ? (
          <p className="learning-byline">
            by <Link to={profilePath(author)}>{author.name}</Link>
          </p>
        ) : null}
      </div>
      <div className="learning-row-aside">
        <dl className="learning-row-facts">
          <div>
            <dt>Access</dt>
            <dd>{resourcePriceFull(resource)}</dd>
          </div>
          {resource.format && (
            <div>
              <dt>Format</dt>
              <dd>{label(resource.format)}</dd>
            </div>
          )}
        </dl>
        <div className="learning-row-actions">
          <BrowseLink className="text-link" to={href}>
            View resource
            <ArrowRight size={16} aria-hidden="true" />
          </BrowseLink>
        </div>
      </div>
    </article>
  );
}

export function ResourcesDirectory({ resources }: { resources: LearningResource[] }) {
  const { data: base } = useApp();
  // Authors the page has not loaded yet are read together, once for the whole list.
  const missing = [
    ...new Set(
      resources
        .filter(resource => resource.authorKind !== "foundry")
        .map(resource => resource.ownerId)
        .filter(id => !!id && !base.profiles.some(profile => profile.id === id))
    )
  ];
  const related = useRelatedData({ profileIds: missing.join(",") }, missing.length > 0);
  const data = mergeView(base, related.data);
  return (
    <ul className="learning-results" aria-label="Learning resources">
      {resources.map((resource, index) => (
        <li key={resource.id}>
          <ResourceRow
            resource={resource}
            author={data.profiles.find(profile => profile.id === resource.ownerId)}
            priority={index < 4}
          />
        </li>
      ))}
    </ul>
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
    <ul className="learning-results" aria-label={challenges ? "Challenges" : "Sessions"}>
      {sessions.map((session, index) => (
        <li key={session.id}>
          <SessionCard session={session} browse priority={index < 4} />
        </li>
      ))}
    </ul>
  );
}
