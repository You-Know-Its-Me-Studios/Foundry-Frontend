import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { Badge, ErrorBox } from "../components/ui";
import { recordPath, label } from "../components/ExpansionUI";
import { HomeNews } from "../components/News";
import { homeProjects, projectSearchPath } from "../domain/home";
import type { Project } from "../domain/models";

function ProjectSpotlight({ project }: { project: Project }) {
  const [failedImage, setFailedImage] = useState<string>();
  const image =
    project.cover &&
    ["image", "product"].includes(project.preview) &&
    failedImage !== project.cover
      ? project.cover
      : undefined;
  return (
    <article
      className={`home-spotlight${image ? " home-spotlight-with-image" : ""}`}
      aria-labelledby="home-spotlight-title"
    >
      {image && (
        <Link
          className="home-spotlight-image"
          to={`/projects/${project.id}`}
          tabIndex={-1}
          aria-hidden="true"
        >
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={() => setFailedImage(image)}
          />
        </Link>
      )}
      <div className="home-spotlight-copy">
        <p className="home-eyebrow">Project spotlight</p>
        <h2 id="home-spotlight-title">
          <Link to={`/projects/${project.id}`}>{project.name}</Link>
        </h2>
        {project.tagline && (
          <p className="home-spotlight-summary">{project.tagline}</p>
        )}
        {project.demo && <Badge>Demo Project</Badge>}
        <Link className="text-link" to={`/projects/${project.id}`}>
          Explore project <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function Home() {
  const { data, appLoading, loadError, refresh } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const excludedPeople = [
    ...data.blockedPeople.map((p) => p.id),
    ...(data.session.profileId ? [data.session.profileId] : []),
  ];
  const [spotlight] = homeProjects(data.projects, data.roles, excludedPeople);
  const resources = useExpansion("home-resources", () =>
    expansionServices.community.list("resources", {
      scope: "directory",
      placement: "home",
      pageSize: 2,
    }),
  );
  return (
    <div className="home-page">
      <div className="home-introduction">
        <header className="home-welcome">
          <h1>
            <span>Welcome to</span> <span>Foundry</span>
          </h1>
          <p>A place to make games, build software, and find your people.</p>
          <form
            className="home-search"
            role="search"
            aria-label="Find a project"
            onSubmit={(event) => {
              event.preventDefault();
              navigate(projectSearchPath(query));
            }}
          >
            <MagnifyingGlass size={23} aria-hidden="true" />
            <label className="sr-only" htmlFor="home-project-search">
              Find a project to join
            </label>
            <input
              id="home-project-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a project to join"
              maxLength={200}
            />
            <button type="submit" aria-label="Search projects">
              <ArrowRight size={27} aria-hidden="true" />
            </button>
          </form>
        </header>
        <div className="home-project-feature">
          {loadError ? (
            <div className="home-load-state">
              <ErrorBox error={loadError} />
              <button className="text-link" onClick={() => void refresh()}>
                Retry projects
              </button>
            </div>
          ) : appLoading ? (
            <p className="home-empty" role="status">
              Loading projects…
            </p>
          ) : spotlight ? (
            <ProjectSpotlight
              key={spotlight.project.id}
              project={spotlight.project}
            />
          ) : (
            <p className="home-empty">
              No projects to feature right now.{" "}
              <Link to="/projects">
                Browse projects <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </p>
          )}
        </div>
        <section
          className="home-invitation"
          aria-labelledby="home-invitation-heading"
        >
          <h2 id="home-invitation-heading">Make Something Together</h2>
          <p>Share what you’re building and find people to join you.</p>
          <Link className="home-start" to="/projects/new">
            Start a project <ArrowRight size={19} aria-hidden="true" />
          </Link>
        </section>
      </div>
      <div className="home-editorial">
        <HomeNews />
        <section
          className="home-resources"
          aria-labelledby="home-learning-heading"
        >
          <div className="section-heading">
            <h2 id="home-learning-heading">Practical Learning</h2>
            <Link className="text-link" to="/learning">
              View all learning <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          {resources.loading && (
            <p className="home-empty" role="status">
              Loading learning…
            </p>
          )}
          <ErrorBox error={resources.error} />
          {resources.error && (
            <button
              className="text-link"
              onClick={() => void resources.refresh()}
            >
              Retry learning
            </button>
          )}
          {resources.data?.items.length ? (
            <div className="home-resource-list">
              {resources.data.items.slice(0, 2).map((resource) => (
                <article className="home-resource" key={resource.id}>
                  <BookOpen size={30} weight="light" aria-hidden="true" />
                  <div>
                    <h3>
                      <Link to={recordPath("resources", resource.id)}>
                        {resource.title}
                      </Link>
                    </h3>
                    {resource.summary && (
                      <p className="home-resource-summary">
                        {resource.summary}
                      </p>
                    )}
                    <p className="home-resource-access">
                      {label(resource.kind)} · {label(resource.access)}
                      {resource.demo ? " · Demo" : ""}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : !resources.loading && !resources.error ? (
            <p className="home-empty">No learning resources to show yet.</p>
          ) : null}
        </section>
        <footer className="home-footer">
          <small>© {new Date().getFullYear()} Foundry</small>
          <nav aria-label="Foundry information">
            <Link to="/terms">Terms of Service</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/help">Help & FAQ</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
