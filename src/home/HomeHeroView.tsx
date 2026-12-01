import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";

/** The front page's lead: two primary starter lanes plus secondary browse path. */
export function HomeHeroView({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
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
            Start a Project <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        <Link className="button subtle large" to="/projects?mode=match">
          Find a Role <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className="text-link" to="/projects">
          Browse Foundry <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <p className="small muted">Save a private draft and preview what applicants will see before you publish.</p>
    </section>
  );
}
