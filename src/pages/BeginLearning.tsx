import { Link, useParams } from "react-router-dom";
import { PageHead, Unavailable } from "../components/ui";
const paths = {
  join: {
    title: "Join Your First Project",
    intro:
      "Choose work you can evaluate and a contribution you can realistically complete.",
    steps: [
      [
        "Start with the Work",
        "Open the evidence before applying. Look for an implemented interface, playable build, completed assets or substantive design. Compare the current work with the next milestone.",
      ],
      [
        "Check the Opening",
        "Read responsibilities, weekly hours, duration, compensation and review arrangements. Separate guaranteed cash from conditional payments, revenue share and equity. Ask about required tools and who covers their costs.",
      ],
      [
        "Present Relevant Evidence",
        "Add a work sample that shows your own contribution. Explain the problem, your decisions, what AI handled and how you checked the result. An unfinished but useful technical example can be more relevant than an unrelated polished release.",
      ],
      [
        "Apply and Discuss",
        "Apply to a suitable opening with your availability and a specific example. The owner can discuss the work and send an offer. Review the actual terms before accepting; an invitation alone does not join you to a team.",
      ],
    ],
    action: "Find a Project",
    to: "/projects",
  },
  project: {
    title: "Prepare a Project for Collaborators",
    intro:
      "A private draft gives you a place to organize the work before asking someone to contribute.",
    steps: [
      [
        "Save a Private Draft",
        "Start with a name. Describe what you are making, who it serves and what already exists as you develop the draft.",
      ],
      [
        "Show Meaningful Groundwork",
        "Link a prototype, walkthrough, implemented interface, asset set or substantive technical design. Explain what the artifact demonstrates. A decorative cover or an idea alone is insufficient for recruitment.",
      ],
      [
        "Define a First Contribution",
        "Choose a deliverable with a clear finish: for example, keyboard navigation for an existing inventory screen and a short usability check. Set expected hours, duration and who reviews it.",
      ],
      [
        "State the Terms",
        "Choose the actual compensation arrangement and disclose conditions. Address ownership, credit, portfolio use, access and departure. Preview the project and complete its recruitment checklist before publishing.",
      ],
    ],
    action: "Start a Private Draft",
    to: "/projects/new",
  },
  work: {
    title: "Present Work Someone Can Evaluate",
    intro:
      "Your profile can show useful evidence before you have a long employment history.",
    steps: [
      [
        "Choose One Relevant Sample",
        "Use a code sample, playable build, design study, art breakdown or demonstration. Describe the purpose and the part you completed.",
      ],
      [
        "Explain Your Decisions",
        "Name the constraints, your approach and a trade-off or correction. For AI-assisted work, separate generated output from your decisions and verification.",
      ],
      [
        "Distinguish Samples from Releases",
        "A case study explains one contribution. A shipped release records a product that was released and your role in it. Technology experience describes how you use a tool; link the work that supports your self-assessment.",
      ],
      [
        "Preview Before Sharing",
        "Choose your profile visibility and review it before appearing in People. Free work samples live on your profile. Optional portfolio publishing curates those same samples into a separate presentation.",
      ],
    ],
    action: "Add a Work Sample",
    to: "/workspace/settings?tab=portfolio",
  },
};
export function LearningStart() {
  const { path } = useParams(),
    guide = paths[path as keyof typeof paths];
  if (!guide) return <Unavailable label="Guide" />;
  return (
    <div className="container section narrow">
      <Link className="back-link" to="/learning">
        Learning
      </Link>
      <PageHead
        eyebrow="Getting Started · Foundry"
        title={guide.title}
        body={guide.intro}
      />
      <article className="learning-guide">
        {guide.steps.map(([heading, body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{body}</p>
          </section>
        ))}
      </article>
      <Link className="button" to={guide.to}>
        {guide.action}
      </Link>
    </div>
  );
}
export function BeginnerPaths({
  showHeading = true,
}: {
  showHeading?: boolean;
}) {
  return (
    <section className="learning-start">
      {showHeading && <h2>Start Here</h2>}
      <div className="journey-actions">
        {Object.entries(paths).map(([id, g]) => (
          <Link
            className="panel journey-action"
            to={`/learning/start/${id}`}
            key={id}
          >
            <h3>{g.title}</h3>
          </Link>
        ))}
      </div>
    </section>
  );
}
