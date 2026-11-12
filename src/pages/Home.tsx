import { useState } from "react";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight } from "@phosphor-icons/react";
import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PersonCard, ProjectCard } from "../components/ui";
import { Carousel } from "../components/Carousel";
import { authenticationPath } from "../domain/application";
import { homeProjects, projectSearchPath } from "../domain/home";
import { HomeView, type HomePeopleState } from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { NextSteps } from "../onboarding/NextSteps";
import { isDemoMode } from "../services/api";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";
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
  // One bounded public-directory read, independent of the spotlight's owners.
  // It starts in the same loading state as the server's anonymous first paint.
  const people = useExpansion("catalog:true:home", () =>
    services.catalog.people({ page: 1, pageSize: 3, publicOnly: true, excludeSelf: true }),
  );
  const publicPeople =
    people.data?.items.filter(
      (profile) =>
        profile.visibility === "public" &&
        !excludedPeople.includes(profile.id),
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
                {publicPeople.map((profile) => (
                  <PersonCard key={profile.id} person={profile} />
                ))}
              </RelatedData>
            ),
          }
        : { status: "empty" };
  const featured = homeProjects(
    data.projects,
    data.roles,
    excludedPeople,
    route.counts,
  ).map(({ project }) => project);
  return (
    <HomeView
      start={start}
      alloy={alloy}
      hero={<HomeHero start={start} />}
      peopleState={peopleState}
      nextSteps={<NextSteps key={data.session.profileId || "public"} />}
      query={query}
      onQueryChange={(event) => setQuery(event.target.value)}
      onSearch={(event) => {
        event.preventDefault();
        navigate(projectSearchPath(query));
      }}
      previewLinks={
        <>{isDemoMode && <Link to="/preview">About This Preview</Link>}</>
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
        ) : route.loading && !featured.length ? (
          <SectionLoader className="foundry-home-loading" label="Loading Projects…" />
        ) : featured.length ? (
          <Carousel
            className="foundry-project-carousel"
            label="Projects Recruiting Now"
            itemLabel="Project"
            items={featured}
            getKey={(project) => project.id}
            render={(project) => <ProjectCard project={project} variant="spotlight" />}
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
