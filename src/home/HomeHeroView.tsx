import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { homeCopy } from "./content";

export function HomeHeroView({ start }: { start: string }) {
  return (
    <section className="foundry-home-hero" aria-labelledby="foundry-hero-title">
      <p className="foundry-home-kicker">Foundry · Public Index for Indie Software, Dev Tools &amp; Games</p>
      <h1 id="foundry-hero-title">
        {homeCopy.headlineLead} <span className="highlight">{homeCopy.headlineHighlight}</span>
      </h1>
      <p className="foundry-hero-intro">{homeCopy.introduction}</p>
      <div className="foundry-home-actions">
        <Link className="button large" to={start}>
          Start a Project <ArrowRight size={18} />
        </Link>
        <Link className="text-link" to="/projects">
          Browse Open Roles <ArrowRight size={18} />
        </Link>
      </div>
      <nav className="foundry-hero-rubrics" aria-label="Edition sections">
        <Link to="/projects">
          <span className="foundry-rubric-num">01</span>
          <strong>Open Roles</strong>
          <small>Scoped briefs &amp; teams</small>
        </Link>
        <Link to="/marketplace">
          <span className="foundry-rubric-num">02</span>
          <strong>Marketplace</strong>
          <small>X-Ray inspected tools</small>
        </Link>
        <Link to="/learning/courses">
          <span className="foundry-rubric-num">03</span>
          <strong>Learning</strong>
          <small>Practical build guides</small>
        </Link>
      </nav>
    </section>
  );
}
