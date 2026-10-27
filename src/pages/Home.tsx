import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, MagnifyingGlass } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { marketplaceServices } from "../services/marketplace";
import { Avatar, Badge, ProjectMedia } from "../components/ui";
import { DataState, recordPath, label } from "../components/ExpansionUI";
import { HomeNews } from "../components/News";
import { SessionCard } from "../components/SessionCard";
import { MarketCard } from "../components/MarketplaceUI";
import { homeProjects, homePeople, projectSearchPath } from "../domain/home";

function SectionHeading({
  title,
  to,
  action,
}: {
  title: string;
  to: string;
  action: string;
}) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      <Link className="text-link" to={to}>
        {action}
        <ArrowRight size={17} />
      </Link>
    </div>
  );
}
function HomeEmpty({ children }: { children: ReactNode }) {
  return <p className="home-empty">{children}</p>;
}
export function Home() {
  const { data } = useApp(),
    navigate = useNavigate();
  const [query, setQuery] = useState("");
  const excludedPeople = [
    ...data.blockedPeople.map((p) => p.id),
    ...(data.session.profileId ? [data.session.profileId] : []),
  ];
  const projects = homeProjects(data.projects, data.roles, excludedPeople),
    people = homePeople(data.profiles, excludedPeople);
  const resources = useExpansion("home-resources", () =>
    expansionServices.community.list("resources", {
      scope: "directory",
      pageSize: 2,
    }),
  );
  const sessions = useExpansion("home-sessions", () =>
    expansionServices.community.list("sessions", {
      scope: "directory",
      upcoming: true,
      pageSize: 2,
    }),
  );
  const products = useExpansion("home-marketplace", () =>
    marketplaceServices.search({ page: 1, pageSize: 3, sort: "recent" }),
  );
  return (
    <div className="home-page container">
      <div className="home-main">
        <header className="home-welcome">
          <h1>Welcome to Foundry</h1>
          <p>A place to make games, build software, and find your people.</p>
          <form
            className="home-search"
            role="search"
            aria-label="Find a Project"
            onSubmit={(event) => {
              event.preventDefault();
              navigate(projectSearchPath(query));
            }}
          >
            <MagnifyingGlass size={20} aria-hidden="true" />
            <label className="sr-only" htmlFor="home-project-search">
              Find a Project to Join
            </label>
            <input
              id="home-project-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a Project to Join"
              maxLength={200}
            />
            <button
              type="submit"
              className="icon-button"
              aria-label="Search Projects"
            >
              <ArrowRight size={22} />
            </button>
          </form>
        </header>
        <HomeNews />
        <section
          className="home-section"
          aria-labelledby="home-project-heading"
        >
          <div className="section-heading">
            <h2 id="home-project-heading">Find Your Next Collaboration</h2>
            <Link className="text-link" to="/projects">
              All Projects <ArrowRight size={17} />
            </Link>
          </div>
          {!projects.length && (
            <HomeEmpty>
              No projects seeking collaborators right now.{" "}
              <Link to="/projects">Explore Projects</Link> or{" "}
              <Link to="/projects/new">Start a Project</Link>.
            </HomeEmpty>
          )}
          {projects.map(({ project, role }) => (
            <article
              className={`home-project-row ${project.cover ? "with-media" : ""}`}
              key={project.id}
            >
              {project.cover && (
                <Link
                  className="home-project-media"
                  to={`/projects/${project.id}`}
                >
                  <ProjectMedia project={project} />
                </Link>
              )}
              <div className="home-project-copy">
                <h3>
                  <Link to={`/projects/${project.id}`}>{project.name}</Link>
                </h3>
                <p>{project.tagline}</p>
                {project.demo && <Badge>Demo Project</Badge>}
              </div>
              <div className="home-project-opening">
                <Link
                  className="text-link"
                  to={
                    role
                      ? `/projects/${project.id}/roles/${role.id}`
                      : `/projects/${project.id}#roles`
                  }
                >
                  {role?.title || "Explore the Opportunity"}
                  <ArrowRight size={18} />
                </Link>
                <p>{role?.description || project.interestNeeds}</p>
              </div>
            </article>
          ))}
        </section>
        <section className="home-section home-marketplace">
          <SectionHeading
            title="Made by the Community"
            to="/marketplace"
            action="Marketplace"
          />
          <DataState
            loading={products.loading}
            error={products.error}
            retry={() => void products.refresh()}
          >
            {products.data &&
              (products.data.items.length ? (
                <div className="home-products">
                  {products.data.items.map((product) => (
                    <MarketCard product={product} key={product.id} />
                  ))}
                </div>
              ) : (
                <HomeEmpty>
                  No products published yet.{" "}
                  <Link to="/marketplace">Explore Marketplace</Link>.
                </HomeEmpty>
              ))}
          </DataState>
        </section>
      </div>
      <aside className="home-supporting">
        <section className="home-section home-collaborators">
          <h2>Meet Someone Worth Building With</h2>
          <p className="muted">Good work starts with a conversation.</p>
          {!people.length && (
            <HomeEmpty>
              No public profiles available to collaborate right now.
            </HomeEmpty>
          )}
          {people.map((person) => (
            <article className="home-person" key={person.id}>
              <Link
                to={`/people/${person.id}`}
                aria-label={`View ${person.name}`}
              >
                <Avatar person={person} />
              </Link>
              <div>
                <h3>
                  <Link to={`/people/${person.id}`}>{person.name}</Link>
                </h3>
                <p>{person.headline}</p>
                {person.demo && <Badge>Demo Profile</Badge>}
              </div>
              <Link
                className="icon-button"
                to={`/people/${person.id}`}
                aria-label={`View ${person.name}'s Profile`}
              >
                <ArrowRight size={19} />
              </Link>
            </article>
          ))}
          <Link className="text-link" to="/people">
            Explore People <ArrowRight size={18} />
          </Link>
        </section>
        <section className="home-section home-learning">
          <h2>Learn With the Community</h2>
          <DataState
            loading={sessions.loading}
            error={sessions.error}
            retry={() => void sessions.refresh()}
          >
            {sessions.data &&
              (sessions.data.items.length ? (
                sessions.data.items.map((session) => (
                  <SessionCard session={session} key={session.id} compact />
                ))
              ) : (
                <HomeEmpty>No upcoming sessions or challenges.</HomeEmpty>
              ))}
          </DataState>
          <Link className="text-link" to="/learning/sessions">
            Sessions & Challenges <ArrowRight size={17} />
          </Link>
          <div className="home-resources">
            <DataState
              loading={resources.loading}
              error={resources.error}
              retry={() => void resources.refresh()}
            >
              {resources.data &&
                (resources.data.items.length ? (
                  resources.data.items.map((resource) => (
                    <article className="home-resource" key={resource.id}>
                      <BookOpen size={28} aria-hidden="true" />
                      <div>
                        <h3>
                          <Link to={recordPath("resources", resource.id)}>
                            {resource.title}
                          </Link>
                        </h3>
                        <p>
                          {label(resource.kind)} · {label(resource.access)}
                          {resource.demo ? " · Demo" : ""}
                        </p>
                      </div>
                    </article>
                  ))
                ) : (
                  <HomeEmpty>
                    Start with a practical guide to{" "}
                    <Link to="/learning/start/join">joining a project</Link> or{" "}
                    <Link to="/learning/start/project">preparing your own</Link>
                    .
                  </HomeEmpty>
                ))}
            </DataState>
          </div>
          <Link className="text-link" to="/learning">
            Explore Learning <ArrowRight size={18} />
          </Link>
        </section>
      </aside>
    </div>
  );
}
