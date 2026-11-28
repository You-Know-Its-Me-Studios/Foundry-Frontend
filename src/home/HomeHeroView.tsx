import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";

/** The front page's lead: label, headline, standfirst and one primary link. */
export function HomeHeroView({ start }: { start: string }) {
  return (
    <section className="front-lead-copy" aria-labelledby="foundry-hero-title">
      <p className="foundry-kicker">Teams and open roles</p>
      <h1 id="foundry-hero-title">
        {homeCopy.headlineLead} <em>{homeCopy.headlineHighlight}</em>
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
