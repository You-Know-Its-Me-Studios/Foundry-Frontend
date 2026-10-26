import { Link } from "react-router-dom";
import { isDemoMode } from "../services/api";
import { ArrowRight, ArrowUpRight, Check } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { PersonCard, ProjectCard, ProjectMedia } from "../components/ui";
import { enumLabel } from "../domain/labels";
import { useExpansion, expansionServices } from "../app/expansion";
import { ResourceCard, DataState } from "../components/ExpansionUI";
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
    .map((id) =>
      data.projects.find(
        (p) => p.id === id && p.status === "published" && !p.hidden,
      ),
    )
    .filter((p) => !!p);
  if (!projects.length)
    projects.push(
      ...data.projects
        .filter(
          (p) => p.status === "published" && !p.hidden && p.id !== featured?.id,
        )
        .slice(0, 2),
    );
  const people = ["avery", "morgan"]
    .map((id) => data.profiles.find((p) => p.id === id))
    .filter((p) => !!p);
  if (!people.length)
    people.push(
      ...data.profiles
        .filter((p) => !p.moderator && p.visibility === "public")
        .slice(0, 2),
    );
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
        {!featured && (
          <Link className="featured-project" to="/projects/new">
            <img
              className="project-art large"
              src="/media/afterlight.webp"
              alt="An illustrated science-fiction landscape"
            />
            <div
              className={`featured-top${!isDemoMode ? " live-featured-action" : ""}`}
            >
              {isDemoMode && <span>Start a Project</span>}
              <ArrowUpRight size={21} />
            </div>
            <div className="featured-caption">
              <div>
                <h2>Start a Project</h2>
                <p>Share the work you already have.</p>
              </div>
            </div>
          </Link>
        )}
        {featured && (
          <Link className="featured-project" to={`/projects/${featured.id}`}>
            <ProjectMedia project={featured} large />
            <div className="featured-top">
              <span>Featured Project{featured.demo ? " · Demo" : ""}</span>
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
          <h2>
            {!isDemoMode && !projects.length
              ? "Prepare Your First Collaboration"
              : "Take a closer look at the work."}
          </h2>
          <Link
            className="text-link"
            to={!isDemoMode && !projects.length ? "/learning" : "/projects"}
          >
            {!isDemoMode && !projects.length
              ? "Explore Learning"
              : "View All Projects"}{" "}
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="home-preview-grid">
          <div className="home-projects">
            {!projects.length && <HomeStarterResources />}
            {projects.map((p) => (
              <ProjectCard project={p} key={p.id} compact />
            ))}
          </div>
          <aside className="home-people">
            <h2>People You Could Work With</h2>
            {!people.length && (
              <p>Member profiles will appear here as people join.</p>
            )}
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
      <section className="container section">
        <div className="journey-actions">
          <Link className="panel journey-action" to="/learning">
            <h2>Learn from Practical Work</h2>
            <p>Use a guide, try a brief or get feedback on your approach.</p>
          </Link>
          <Link className="panel journey-action" to="/marketplace">
            <h2>Find Products for Your Work</h2>
            <p>
              Explore games, tools, assets and workflows from their creators.
            </p>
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
function HomeStarterResources() {
  const state = useExpansion("home-starter-resources", () =>
    expansionServices.community.list("resources", {
      access: ["free"],
      pageSize: 2,
    }),
  );
  return (
    <div className="home-starter">
      {isDemoMode && <h3>Prepare Your First Collaboration</h3>}
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data?.items.map((r) => (
          <ResourceCard resource={r} key={r.id} />
        ))}
      </DataState>
      <Link className="text-link" to="/projects/new">
        Start a Project
        <ArrowRight size={16} />
      </Link>
    </div>
  );
}
