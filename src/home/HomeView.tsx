import { FoundryFooter } from "../components/FoundryFooter";
import {
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  MagnifyingGlass,
  Tag,
  UserCircle,
  Users
} from "@/components/icons";
import { SectionLoader } from "../components/loading/Loaders";
import { alloyPath, playUrl } from "../domain/origins";
import { AlloyMark } from "../alloy/AlloyBrand";
import { GlintMark } from "../play/brand";
import { AlloyShowcase } from "./AlloyShowcase";
import { usePublicMetrics } from "./metrics";

/** Foundry's four sections. Each row says what its section holds once the public totals arrive,
 * and what the section is for until then or while it is still empty. */
const sections = [
  {
    key: "projects",
    title: "Projects & Roles",
    summary: "Post what you're building, set clear terms, and recruit collaborators with verified credit.",
    to: "/projects",
    Icon: Users,
    singular: "project",
    plural: "projects"
  },
  {
    key: "people",
    title: "People",
    summary: "Find indie engineers, artists, designers, and audio creators open to teaming up.",
    to: "/people",
    Icon: UserCircle,
    singular: "person with a public profile",
    plural: "people with public profiles"
  },
  {
    key: "products",
    title: "Marketplace",
    summary: "Free and paid dev tools, hooks, and game kits checked with Package X-Ray before delivery.",
    to: "/marketplace",
    Icon: Tag,
    singular: "product",
    plural: "products"
  },
  {
    key: "learning",
    title: "Learning",
    summary: "Practical courses, starter resources, sessions, and challenges built around shipping work.",
    to: "/learning",
    Icon: BookOpen,
    singular: "course or resource",
    plural: "courses and resources"
  }
] as const;

const dispatches = [
  {
    title: "Courses built around shipping work",
    summary:
      "Lessons with real code, asset files, and project checkpoints from working engineers and artists.",
    to: "/learning/courses",
    label: "Explore Courses"
  },
  {
    title: "Inspectable dev tools, hooks and game kits",
    summary:
      "Every download runs through Package X-Ray file inspection before delivery. Paid releases pay out directly to creators through Stripe.",
    to: "/marketplace",
    label: "Browse Marketplace"
  }
];

export type HomePeopleState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; retry?: () => void }
  | { status: "populated"; content: ReactNode };

export function HomePeople({ state }: { state: HomePeopleState }) {
  if (state.status === "loading") return <SectionLoader label="Loading People…" />;
  if (state.status === "empty")
    return (
      <p>
        No public profiles to display yet. <Link to="/people">Explore People</Link>
      </p>
    );
  if (state.status === "error")
    return (
      <div role="alert">
        <p>People could not be loaded.</p>
        {state.retry && (
          <button className="button subtle" type="button" onClick={state.retry}>
            Retry People
          </button>
        )}
      </div>
    );
  return <>{state.content}</>;
}

const formatter = new Intl.NumberFormat("en-US");

/** The doors into Foundry's sections, with what each holds today. Beside the headline it is a
 * column; under a recruiting project it runs across the sheet. */
