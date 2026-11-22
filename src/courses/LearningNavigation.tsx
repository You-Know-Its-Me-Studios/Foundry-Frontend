import { Link } from "../components/ApplicationNavigation";
import { PARTNER_TOOLS_FEATURE, useFeature } from "../platform/state";
export function LearningNavigation({
  active
}: {
  active: "courses" | "sessions" | "challenges" | "sprints" | "resources" | "tools";
}) {
  const tools = useFeature(PARTNER_TOOLS_FEATURE);
  return (
    <nav className="tab-bar course-learning-navigation" aria-label="Learning">
      {(
        [
          ["courses", "/learning", "Courses"],
          ["sessions", "/learning/sessions", "Sessions"],
          ["challenges", "/learning/challenges", "Challenges"],
          ["sprints", "/learning/sprints", "Sprints"]
        ] as const
      ).map(([key, to, label]) => (
        <Link
          key={key}
          to={to}
          className={active === key ? "active" : ""}
          aria-current={active === key ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
      <Link
        to="/learning/resources"
        className={active === "resources" ? "active" : ""}
        aria-current={active === "resources" ? "page" : undefined}
      >
        Resources
      </Link>
      <Link to="/learning/hive-coding">What Is Hive-Coding?</Link>
      {tools && (
        <Link
          to="/learning/tools"
          className={active === "tools" ? "active" : ""}
          aria-current={active === "tools" ? "page" : undefined}
        >
          Tools
        </Link>
      )}
    </nav>
  );
}
