import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { PersonCard, ProjectCard, ProjectMedia } from "../components/ui";
import { enumLabel } from "../domain/labels";
export function Home() {
  const { data } = useApp();
  const featured =
    data.projects.find(
      (p) => p.id === "afterlight" && !p.hidden && p.status === "published",
    ) || data.projects.find((p) => p.status === "published" && !p.hidden);
  const featuredRoles = data.roles.filter(
    (r) => r.projectId === featured?.id && r.status === "open",
  );
  const featuredCompensation = Array.from(
    new Set(featuredRoles.flatMap((r) => r.compensation.kinds)),
  )
    .map(enumLabel)
    .join(" / ");
  const projects = ["threadline", "relay"]
    .map((id) => data.projects.find((p) => p.id === id && !p.hidden))
    .filter((p) => !!p);
  const people = ["avery", "morgan"]
    .map((id) => data.profiles.find((p) => p.id === id))
    .filter((p) => !!p);
  return (
    <>
      <section className="home-hero">
        <div className="hero-copy">
          <p className="eyebrow">For AI-Led Builders</p>
          <h1 aria-label="Find the right people for your project.">
            <span>Find the right</span>
            <span>people for</span>
            <span>your project.</span>
          </h1>
          <p className="hero-description">
            Explore software and games with work you can inspect and a clear
            role for your skills.
          </p>
          <div className="hero-actions">
            <Link className="button large" to="/projects">
              Explore Projects <ArrowRight size={21} />
            </Link>
            <Link className="text-link" to="/people">
              Find Collaborators <ArrowRight size={18} />
            </Link>
          </div>
        </div>
        {featured && (
          <Link className="featured-project" to={`/projects/${featured.id}`}>
            <ProjectMedia project={featured} large />
            <div className="featured-top">
              <span>Featured Project</span>
              <ArrowUpRight size={21} />
            </div>
            <div className="featured-caption">
              <div>
                <h2>{featured.name}</h2>
                <p>{featured.tagline}</p>
              </div>
              <div>
                <span>
                  {featured.stage === "prototype"
                    ? "Playable Prototype"
                    : enumLabel(featured.stage)}
                </span>
                <strong>
                  {featured.recruitment === "active"
                    ? `${featuredRoles.length} Open Roles · ${featuredCompensation}`
                    : "Recruitment " + enumLabel(featured.recruitment)}
                </strong>
              </div>
            </div>
          </Link>
        )}
      </section>
      <section className="home-discovery">
        <div className="section-heading">
          <h2>Take a closer look at the work.</h2>
          <Link className="text-link" to="/projects">
            View All Projects <ArrowRight size={16} />
          </Link>
        </div>
        <div className="home-preview-grid">
          <div className="home-projects">
            {projects.map((p) => (
              <ProjectCard project={p} key={p.id} compact />
            ))}
          </div>
          <aside className="home-people">
            <h2>People You Could Work With</h2>
            {people.map((p) => (
              <PersonCard person={p} key={p.id} compact />
            ))}
            <Link className="text-link" to="/people">
              Explore People <ArrowRight size={16} />
            </Link>
          </aside>
        </div>
      </section>
      <section className="home-explainer container">
        <div>
          <p className="eyebrow">Hivecoding</p>
          <h2>Working with AI</h2>
        </div>
        <div>
          <p>
            Hivecoding means developing a project together with AI. People own
            the scope, review the output and agree on each contribution.
          </p>
          <Link className="text-link" to="/how-it-works">
            How Collaboration Works Here <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      <section className="start-section container">
        <div>
          <h2>Start a Project</h2>
          <p>
            Recruitment requires completed work and a public evidence artifact.
          </p>
        </div>
        <Link className="button large" to="/projects/new">
          Start a Project <ArrowRight size={20} />
        </Link>
      </section>
    </>
  );
}
