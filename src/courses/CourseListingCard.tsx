import type { ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  BrowseCardAside,
  BrowseCardMain,
  BrowseCardTitle,
  BrowseFacts,
  BrowseMedia
} from "../components/browse/BrowseCard";
import { BrowseLink } from "../components/BrowseReturn";
import { ArrowRight } from "@/components/icons";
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
      <BrowseCardMain>
        <BrowseCardTitle
          to={href}
          title={preview ? courseAuthoringTitle(course.title) : course.title}
          stretch={false}
        />
        {creator && (
          <p className="browse-card-secondary">
            <Link className="course-card-creator" to={profilePath(creator)}>
              {creator.name}
            </Link>
          </p>
        )}
        <p className="browse-card-description">{course.summary}</p>
      </BrowseCardMain>
      <BrowseCardAside>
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
        <BrowseFacts
          facts={[
            !!course.difficulty && ["Level", difficultyLabel(course.difficulty)],
            lessonCount !== undefined && ["Lessons", String(lessonCount)],
            ["Format", "Self-Paced Course"]
          ]}
        />
        <div className="browse-card-actions">
          <BrowseLink className="text-link" to={href}>
            View course
            <ArrowRight size={16} aria-hidden="true" />
          </BrowseLink>
          {action}
        </div>
      </BrowseCardAside>
    </article>
  );
}
