import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@phosphor-icons/react";
import { homeCopy } from "./content";
export function HomeHeroView({ start }: { start: string }) {
  return (
    <section className="foundry-home-hero" aria-labelledby="foundry-hero-title">
      <p className="foundry-home-kicker">Foundry · Built for Indie Software, Dev Tools & Games</p>
      <h1 id="foundry-hero-title">
        {homeCopy.headlineLead} <span className="highlight">{homeCopy.headlineHighlight}</span>
      </h1>
      <p className="foundry-hero-intro">{homeCopy.introduction}</p>
      <div className="foundry-home-actions">
        <Link className="button large" to={start}>
          Start a Project <ArrowRight size={18} />
        </Link>
        <Link className="text-link" to="/projects">
          Browse Projects <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
