import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";

/** The front page's lead: headline, introduction and one primary link. */
export function HomeHeroView({ start }: { start: string }) {
  return (
    <section className="front-lead-copy" aria-labelledby="foundry-hero-title">
      <h1 id="foundry-hero-title">
        {homeCopy.headline}
      </h1>
      <p className="front-standfirst">{homeCopy.introduction}</p>
      <div className="front-actions">
        <Link className="button large" to={start}>
          Start a Project <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className="text-link" to="/projects">
          Browse Open Roles <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
