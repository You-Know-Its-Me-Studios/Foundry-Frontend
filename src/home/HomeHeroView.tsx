import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";

/** The front page's lead: direct entry into building, Package X-Ray, and the 0%-fee Tester Suite. */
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
      <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
      <p className="front-standfirst">{homeCopy.introduction}</p>
      <div className="front-actions">
        {resumeDraft ? (
          <Link className="button large" to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}>
            Resume project draft: {resumeDraft.name || "Untitled"}{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button large" to={start}>
            {signedOut ? "Start Building" : mfaPending ? "Complete Sign-In" : "Open Workspace"}{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        <Link className="button subtle large" to="/try/package-xray">
          Run Package X-Ray <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className="text-link" to="/testing">
          Open Tester Suite <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {signedOut && (
        <p className="small muted">
          One account covers Foundry,{" "}
          <a className="text-link" href="#front-family-title">
            Alloy, Testing, and Glint
          </a>
          .
        </p>
      )}
    </section>
  );
}
