import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";

/** The front page's lead: clear account creation or project start plus direct doors into the ecosystem. */
export function HomeHeroView({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  const signedOut = start.startsWith("/register");
  return (
    <section className="front-lead-copy" aria-labelledby="foundry-hero-title">
      <h1 id="foundry-hero-title">
        {homeCopy.headline}
      </h1>
      <p className="front-standfirst">{homeCopy.introduction}</p>
      <div className="front-actions">
        {resumeDraft ? (
          <Link className="button large" to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}>
            Resume project draft: {resumeDraft.name || "Untitled"} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button large" to={start}>
            {signedOut ? "Create Free Account" : "Start a Project"}{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        <Link className="button subtle large" to="/marketplace">
          Explore Marketplace <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className="text-link" to="/learning">
          Browse Learning <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {signedOut && (
        <p className="small muted">
          One free account unlocks Foundry projects, courses, and tools, plus{" "}
          <a className="text-link" href="#front-family-title">
            Alloy and Glint
          </a>
          .
        </p>
      )}
    </section>
  );
}
