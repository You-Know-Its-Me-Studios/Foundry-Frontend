import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Folder,
  MagnifyingGlass,
  Users,
} from "@phosphor-icons/react";
import { useRouteData } from "../app/data";
import { useApp, usePerson } from "../app/state";
import { Badge, ErrorBox } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { homeProjects, projectSearchPath } from "../domain/home";
import type { Project } from "../domain/models";
import { HomeHero } from "../home/HomeHero";
import { NextSteps } from "../onboarding/NextSteps";
import { isDemoMode, isDemoSite } from "../services/api";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";

const destinations = [
  {
    path: "/projects",
    title: "Projects",
    description:
      "Find a project that needs what you bring, or give your own idea a starting point.",
    icon: Folder,
  },
  {
    path: "/people",
    title: "People",
    description:
      "Discover collaborators through their skills, interests and work.",
    icon: Users,
  },
  {
    path: "/learning",
    title: "Learning",
    description: "Build your skills with courses and practical resources.",
    icon: BookOpen,
  },
  {
    path: "/marketplace",
    title: "Marketplace",
    description: "Find creative products and resources for the work ahead.",
    icon: ArrowUpRight,
  },
];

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
          {project.demo && <Badge>Demo Project</Badge>}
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

/** An illustrative contribution, never a live Workbench or a record-creation control. */
function CollaborationExample() {
  return (
    <figure
      className="foundry-collaboration-example"
      aria-label="Illustrative Workbench for the Example Project Night Signal"
    >
      <div className="foundry-example-toolbar">
        <span>
          <img
            src="/media/alloy-emblem.svg?v=amber"
            alt=""
            width="20"
            height="20"
          />{" "}
          Alloy
        </span>
        <span>Night Signal / Workbench</span>
      </div>
      <div className="foundry-contribution">
        <p className="foundry-example-label">Audio Contribution</p>
        <h3>Radio Room Ambience</h3>
        <svg
          viewBox="0 0 640 150"
          role="img"
          aria-label="Illustrative Audio Waveform"
        >
          <line
            x1="0"
            x2="640"
            y1="75"
            y2="75"
            stroke="currentColor"
            opacity=".15"
          />
          {Array.from({ length: 80 }, (_, index) => {
            const height =
              8 +
              Math.abs(Math.sin(index * 0.61) * Math.sin(index * 0.13 + 0.7)) *
                108;
            return (
              <rect
                key={index}
                x={index * 8 + 1}
                y={(150 - height) / 2}
                width="3"
                height={height}
                rx="1.5"
              />
            );
          })}
        </svg>
        <div className="foundry-contribution-meta">
          <span>Iteration 2</span>
          <span>Dial Layer + Room Tone</span>
        </div>
      </div>
      <div className="foundry-contribution-feedback">
        <span className="foundry-feedback-dot" aria-hidden="true" />
        <div>
          <p>“Keep the dial clicks clear.”</p>
          <span>
            The next iteration separates the dial layer from the room tone.
          </span>
        </div>
      </div>
      <figcaption>
        Illustrative Workbench · Example Project: Night Signal
      </figcaption>
    </figure>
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
    <div className="foundry-home-page">
      <HomeHero start={start} />
      <div className="foundry-home-next-steps">
        <NextSteps />
      </div>
      <section
        className="foundry-home-introduction foundry-home-section"
        aria-labelledby="foundry-introduction-heading"
      >
        <p className="foundry-home-kicker">A Place to Begin. Room to Grow.</p>
        <div>
          <h2 id="foundry-introduction-heading">
            Good Work Starts With an Idea.
            <br />
            <span>It Grows With People.</span>
          </h2>
          <p>
            Bring a brief, a skill or a question. Foundry connects projects,
            collaborators, learning and creative resources, so you can take the
            next step.
          </p>
        </div>
      </section>
      <section
        className="foundry-home-collaboration foundry-home-section"
        aria-labelledby="foundry-collaboration-heading"
      >
        <div className="foundry-collaboration-copy">
          <p className="foundry-home-kicker">
            From Finding People to Making Together
          </p>
          <h2 id="foundry-collaboration-heading">
            Find Your Team.
            <br />
            <span>Find Your Flow.</span>
          </h2>
          <p>
            Meet through Foundry. Bring the conversation into Alloy, where Hubs,
            Rooms and the Workbench give your team a place to develop the work.
          </p>
          <ol className="foundry-collaboration-steps">
            <li>
              <span>01</span>
              <div>
                <h3>Gather Around the Idea</h3>
                <p>Share your project and the skills you need.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Make Space for the Work</h3>
                <p>Discuss in Rooms. Bring contributions into the Workbench.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>Move It Forward</h3>
                <p>
                  Give feedback, develop iterations and track tasks on your
                  Hub’s Kanban Board.
                </p>
              </div>
            </li>
          </ol>
          <a
            className="foundry-home-link"
            href={alloy}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Alloy <ArrowUpRight size={18} />
            <span className="sr-only"> in a New Tab</span>
          </a>
        </div>
        <CollaborationExample />
      </section>
      <section
        className="foundry-home-explore foundry-home-section"
        aria-labelledby="foundry-explore-heading"
      >
        <div className="foundry-home-section-heading">
          <div>
            <p className="foundry-home-kicker">Choose Your Starting Point</p>
            <h2 id="foundry-explore-heading">What Will You Bring?</h2>
          </div>
          <form
            className="foundry-home-search"
            role="search"
            aria-label="Find a Project"
            onSubmit={(event) => {
              event.preventDefault();
              navigate(projectSearchPath(query));
            }}
          >
            <MagnifyingGlass size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor="foundry-project-search">
              Search Projects
            </label>
            <input
              id="foundry-project-search"
              placeholder="Find a project"
              maxLength={200}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="submit" aria-label="Search Projects">
              <ArrowRight size={19} />
            </button>
          </form>
        </div>
        <div className="foundry-explore-list">
          {destinations.map(
            ({ path, title, description, icon: Icon }, index) => (
              <Link key={path} className="foundry-explore-row" to={path}>
                <span className="foundry-explore-number">0{index + 1}</span>
                <Icon size={24} weight="light" aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
                <ArrowUpRight
                  className="foundry-explore-arrow"
                  size={24}
                  aria-hidden="true"
                />
              </Link>
            ),
          )}
        </div>
      </section>
      <section
        className="foundry-home-showcase foundry-home-section"
        aria-labelledby="foundry-showcase-heading"
      >
        <div className="foundry-home-section-heading">
          <div>
            <p className="foundry-home-kicker">Work With a Starting Point</p>
            <h2 id="foundry-showcase-heading">An Idea Taking Shape.</h2>
          </div>
          <Link className="foundry-home-link" to="/projects">
            All Projects <ArrowRight size={18} />
          </Link>
        </div>
        {route.error ? (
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
        )}
      </section>
      <section
        className="foundry-home-closing foundry-home-section"
        aria-labelledby="foundry-closing-heading"
      >
        <p className="foundry-home-kicker">Idea → Team → Create → Share</p>
        <h2 id="foundry-closing-heading">
          The Next Thing You Make
          <br />
          <span>Starts Somewhere.</span>
        </h2>
        <div className="foundry-home-actions">
          <Link className="foundry-home-primary" to={start}>
            Start a Project <ArrowRight size={18} />
          </Link>
          <Link className="foundry-home-link" to="/projects">
            Find a Project to Join <ArrowRight size={18} />
          </Link>
        </div>
        <Link className="foundry-home-pricing" to="/pricing">
          Explore Foundry Plans <ArrowUpRight size={15} />
        </Link>
      </section>
      <footer className="foundry-home-footer">
        <div className="foundry-home-footer-intro">
          <Link
            to="/"
            className="foundry-home-wordmark"
            aria-label="Foundry Home"
          >
            <img
              src="/media/foundry-mark.webp?v=amber"
              alt=""
              width="30"
              height="34"
            />
            <span>foundry</span>
          </Link>
          <p>From Idea to Finished Work.</p>
        </div>
        <nav aria-label="Explore Foundry">
          <strong>Explore</strong>
          <Link to="/projects">Projects</Link>
          <Link to="/people">People</Link>
          <Link to="/learning">Learning</Link>
          <Link to="/marketplace">Marketplace</Link>
          <a href={alloy} target="_blank" rel="noopener noreferrer">
            Alloy <ArrowUpRight size={13} />
            <span className="sr-only"> in a New Tab</span>
          </a>
        </nav>
        <nav aria-label="About Foundry">
          <strong>Foundry</strong>
          <Link to="/about">About</Link>
          <Link to="/how-it-works">How It Works</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/news">News</Link>
          <Link to="/help">Help & FAQ</Link>
        </nav>
        <nav aria-label="Foundry Policies">
          <strong>The Details</strong>
          <Link to="/guidelines">Community Guidelines</Link>
          <Link to="/terms">Terms of Service</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/commercial-access-agreement">
            Commercial Access Agreement
          </Link>
          {isDemoSite && <a href="https://joinfoundry.xyz">Live Foundry</a>}
          {isDemoMode && <Link to="/preview">About This Preview</Link>}
        </nav>
        <div className="foundry-home-footer-bottom">
          <small>© {new Date().getFullYear()} Foundry</small>
          <span>Bring Your Idea. Build What Comes Next.</span>
        </div>
      </footer>
    </div>
  );
}
