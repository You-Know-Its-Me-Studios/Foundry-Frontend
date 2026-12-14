import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";
import "./home-flow.css";

/** Editorial Discover header: direct heading and primary actions, no pitch paragraph. */
export function HomeHeroView({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  const signedOut = start.startsWith("/register");
  const mfaPending = start.startsWith("/sign-in/mfa");
  const signedInDefault = !signedOut && !mfaPending && !resumeDraft;

  return (
    <section
      className="front-lead-copy front-hero"
      data-signed-in-default={signedInDefault ? "true" : undefined}
      aria-labelledby="foundry-hero-title"
    >
      <div className="front-hero-text">
        <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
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
        {signedOut && (
          <Link className="front-hero-secondary" to="/glint">
            Glint Arcade
          </Link>
        )}
      </div>
    </section>
  );
}
