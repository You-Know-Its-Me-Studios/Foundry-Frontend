import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@phosphor-icons/react";
import { homeCopy } from "./content";
export function HomeHeroView({ start }: { start: string }) {
  return (
    <section className="foundry-home-hero" aria-labelledby="foundry-hero-title">
      <p className="foundry-home-kicker">
        Foundry · <Link to="/learning/hive-coding">Hive-Coding</Link>
      </p>
      <h1 id="foundry-hero-title">
        {homeCopy.headlineLead} <span className="highlight">{homeCopy.headlineHighlight}</span>{" "}
        <br />
        Build what’s next.
      </h1>
      <p className="foundry-hero-intro">{homeCopy.introduction}</p>
      <div className="foundry-home-actions">
        <Link className="button large" to={start}>
          Start a Project <ArrowRight size={18} />
        </Link>
        <Link className="text-link" to="/projects">
          Find Your Next Contribution <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
