import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Play } from "@/components/icons";
import { homeCopy } from "./content";
import "./home-flow.css";

/** Compact editorial header for Discover: direct headline, one-sentence summary, and primary actions. */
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
      <div className="front-hero-text">
        <p className="front-hero-kicker">Foundry / Discover</p>
        <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
        <p className="front-standfirst">{homeCopy.introduction}</p>
      </div>

      <div className="front-hero-actions">
        {resumeDraft ? (
          <Link
            className="button front-hero-primary"
            to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}
          >
            Resume draft: {resumeDraft.name || "Untitled"}{" "}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button front-hero-primary" to={start}>
            {signedOut
              ? "Create Account"
              : mfaPending
                ? "Complete Sign-In"
                : "Open Workspace"}{" "}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
        <Link className="front-hero-secondary" to="/glint">
          <Play size={13} weight="fill" aria-hidden="true" />
          Glint Arcade
        </Link>
      </div>
    </section>
  );
}
