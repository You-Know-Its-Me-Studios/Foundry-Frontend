import { Fragment, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { BrowseLink } from "../components/BrowseReturn";
import { ArrowRight } from "@/components/icons";
import { dollars } from "../components/ExpansionUI";
import type { Course } from "../domain/courses";
import { CourseThumbnail, difficultyLabel } from "./CourseMedia";
import { coursePath } from "./coursePaths";
import { courseAuthoringTitle } from "./courseAuthoring";
import { profilePath } from "../domain/profile-path";
import "./foundry-learning.css";

/** A course as a compact card: thumbnail, title, then its price and level as pills. The editor's
 * live preview shows it while the course is being written. */
export function CourseListingCard({
  course,
  creator,
  action,
  preview = false,
  returnTo,
  priority = false,
  lessonCount
}: {
  course: Course;
  creator?: { id: string; name: string };
  action?: ReactNode;
  preview?: boolean;
  returnTo?: string | null;
  /** One of the first cards on screen: loads at once, ahead of other images. */
  priority?: boolean;
  /** Shown by the editor's live preview while lessons are being written. */
  lessonCount?: number;
}) {
  const href = coursePath(course.id, { preview, returnTo });
  const level = course.difficulty ? difficultyLabel(course.difficulty) : undefined;
  const paid = course.pricingMode === "paid" && !!course.price;
  const facts: [string, string][] = [
    ...(lessonCount !== undefined ? [["Lessons", String(lessonCount)] as [string, string]] : []),
    ["Format", "Self-Paced Course"]
  ];
  return (
    <article className="course-listing-card">
      <BrowseLink className="course-listing-card-media" to={href} tabIndex={-1} aria-hidden="true">
        <CourseThumbnail
          browse
          courseId={course.id}
          fileId={course.thumbnailId}
          preview={preview}
          priority={priority}
        />
      </BrowseLink>
      <h2 className="course-listing-card-title">
        <BrowseLink to={href}>{preview ? courseAuthoringTitle(course.title) : course.title}</BrowseLink>
      </h2>
      <ul className="learning-pills" aria-label="Course details">
        <li data-tone={paid ? undefined : "free"}>
          {paid && course.price ? (
            <>
              {dollars(course.purchaseAmount ?? course.price.amount)}
              {course.purchaseAmount !== undefined && course.purchaseAmount < course.price.amount && (
                <>
                  {" "}
                  <s>{dollars(course.price.amount)}</s>
                </>
              )}
            </>
          ) : (
            "Free"
          )}
        </li>
        {level && <li>{level}</li>}
        {course.demo && <li data-tone="demo">Demo</li>}
      </ul>
      {creator && (
        <p className="learning-byline">
          by <Link to={profilePath(creator)}>{creator.name}</Link>
        </p>
      )}
      {course.summary && <p className="course-listing-card-summary">{course.summary}</p>}
      <dl className="course-listing-card-facts">
        {facts.map(([term, value]) => (
          <Fragment key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </Fragment>
        ))}
      </dl>
      <div className="course-listing-card-actions">
        <BrowseLink className="text-link" to={href}>
          View course
          <ArrowRight size={16} aria-hidden="true" />
        </BrowseLink>
        {action}
      </div>
    </article>
  );
}
