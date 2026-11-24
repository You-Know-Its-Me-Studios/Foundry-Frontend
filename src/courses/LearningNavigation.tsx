import { Link } from "../components/ApplicationNavigation";
import { PARTNER_TOOLS_FEATURE, useFeature } from "../platform/state";

type LearningView = "courses" | "sessions" | "challenges" | "sprints" | "resources" | "tools";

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
      {/* Smaller formats sit together below the two main views. */}
      <div className="course-learning-group" role="group" aria-labelledby="learning-community-formats">
        <span id="learning-community-formats" className="course-learning-group-label">
          Community Formats
        </span>
        {item("sessions", "/learning/sessions", "Sessions")}
        {item("challenges", "/learning/challenges", "Challenges")}
        {item("sprints", "/learning/sprints", "Sprints")}
      </div>
      <Link to="/learning/hive-coding">What Is Hive-Coding?</Link>
      {tools && item("tools", "/learning/tools", "Tools")}
    </nav>
  );
}
