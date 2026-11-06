import { Link, useSearchParams } from "react-router-dom";
import { measureWork } from "./measurement";
import { usePageResource } from "../app/usePageResource";
import { expansionServices } from "../services";
import { courseServices } from "../services/courses";
import { ErrorBox } from "../components/ui";
import "./work.css";
import { PRACTICAL_ACTIVITIES } from "./models";
const activities = [
  {
    title: "Make a first useful thing",
    output: "A small artifact that does one useful job",
    prerequisites:
      "An idea and a tool you can already use. No paid tool is required.",
    scope: "One interaction, automation step, game mechanic or reusable asset.",
    steps: [
      "Write who it is for and the one thing they should be able to do.",
      "Give your AI tool the objective, constraints and an example. Ask it to flag missing information.",
      "Inspect the result yourself. Try the intended behavior and one awkward input.",
    ],
    check:
      "You can demonstrate the one intended outcome and describe at least one limitation.",
    feedback: "Can you do the intended task without my explanation?",
  },
  {
    title: "Understand what AI produced",
    output: "An explanation with one checked assumption",
    prerequisites: "Any AI-assisted artifact, including an unfinished one.",
    scope: "One function, interaction, design choice or asset specification.",
    steps: [
      "Select a small part you cannot yet explain.",
      "List the claims AI made about it. Mark guesses and missing evidence.",
      "Compare one claim with the actual behavior or the tool’s documentation. Write what you learned in your own words.",
    ],
    check:
      "You can explain the purpose, one failure mode and the evidence for your conclusion.",
    feedback: "Which part of my explanation is unclear or unsupported?",
  },
  {
    title: "Test and improve a project",
    output: "A before-and-after revision with a reproducible check",
    prerequisites: "An artifact you can run, view, hear or otherwise inspect.",
    scope: "One behavior or creative choice.",
    steps: [
      "Write an expected result and the exact steps needed to inspect it.",
      "Try a normal case, an edge case and a failure case. Record actual results without inventing successful tests.",
      "Make one deliberate revision. Repeat the relevant checks and keep the earlier version.",
    ],
    check:
      "The revision note explains what changed, why, and what was actually rechecked.",
    feedback:
      "Can you reproduce the original problem and check the revised behavior?",
  },
  {
    title: "Learn a tool or technique",
    output: "A small example with accurate compatibility notes",
    prerequisites:
      "Access to the tool or a free alternative and its documentation.",
    scope: "One technique in the specific version you use.",
    steps: [
      "Pick a small example from documentation you are allowed to reuse.",
      "Change one variable and predict what will happen before trying it.",
      "Document the result, tool version, external assets and reuse permissions.",
    ],
    check:
      "Another person can inspect your example and identify the version and constraints.",
    feedback: "Is this usable in the stated tool or engine version?",
  },
  {
    title: "Practice useful feedback",
    output: "One observation with a clear scope",
    prerequisites:
      "Public work with an open question, or the labeled workshop example.",
    scope: "A five-minute review, with no ongoing obligation.",
    steps: [
      "Read the creator’s question and inspect the exact version.",
      "Describe what you observed before recommending a change. Separate your preference from a reproduced problem.",
      "State what you did not check. Suggest one next step, then let the creator decide.",
    ],
    check:
      "Your feedback identifies the artifact, version, observation and limits.",
    feedback: "Was this observation useful, and is any part unclear?",
  },
];
export function LearnHome() {
  const [params, setParams] = useSearchParams();
  const goals = Object.keys(PRACTICAL_ACTIVITIES);
  const selected = Math.max(0, goals.indexOf(params.get("goal") || "")), activity = activities[selected];
  const material = usePageResource("learning:goals:available", async () => {
    const [resources, courses, challenges] = await Promise.allSettled([
      expansionServices.community.list("resources", {
        scope: "directory",
        page: 1,
      }),
      courseServices.list(1),
      expansionServices.community.list("sessions", {
        scope: "directory",
        sessionGroup: "challenges",
        page: 1,
      }),
    ]);
    return { failed: [[resources, "Resources"], [courses, "Courses"], [challenges, "Challenges"]].filter(([result]) => typeof result !== "string" && result.status === "rejected").map(([, label]) => String(label)), items: [
      ...(resources.status === "fulfilled" ? resources.value.items : []).map((r) => ({
        id: r.id,
        title: r.title,
        summary: r.summary,
        format: "Resource",
        href: `/learning/${r.id}`,
        demo: r.demo,
      })),
      ...(courses.status === "fulfilled" ? courses.value.items : []).map((r) => ({
        id: r.id,
        title: r.title,
        summary: r.summary,
        format: "Course",
        href: `/learning/courses/${r.id}`,
        demo: r.demo,
      })),
      ...(challenges.status === "fulfilled" ? challenges.value.items : []).map((r) => ({
        id: r.id,
        title: r.title,
        summary: r.summary,
        format: "Challenge",
        href: `/learning/sessions/${r.id}`,
        demo: r.demo,
      })),
    ] };
  });
  return (
    <div className="page-frame work-page">
      <header className="work-page-head">
        <p className="work-eyebrow">Learning by making</p>
        <h1>
          Make something.
          <br />
          Understand it. Improve it.
        </h1>
        <p>
          Choose the next thing you want to do. Practical activities are
          available now, even when the course catalog is small.
        </p>
      </header>
      <nav className="work-tabs" aria-label="Learning formats">
        <Link to="/learning/resources">Resources</Link>
        <Link to="/learning/courses">Courses</Link>
        <Link to="/learning/challenges">Challenges</Link>
        <Link to="/learning/sessions">Sessions</Link>
        <Link to="/workspace/learning">My learning</Link>
      </nav>
      <section>
        <h2>What would you like to do?</h2>
        <div className="work-actions">
          {activities.map((item, index) => (
            <button
              key={item.title}
              aria-pressed={selected === index}
              onClick={() => setParams({ goal: goals[index] })}
            >
              {item.title}
            </button>
          ))}
        </div>
        <article className="work-form">
          <p className="work-eyebrow">
            Foundry-authored practical activity · Free
          </p>
          <h2>{activity.title}</h2>
          <p>
            <strong>You will make:</strong> {activity.output}
          </p>
          <p>
            <strong>Before you start:</strong> {activity.prerequisites}
          </p>
          <p>
            <strong>Keep it small:</strong> {activity.scope}
          </p>
          <ol>
            {activity.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h3>Completion check</h3>
          <p>{activity.check}</p>
          <p>
            This is a self-check, not a qualification or an independent review.
          </p>
          <h3>Feedback to request</h3>
          <p>{activity.feedback}</p>
          <div className="work-actions">
            <Link className="button primary" to={`/share?activity=${goals[selected]}`} onClick={() => measureWork("learning-started")}>
              Save the work you make
            </Link>
            <Link to="/work-example">Practice with the example</Link>
          </div>
          <p>
            Keep your output private or choose to share it. You can continue
            learning while waiting for a volunteer response.
          </p>
        </article>
      </section>
      <section>
        <h2>Available learning material</h2>
        {!!material.data?.failed.length && <p role="status">{material.data.failed.join(", ")} could not be loaded. Available material is shown below. <button onClick={() => void material.refresh()}>Retry unavailable material</button></p>}
        {material.loading ? (
          <p role="status">Loading material…</p>
        ) : material.error ? (
          <>
            <ErrorBox error={material.error} />
            <button onClick={() => void material.refresh()}>
              Retry material
            </button>
          </>
        ) : material.data?.items.length ? (
          <div className="work-grid">
            {material.data.items.map((item) => (
              <article className="work-tile" key={`${item.format}:${item.id}`}>
                <p className="work-eyebrow">
                  {item.demo ? "Demonstration · " : ""}
                  {item.format}
                </p>
                <h3>
                  <Link to={item.href}>{item.title}</Link>
                </h3>
                <p>{item.summary}</p>
              </article>
            ))}
          </div>
        ) : (
          <p>
            {material.data?.failed.length ? "No additional material could be shown from the available catalogs." : "No additional material is published yet."} The practical activities
            above are ready to use.
          </p>
        )}
      </section>
    </div>
  );
}
