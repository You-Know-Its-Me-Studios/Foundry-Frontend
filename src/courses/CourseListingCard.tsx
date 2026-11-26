import type { ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { BrowseMedia, BrowseCardTitle, BrowseMetadata } from "../components/browse/BrowseCard";
import { dollars } from "../components/ExpansionUI";
import type { Course } from "../domain/courses";
import { CourseThumbnail, difficultyLabel } from "./CourseMedia";
import { coursePath } from "./coursePaths";
import { courseAuthoringTitle } from "./courseAuthoring";
import { profilePath } from "../domain/profile-path";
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
  return (
    <article className="browse-card">
      <BrowseMedia to={href} badge={course.demo ? "Demo" : undefined}>
        <CourseThumbnail
          browse
          courseId={course.id}
          fileId={course.thumbnailId}
          preview={preview}
          priority={priority}
        />
      </BrowseMedia>
      <BrowseCardTitle
        to={href}
        title={preview ? courseAuthoringTitle(course.title) : course.title}
        action={action}
        stretch={!preview}
      />
      <strong className="browse-card-price">
        {course.pricingMode === "paid" && course.price ? (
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
      </strong>
      <p className="browse-card-description">{course.summary}</p>
      <BrowseMetadata>
        {course.difficulty && <span>{difficultyLabel(course.difficulty)}</span>}
        {lessonCount !== undefined && (
          <span>
            {lessonCount} {lessonCount === 1 ? "Lesson" : "Lessons"}
          </span>
        )}
        <span>Self-Paced Course</span>
        {creator && (
          <Link className="course-card-creator" to={profilePath(creator)}>
            {creator.name}
          </Link>
        )}
      </BrowseMetadata>
    </article>
  );
}
