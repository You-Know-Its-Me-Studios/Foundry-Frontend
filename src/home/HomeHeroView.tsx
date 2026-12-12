import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Play } from "@/components/icons";
import { homeCopy } from "./content";
import "./home-flow.css";

/** Direct Foundry hero: honest headline, plain-English intro, clear primary actions, and fast jump links. */
export function HomeHeroView({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  const signedOut = start.startsWith("/register");
  const mfaPending = start.startsWith("/sign-in/mfa");

  return (
    <section className="front-lead-copy front-hero" aria-labelledby="foundry-hero-title">
      <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
      <p className="front-standfirst">{homeCopy.introduction}</p>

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
              ? "Start Building Free"
              : mfaPending
                ? "Complete Sign-In"
                : "Open Workspace"}{" "}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
        <Link className="front-hero-secondary" to="/glint">
          <Play size={14} weight="fill" aria-hidden="true" />
          Play Browser Games
        </Link>
      </div>

      <nav className="front-hero-jumps" aria-label="Jump straight in">
        <span className="front-hero-jumps-label">Jump straight in:</span>
        <Link to="/glint">Play Games</Link>
        <span className="front-hero-sep" aria-hidden="true">
          ·
        </span>
        <Link to="/testing">Playtest &amp; Earn</Link>
        <span className="front-hero-sep" aria-hidden="true">
          ·
        </span>
        <Link to="/marketplace">Marketplace</Link>
        <span className="front-hero-sep" aria-hidden="true">
          ·
        </span>
        <Link to="/projects">Projects</Link>
        <span className="front-hero-sep" aria-hidden="true">
          ·
        </span>
        <Link to="/try/package-xray">ZIP Scanner</Link>
      </nav>
    </section>
  );
}
