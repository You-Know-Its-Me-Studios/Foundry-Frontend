import { useState } from "react";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useRouteData } from "../app/data";
import { useApp, usePerson } from "../app/state";
import { Badge, ErrorBox, ProjectMedia, PersonCard } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { projectCoverMediaId } from "../domain/project-media";
import { homeProjects, projectSearchPath } from "../domain/home";
import type { Project } from "../domain/models";
import { HomeView } from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { NextSteps } from "../onboarding/NextSteps";
import { isDemoMode } from "../services/api";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";

function ProjectSpotlight({ project, needed = [] }: { project: Project; needed?: string[] }) {
  const image = projectCoverMediaId(project) || project.cover;
  return (
    <article
      className={`foundry-project-spotlight${image ? " has-image" : ""}`}
    >
      <Link className="foundry-project-image" to={`/projects/${project.id}`} tabIndex={-1} aria-hidden="true">
        {image ? <ProjectMedia project={project} retryable={false} /> : <span>{project.name.slice(0, 2).toUpperCase()}</span>}
      </Link>
      <div className="foundry-project-copy">
        <div className="foundry-spotlight-label">
          <p className="foundry-home-kicker">Project Spotlight</p>
          {project.demo && <Badge>Demo</Badge>}
        </div>
        <h2>
          <Link to={`/projects/${project.id}`}>{project.name}</Link>
        </h2>
        {project.tagline && <p>{project.tagline}</p>}{needed.length > 0 && <p className="foundry-spotlight-contribution">Open Roles: {needed.join(" · ")}</p>}
        <Link className="foundry-home-link" to={`/projects/${project.id}`}>
          View project <ArrowUpRight size={18} />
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
  const [spotlight] = homeProjects(data.projects, data.roles, excludedPeople, route.counts);
  return (
    <HomeView
      start={start}
      alloy={alloy}
      hero={<HomeHero start={start} />}
      people={data.profiles.filter(profile => profile.visibility === "public" && !excludedPeople.includes(profile.id)).slice(0,3).map(profile => <PersonCard key={profile.id} person={profile}/>)}
      nextSteps={<NextSteps key={data.session.profileId || "public"} />}
      query={query}
      onQueryChange={(event) => setQuery(event.target.value)}
      onSearch={(event) => {
        event.preventDefault();
        navigate(projectSearchPath(query));
      }}
      previewLinks={
        <>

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
            needed={data.roles.filter(role => role.projectId === spotlight.project.id && role.status === "open").map(role => role.title).slice(0,3)}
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
