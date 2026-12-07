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
  const mfaPending = start.startsWith("/sign-in/mfa");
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
            {signedOut ? "Create Free Account" : mfaPending ? "Complete Sign-In" : "Start a Project"}{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        {signedOut ? (
          <Link className="button subtle large" to="/try/business-card">
            Try 3D Card Free <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button subtle large" to="/marketplace">
            Explore Marketplace <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        <Link className="text-link" to={signedOut ? "/marketplace" : "/learning"}>
          {signedOut ? "Explore Marketplace" : "Browse Learning"} <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {signedOut && (
        <p className="small muted">
          Free core tools with no sign-in required to try. One account covers Foundry,{" "}
          <a className="text-link" href="#front-family-title">
            Alloy and Glint
          </a>
          .
        </p>
      )}
    </section>
  );
}
