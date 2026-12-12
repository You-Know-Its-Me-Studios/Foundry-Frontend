import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Play } from "@/components/icons";
import { homeCopy } from "./content";
import "./home-flow.css";

export type DiscoverTopic = "everything" | "making" | "watching" | "testing" | "hiring";

export const DISCOVER_TOPICS: readonly { id: DiscoverTopic; label: string }[] = [
  { id: "everything", label: "Everything" },
  { id: "making", label: "Making" },
  { id: "watching", label: "Watching & playing" },
  { id: "testing", label: "Testing" },
  { id: "hiring", label: "Hiring" }
];

/** Concept 9 + Concept 6 editorial Discover hero column:
 * crisp headline, 2-line studio subtitle, interactive SHOW ME topic filter pills,
 * and compact primary/secondary actions without marketing bloat. */
export function HomeHeroView({
  start,
  resumeDraft,
  activeTopic = "everything",
  onSelectTopic
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
  activeTopic?: DiscoverTopic;
  onSelectTopic?: (topic: DiscoverTopic) => void;
}) {
  const signedOut = start.startsWith("/register");
  const mfaPending = start.startsWith("/sign-in/mfa");

  return (
    <section className="front-lead-copy front-hero" aria-labelledby="foundry-hero-title">
      <p className="front-hero-kicker">DISCOVER · FOUNDRY · ALLOY · GLINT</p>
      <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
      <p className="front-standfirst">{homeCopy.introduction}</p>

      <div className="front-topic-bar" role="group" aria-label="Show me">
        <span className="front-topic-label">SHOW ME</span>
        <div className="front-topic-pills">
          {DISCOVER_TOPICS.map(topic => {
            const active = activeTopic === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                className={`front-topic-pill${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => onSelectTopic?.(topic.id)}
              >
                {topic.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="front-hero-actions">
        {resumeDraft ? (
          <Link
            className="button front-hero-primary"
            to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}
          >
            Resume project draft: {resumeDraft.name || "Untitled"}{" "}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button front-hero-primary" to={start}>
            {signedOut
              ? "Start Free"
              : mfaPending
                ? "Complete Sign-In"
                : "Open Workspace"}{" "}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
        <Link className="front-hero-secondary" to="/glint">
          <Play size={14} weight="fill" aria-hidden="true" />
          Play Glint Arcade
        </Link>
        <Link className="front-hero-tertiary" to="/live">
          Live &amp; Play <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
