import { Link } from "../components/ApplicationNavigation";
import { PARTNER_TOOLS_FEATURE, useFeature } from "../platform/state";

type LearningView = "courses" | "sessions" | "challenges" | "sprints" | "resources" | "tools";

/** The Learning sections. Every Learning catalogue opens with it, above its heading, so it stays in
 * the same place while moving between sections. */
export function LearningNavigation({ active }: { active: LearningView }) {
  const tools = useFeature(PARTNER_TOOLS_FEATURE);
  const item = (key: LearningView, to: string, label: string) => (
    <Link
      key={key}
      to={to}
      className={active === key ? "active" : ""}
      aria-current={active === key ? "page" : undefined}
    >
      {label}
    </Link>
  );
  return (
    <nav className="tab-bar course-learning-navigation" aria-label="Learning">
      {item("courses", "/learning", "Courses")}
      {item("resources", "/learning/resources", "Resources")}
      {item("sessions", "/learning/sessions", "Sessions")}
      {item("challenges", "/learning/challenges", "Challenges")}
      {item("sprints", "/learning/sprints", "Sprints")}
      {tools && item("tools", "/learning/tools", "Tools")}
    </nav>
  );
}
