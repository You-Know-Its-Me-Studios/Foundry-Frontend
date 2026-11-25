import { Link } from "../components/ApplicationNavigation";
import { CheckCircle, Circle, LockSimple, Exam } from "@phosphor-icons/react";
import {
  LESSON_KIND_LABELS,
  lessonKind,
  type CourseOverview,
  type CourseProgress
} from "../domain/courses";
import { coursePath } from "./coursePaths";
import { LessonKindIcon } from "./LessonKindIcon";

type OutlineItem = {
  id: string;
  kind: "section" | "lesson" | "assessment";
  title: string;
  sectionId?: string;
};
/** Keep the saved sequence intact; grouping must never change the public sample. */
export function learnerOutline(data: CourseOverview): OutlineItem[] {
  const entries: OutlineItem[] = [
    ...data.details.sections.map(section => ({ ...section, kind: "section" as const })),
    ...data.lessons.map(lesson => ({ ...lesson, kind: "lesson" as const })),
    ...data.assessments
      .filter(item => !item.embeddedInLessonIds?.length)
      .map(item => ({
        id: item.id,
        title: item.title,
        sectionId: item.sectionId,
        kind: "assessment" as const
      }))
  ];
  const order = [
    ...new Set([
      ...(data.details.outlineOrder || []),
      ...data.lessons.map(item => item.id),
      ...entries.map(item => item.id)
    ])
  ];
  const byId = new Map(entries.map(item => [item.id, item]));
  return order.flatMap(id => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

export function CourseStructure({
  data,
  lessonId,
  testId,
  progress,
  returnTo,
  overview = false
}: {
  data: CourseOverview;
  lessonId?: string;
  testId?: string;
  progress?: CourseProgress;
  returnTo?: string | null;
  overview?: boolean;
}) {
  return (
    <div className={overview ? "learning-course-outline" : "learning-reader-outline"}>
      <ol className="learning-outline-items">
        {learnerOutline(data).map(item => {
          if (item.kind === "section")
            return (
              <li key={item.id} className="learning-outline-section">
                <h3>{item.title || "Untitled Section"}</h3>
              </li>
            );
          const lesson = item.kind === "lesson",
            assessment = !lesson ? data.assessments.find(value => value.id === item.id) : undefined,
            unit = lessonKind(data.lessons.find(value => value.id === item.id) || {});
          const locked = !data.entitled && (!lesson || data.lessons[0]?.id !== item.id);
          const complete = lesson
            ? progress?.lessonIds.includes(item.id)
            : progress?.passedTestIds.includes(item.id);
          const selected = lesson ? lessonId === item.id : testId === item.id;
          const href = coursePath(data.course.id, {
            ...(lesson ? { lessonId: item.id } : { testId: item.id }),
            version: data.version,
            preview: data.preview,
            returnTo
          });
          return (
            <li key={item.id} data-section={item.sectionId || undefined}>
              <Link to={href} aria-current={selected ? "page" : undefined}>
                {complete ? (
                  <CheckCircle size={17} aria-label="Complete" />
                ) : locked ? (
                  <LockSimple size={16} aria-label="Enrollment required" />
                ) : !lesson ? (
                  <Exam size={17} aria-hidden="true" />
                ) : overview || unit !== "lesson" ? (
                  <LessonKindIcon kind={unit} size={overview ? 20 : 16} />
                ) : (
                  <Circle size={15} aria-hidden="true" />
                )}
                <span>
                  {lesson ? `${data.lessons.findIndex(value => value.id === item.id) + 1}. ` : ""}
                  {item.title ||
                    (lesson
                      ? "Untitled Lesson"
                      : assessment?.kind === "quiz"
                        ? "Untitled Quiz"
                        : "Untitled Test")}
                  {lesson && unit !== "lesson" && <small>{LESSON_KIND_LABELS[unit]}</small>}
                  {!lesson && (
                    <small>
                      {assessment?.kind === "quiz"
                        ? "Practice Quiz"
                        : assessment?.requiredForCompletion
                          ? "Required Test"
                          : "Optional Test"}
                    </small>
                  )}
                </span>
                {overview && lesson && data.lessons[0]?.id === item.id && !data.preview && (
                  <small>Free Lesson</small>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
