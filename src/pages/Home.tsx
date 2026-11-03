import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useRouteData } from "../app/data";
import { useApp, usePerson } from "../app/state";
import { Badge, ErrorBox } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { homeProjects, projectSearchPath } from "../domain/home";
import type { Project } from "../domain/models";
import { HomeView } from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { NextSteps } from "../onboarding/NextSteps";
import { isDemoMode, isDemoSite } from "../services/api";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";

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
      className={`foundry-project-spotlight${image ? " has-image" : ""}`}
    >
      {image && (
        <Link
          className="foundry-project-image"
          to={`/projects/${project.id}`}
          tabIndex={-1}
          aria-hidden="true"
        >
          <img
            src={image}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(image)}
          />
        </Link>
      )}
      <div className="foundry-project-copy">
        <div className="foundry-spotlight-label">
          <p className="foundry-home-kicker">Project Spotlight</p>
          {project.demo && <Badge>Demo</Badge>}
        </div>
        <h3>
          <Link to={`/projects/${project.id}`}>{project.name}</Link>
        </h3>
        {project.tagline && <p>{project.tagline}</p>}
        <Link className="foundry-home-link" to={`/projects/${project.id}`}>
          Explore Project <ArrowUpRight size={18} />
        </Link>
      </div>
    </article>
  );
}

export function Home() {
  const { data, mfaChallenge } = useApp(),
    person = usePerson(),
    route = useRouteData(),
    navigate = useNavigate();
  const [query, setQuery] = useState("");
  const start =
    person && !mfaChallenge
      ? "/projects/new"
      : authenticationPath(
          mfaChallenge ? "/sign-in/mfa" : "/register",
          "foundry",
          "/projects/new",
        );
  const alloy = isDemoMode ? ALLOY_PRODUCTION_URL : "/alloy";
  const excludedPeople = [
    ...data.blockedPeople.map((person) => person.id),
    ...(data.session.profileId ? [data.session.profileId] : []),
  ];
  const [spotlight] = homeProjects(data.projects, data.roles, excludedPeople);
  return (
    <HomeView
      start={start}
      alloy={alloy}
      hero={<HomeHero start={start} />}
      nextSteps={<NextSteps key={data.session.profileId || "public"} />}
      query={query}
      onQueryChange={(event) => setQuery(event.target.value)}
      onSearch={(event) => {
        event.preventDefault();
        navigate(projectSearchPath(query));
      }}
      previewLinks={
        <>
          {isDemoSite && <a href="https://joinfoundry.xyz">Live Foundry</a>}
          {isDemoMode && <Link to="/preview">About This Preview</Link>}
        </>
      }
      showcase={
        route.error ? (
          <div className="foundry-home-load-state">
            <ErrorBox error={route.error} />
            <button
              type="button"
              className="foundry-home-link"
              onClick={() => void route.refresh()}
            >
              Retry Projects <ArrowRight size={16} />
            </button>
          </div>
        ) : route.loading && !spotlight ? (
          <p className="foundry-home-load-state" role="status">
            Loading Projects…
          </p>
        ) : spotlight ? (
          <ProjectSpotlight
            key={spotlight.project.id}
            project={spotlight.project}
          />
        ) : (
          <div className="foundry-home-load-state">
            <p>Explore projects, or give your own idea a place to begin.</p>
            <Link className="foundry-home-link" to="/projects">
              Browse Projects <ArrowRight size={18} />
            </Link>
          </div>
        )
      }
    />
  );
}
