import { useState } from "react";
import { useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight } from "@phosphor-icons/react";
import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PersonCard, ProjectCard } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { homeProjects, projectSearchPath } from "../domain/home";
import { HomeView, type HomePeopleState } from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { NextSteps } from "../onboarding/NextSteps";

import { SectionLoader } from "../components/loading/Loaders";

export function Home() {
  const { data, services, mfaChallenge } = useApp(),
    person = usePerson(),
    route = useRouteData(),
    navigate = useNavigate();
  const [query, setQuery] = useState("");
  const start =
    person && !mfaChallenge
      ? "/projects/new"
      : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry", "/projects/new");
  const blockedIds = data.blockedPeople.map(person => person.id);
  const excludedProjectOwners = [
    ...blockedIds,
    ...(data.session.profileId ? [data.session.profileId] : [])
  ];
  // One bounded public-directory read, independent of the spotlight's owners.
  // Public profiles (including your own if set to Public) appear here.
  const people = useExpansion("catalog:true:home", () =>
    services.catalog.people({ page: 1, pageSize: 3, publicOnly: true })
  );
  const publicPeople =
    people.data?.items.filter(
      profile => profile.visibility === "public" && !blockedIds.includes(profile.id)
    ) || [];
  const peopleState: HomePeopleState = people.error
    ? { status: "error", retry: () => void people.refresh() }
    : !people.data
      ? { status: "loading" }
      : publicPeople.length
        ? {
            status: "populated",
            content: (
              <RelatedData related={people.data.related}>
                {publicPeople.map(profile => (
                  <PersonCard key={profile.id} person={profile} />
                ))}
              </RelatedData>
            )
          }
        : { status: "empty" };
  const featured = homeProjects(data.projects, data.roles, excludedProjectOwners, route.counts).map(
    ({ project }) => project
  );
  // The first recruiting project sits beside the hero; up to three more fill the discovery row.
  const [lead, ...more] = featured;
  return (
    <HomeView
      start={start}
      hero={<HomeHero start={start} />}
      spotlight={
        lead ? (
          <aside className="foundry-home-spotlight" aria-label="Recruiting Now">
            <ProjectCard project={lead} variant="spotlight" />
          </aside>
        ) : undefined
      }
      peopleState={peopleState}
      nextSteps={<NextSteps key={data.session.profileId || "public"} dismissible />}
      query={query}
      onQueryChange={event => setQuery(event.target.value)}
      onSearch={event => {
        event.preventDefault();
        navigate(projectSearchPath(query));
      }}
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
        ) : route.loading && !featured.length ? (
          <SectionLoader className="foundry-home-loading" label="Loading Projects…" />
        ) : more.length ? (
          <ul className="foundry-project-row" data-count={Math.min(more.length, 3)} aria-label="More Projects Recruiting Now">
            {more.slice(0, 3).map(project => (
              <li key={project.id}>
                <ProjectCard project={project} variant="gallery" />
              </li>
            ))}
          </ul>
        ) : undefined
      }
    />
  );
}
