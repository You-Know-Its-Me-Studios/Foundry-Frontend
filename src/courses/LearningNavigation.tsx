import { Link } from "../components/ApplicationNavigation";
export function LearningNavigation({
  active
}: {
  active: "courses" | "sessions" | "challenges" | "resources";
}) {
  return (
    <nav className="tab-bar course-learning-navigation" aria-label="Learning">
      {(
        [
          ["courses", "/learning", "Courses"],
          ["sessions", "/learning/sessions", "Sessions"],
          ["challenges", "/learning/challenges", "Challenges"]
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
    </nav>
  );
}
