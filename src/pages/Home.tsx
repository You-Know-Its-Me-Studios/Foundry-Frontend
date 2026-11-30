import { useState } from "react";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PersonCard, ProjectCard } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { isRecruitingRole, weeklySummary } from "../domain/collaboration";
import { homeProjects, projectSearchPath } from "../domain/home";
import { enumLabel } from "../domain/labels";
import type { Project, Role } from "../domain/models";
import { HomeView, type HomePeopleState } from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { NextSteps } from "../onboarding/NextSteps";

import { SectionLoader } from "../components/loading/Loaders";

/** One open role as a row of the front page's index: the role, its project, and the terms a
 * reader weighs before opening it. Only facts the role's own record supplies are shown. */
function RoleRow({ project, role }: { project: Project; role: Role }) {
  const commitment = role.terms ? weeklySummary(role.terms) : "";
  const compensation = role.compensation?.kinds?.length
    ? role.compensation.kinds.map(enumLabel).join(" · ")
    : "";
  const to = `/projects/${project.id}/roles/${role.id}`;
  return (
    <li className="front-role">
      <div className="front-role-copy">
        <h3>
          <Link to={to}>{role.title}</Link>
        </h3>
        <p>
          <Link to={`/projects/${project.id}`}>{project.name}</Link>
          {project.tagline ? ` · ${project.tagline}` : ""}
        </p>
      </div>
      <dl className="front-role-facts">
        {role.discipline && (
          <div>
            <dt>Discipline</dt>
            <dd>{enumLabel(role.discipline)}</dd>
          </div>
        )}
        {commitment && (
          <div>
            <dt>Commitment</dt>
            <dd>{commitment}</dd>
          </div>
        )}
        {compensation && (
          <div>
            <dt>Compensation</dt>
            <dd>{compensation}</dd>
          </div>
        )}
      </dl>
      <Link className="text-link front-role-action" to={to}>
        View role <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </li>
  );
}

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
                  <PersonCard key={profile.id} person={profile} variant="gallery" />
                ))}
              </RelatedData>
            )
          }
        : { status: "empty" };
  const featured = homeProjects(data.projects, data.roles, excludedProjectOwners, route.counts);
  // The first recruiting project sits beside the lead as its plate.
  const lead = featured[0]?.project;
  // Every recruiting role of the featured projects, up to six rows.
  const openRoles = featured
    .flatMap(({ project }) =>
      data.roles
        .filter(
          role =>
            role.projectId === project.id &&
            isRecruitingRole(project, role, route.counts?.[`role:${role.id}`] || 0)
        )
        .map(role => ({ project, role }))
    )
    .slice(0, 6);
  const resumeDraft =
    person && !mfaChallenge
      ? data.projects.find(project => project.ownerId === person.id && project.status === "draft") || null
      : null;
  return (
    <HomeView
      start={start}
      hero={<HomeHero start={start} resumeDraft={resumeDraft ? { id: resumeDraft.id, name: resumeDraft.name } : null} />}
      spotlight={lead ? <ProjectCard project={lead} variant="spotlight" /> : undefined}
      peopleState={peopleState}
      nextSteps={<NextSteps key={data.session.profileId || "public"} dismissible mobileCollapsible />}
      query={query}
      onQueryChange={event => setQuery(event.target.value)}
      onSearch={event => {
        event.preventDefault();
        navigate(projectSearchPath(query));
      }}
      roles={
        route.error ? (
          <div className="front-load-state">
            <ErrorBox error={route.error} />
            <button type="button" className="text-link" onClick={() => void route.refresh()}>
              Retry Projects <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        ) : route.loading && !featured.length ? (
          <SectionLoader className="front-loading" label="Loading Open Roles…" />
        ) : openRoles.length ? (
          <ul className="front-role-index" aria-label="Open Roles">
            {openRoles.map(({ project, role }) => (
              <RoleRow key={role.id} project={project} role={role} />
            ))}
          </ul>
        ) : undefined
      }
    />
  );
}
