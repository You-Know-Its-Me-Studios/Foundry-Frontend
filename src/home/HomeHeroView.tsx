import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { glintUrl } from "../domain/origins";
import { homeCopy } from "./content";
import "./home-flow.css";

/** Single-focus calm hero: 1 H1, 1 honest subheadline, 1 primary accent CTA + 1 quiet secondary action,
 * and 1 borderless plain-text jump line underneath. Zero cards or icon boxes above the fold. */
export function HomeHeroView({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  const signedOut = start.startsWith("/register");
  const mfaPending = start.startsWith("/sign-in/mfa");
  const playUrl = glintUrl("/");

  return (
    <section className="front-lead-copy front-hero" aria-labelledby="foundry-hero-title">
      <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
      <p className="front-standfirst">{homeCopy.introduction}</p>

      <div className="front-hero-actions">
        {resumeDraft ? (
          <Link
            className="button large front-hero-primary"
            to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}
          >
            Resume project draft: {resumeDraft.name || "Untitled"}{" "}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button large front-hero-primary" to={start}>
            {signedOut
              ? "Start Building Free"
              : mfaPending
                ? "Complete Sign-In"
                : "Open Workspace"}{" "}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
        <a className="front-hero-secondary" href={playUrl} suppressHydrationWarning>
          Play Browser Games <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>

      <nav className="front-hero-jumps" aria-label="Jump straight in">
        <span className="front-hero-jumps-label">Jump straight in:</span>
        <a href={playUrl} suppressHydrationWarning>
          Play Games
        </a>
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