function FoundryToday({ across = false }: { across?: boolean }) {
  const { data } = usePublicMetrics();
  return (
    <nav className={`front-today${across ? " is-across" : ""}`} aria-label="On Foundry today">
      <p className="front-today-head">On Foundry today</p>
      <ul>
        {sections.map(({ key, title, summary, to, Icon, singular, plural }) => {
          const total = data?.[key] ?? 0;
          return (
            <li key={key}>
              <Link to={to}>
                <span className="front-today-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <span className="front-today-copy">
                  <strong>{title}</strong>
                  <span>
                    {total > 0
                      ? `${formatter.format(total)} ${total === 1 ? singular : plural}`
                      : summary}
                  </span>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Foundry's front page: the headline beside what Foundry holds today (or the project recruiting
 * now), the three apps, the people, the open-role index beside Learning and the Marketplace, the
 * Workbench example, and a closing invitation. */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  nextSteps,
  roles,
  query = "",
  onQueryChange,
  onSearch
}: {
  start: string;
  hero: ReactNode;
  /** The lead project, when one is recruiting. It takes the place beside the headline and the
   * section doors move under it. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  nextSteps?: ReactNode;
  /** Rows of the open-role index, or its loading and error states. */
  roles?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className="front-lead">
          {hero}
          {spotlight ? (
            <aside className="front-plate" aria-label="Recruiting Now">
              <p className="foundry-kicker">Recruiting now</p>
              {spotlight}
            </aside>
          ) : (
            <FoundryToday />
          )}
        </div>
        {spotlight && <FoundryToday across />}

        {nextSteps && <div className="front-next-steps">{nextSteps}</div>}

        <section className="front-family" aria-labelledby="front-family-title">
          <header className="front-section-head">
            <h2 id="front-family-title">One account, three apps</h2>
          </header>
          <div className="front-family-set">
            <Link className="front-family-foundry" to="/marketplace">
              <span className="front-family-brand">
                <span className="front-family-name">Foundry</span>
              </span>
              <h3>Team up, learn, and sell.</h3>
              <p>
                Team up on real projects, take hands-on courses, and grab vetted tools and assets.
              </p>
              <span className="front-family-link">
                Explore Marketplace <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
            <a
              className="front-family-alloy"
              href={alloyPath("/alloy")}
              target="_blank"
              rel="noopener noreferrer"
              suppressHydrationWarning
            >
              <span className="front-family-brand">
                <AlloyMark />
                <span className="front-family-name">Alloy</span>
              </span>
              <h3>Community feed, chat, and team workspaces.</h3>
              <p>
                Share progress on Pulse, message builders directly, and run project Hubs with
                Rooms, Kanban boards, and the Workbench.
              </p>
              <span className="front-family-link">
                Open Alloy <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </a>
            <a
              className="front-family-play"
              href={playUrl("/")}
              target="_blank"
              rel="noopener noreferrer"
              suppressHydrationWarning
            >
              <span className="front-family-brand">
                <GlintMark />
                <span className="front-family-name">Glint</span>
              </span>
              <h3>Indie games you play right in your browser.</h3>
              <p>
                Play free and paid browser games with zero downloads, or publish your own builds in
                Glint Studio.
              </p>
              <span className="front-family-link">
                Play on Glint <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </a>
          </div>
        </section>

        {peopleState.status !== "empty" && (
          <section className="front-people" aria-labelledby="home-people">
            <header className="front-section-head">
              <h2 id="home-people">People on Foundry</h2>
              <Link className="text-link" to="/people">
                Explore People <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </header>
            <div className="front-people-set">
              <HomePeople state={peopleState} />
            </div>
          </section>
        )}

        <section className="front-spread" aria-labelledby="foundry-discovery-title">
          <div className="front-roles">
            <header className="front-section-head">
              <h2 id="foundry-discovery-title">Open project roles</h2>
              <Link className="text-link" to="/projects">
                View All <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </header>
            {roles || (
              <p className="front-sparse">
                No open roles yet. Post a project to list the first role here.
              </p>
            )}
            <form
              action="/projects"
              method="get"
              className="front-search search-input"
              role="search"
              aria-label="Find a Project"
              onSubmit={onSearch}
            >
              <MagnifyingGlass size={18} aria-hidden="true" />
              <label className="sr-only" htmlFor="foundry-project-search">
                Search Projects
              </label>
              <input
                id="foundry-project-search"
                name="search"
                placeholder="Search projects, skills or roles"
                maxLength={200}
                value={onQueryChange ? query : undefined}
                defaultValue={onQueryChange ? undefined : query}
                onChange={onQueryChange}
              />
              <button type="submit" aria-label="Search Projects">
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </form>
            <nav className="front-topics" aria-label="Explore project topics">
              <Link to="/projects?search=Development">Development</Link>
              <Link to="/projects?search=Design">Design</Link>
              <Link to="/projects?search=Games">Games</Link>
              <Link to="/projects">All Projects</Link>
            </nav>
          </div>

          <aside className="front-dispatches" aria-label="Learning and Marketplace">
            {dispatches.map(item => (
              <article key={item.to}>
                <h3>
                  <Link to={item.to}>{item.title}</Link>
                </h3>
                <p>{item.summary}</p>
                <Link className="text-link" to={item.to}>
                  {item.label} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </aside>
        </section>

        <section className="front-workbench" aria-labelledby="foundry-collaboration-heading">
          <div className="front-workbench-copy">
            <h2 id="foundry-collaboration-heading">
              Keep discussions, files, and decisions in one workspace.
            </h2>
            <p>
              Keep versioned builds, timestamped audio and image feedback, room threads and task
              boards together inside Alloy without losing context across tools.
            </p>
            <Link className="text-link" to="/help/foundry/how-it-works">
              See How Foundry and Alloy Work <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <AlloyShowcase />
        </section>

        <section className="front-closing" aria-labelledby="foundry-closing-heading">
          <div className="front-closing-band">
            <h2 id="foundry-closing-heading">Ready to build, learn, or play?</h2>
            <p>Use one free account across Foundry, Alloy, and Glint.</p>
            <div className="front-actions">
              <Link className="button large" to={start}>
                {start.startsWith("/register") ? "Create Free Account" : "Start a Project"}{" "}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="text-link" to="/marketplace">
                Browse Marketplace <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      <FoundryFooter marketing />
    </div>
  );
}
