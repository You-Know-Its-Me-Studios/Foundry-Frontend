import { FoundryFooter } from "../components/FoundryFooter";
import {
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  BookOpen,
  Code,
  IdentificationCard,
  MagnifyingGlass,
  Play,
  ShieldCheck,
  Tag,
  Terminal,
  UserCircle,
  Users
} from "@/components/icons";
import { PackageXRayBadge } from "../components/BrandMarks";
import { SectionLoader } from "../components/loading/Loaders";
import { alloyPath, glintUrl } from "../domain/origins";
import { AlloyMark } from "../alloy/AlloyBrand";
import { FoundryMark } from "../components/FoundryBrand";
import { GlintMark } from "../glint/brand";
import { AlloyShowcase } from "./AlloyShowcase";
import { usePublicMetrics } from "./metrics";

/** Only replace helpful section summaries with live totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

/** Foundry's four sections. Each row keeps clear benefit copy until the category reaches
 * PUBLIC_METRIC_THRESHOLD, then displays live public counts. */
const sections = [
  {
    key: "projects",
    title: "Projects & Roles",
    summary: "Post what you're building, state the terms, and open roles for collaborators.",
    to: "/projects",
    Icon: Users,
    plural: "projects"
  },
  {
    key: "people",
    title: "People",
    summary: "Find indie engineers, artists, designers, and audio creators open to teaming up.",
    to: "/people",
    Icon: UserCircle,
    plural: "people with public profiles"
  },
  {
    key: "products",
    title: "Marketplace",
    summary: "Free and paid dev tools, hooks, and game kits checked with Package X-Ray before delivery.",
    to: "/marketplace",
    Icon: Tag,
    plural: "products"
  },
  {
    key: "learning",
    title: "Learning",
    summary: "Courses, starter resources, live sessions and practice challenges from other builders.",
    to: "/learning",
    Icon: BookOpen,
    plural: "courses and resources"
  }
] as const;

const instantWedges = [
  {
    kicker: "No login to try",
    title: "Free 3D Business Card Studio",
    summary:
      "Type your details, spin the live 3D card, and claim a shareable QR link, vCard, and 300-DPI print PDF for free.",
    tags: ["3D Interactive", "Live QR", "Free Forever"],
    to: "/try/business-card",
    action: "Try 3D Card Studio",
    Icon: IdentificationCard
  },
  {
    kicker: "No login to try",
    title: "GitHub Repo Importer",
    summary:
      "Paste any public GitHub URL to preview your Foundry project card, starter roles, and live README SVG milestone badge in seconds.",
    tags: ["Project Card", "Live SVG Badge", "Starter Roles"],
    to: "/try/github-import",
    action: "Preview a GitHub Repo",
    Icon: Code
  },
  {
    kicker: "No login to try",
    title: "Security Scanner (Package X-Ray)",
    summary:
      "Drop any .zip skill, MCP server, or asset pack to inspect readability, outbound network hosts, system touchpoints, and SHA-256 in memory.",
    tags: ["0 code executed", "Outbound hosts", "SHA-256"],
    to: "/try/package-xray",
    action: "Scan a ZIP Free",
    Icon: ShieldCheck
  },
  {
    kicker: "10-second setup",
    title: "Remote MCP Server Quickstart",
    summary:
      "Copy one command to connect Claude Code, Codex, Cursor, Claude.ai, or ChatGPT to 13 zero-auth tools and 50+ free workspace tools.",
    tags: ["Claude Code", "Codex", "Cursor", "ChatGPT"],
    to: "/mcp",
    action: "Connect Foundry MCP",
    Icon: Terminal
  }
] as const;

export type HomeMarketplaceItem = {
  id: string;
  title: string;
  priceLabel: string;
  categoryLabel: string;
};

export type HomeMarketplaceState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeMarketplaceItem[] };

/** Compact arcade viewport illustration for the Glint showcase card. */
function GlintMiniStage() {
  return (
    <svg
      className="front-glint-stage-svg"
      viewBox="0 0 360 112"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="front-glint-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#091318" />
          <stop offset="55%" stopColor="#122126" />
          <stop offset="100%" stopColor="#1a2c1c" />
        </linearGradient>
        <radialGradient id="front-glint-bloom" cx="72%" cy="38%" r="48%">
          <stop offset="0%" stopColor="#c8ff2e" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#091318" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="112" fill="url(#front-glint-sky)" />
      <rect width="360" height="112" fill="url(#front-glint-bloom)" />
      <g stroke="#29403e" strokeWidth="0.75" opacity="0.65">
        <line x1="0" y1="84" x2="360" y2="84" />
        <line x1="0" y1="98" x2="360" y2="98" />
        <line x1="56" y1="84" x2="26" y2="112" />
        <line x1="128" y1="84" x2="114" y2="112" />
        <line x1="202" y1="84" x2="212" y2="112" />
        <line x1="274" y1="84" x2="304" y2="112" />
      </g>
      <polygon points="0,84 52,58 106,72 162,48 228,66 292,38 360,56 360,84" fill="#0d191e" />
      <rect x="64" y="56" width="54" height="8" rx="3" fill="#c8ff2e" fillOpacity="0.82" />
      <rect x="148" y="42" width="44" height="8" rx="3" fill="#7ce8ff" fillOpacity="0.85" />
      <rect x="228" y="52" width="64" height="8" rx="3" fill="#c8ff2e" fillOpacity="0.7" />
      <circle cx="88" cy="46" r="6" fill="#f7ffde" stroke="#c8ff2e" strokeWidth="2" />
      <circle cx="260" cy="41" r="4" fill="#c8ff2e" />
      <circle cx="298" cy="24" r="1.5" fill="#e7eef4" opacity="0.8" />
      <circle cx="42" cy="22" r="1.3" fill="#c8ff2e" opacity="0.75" />
      <circle cx="196" cy="20" r="1.4" fill="#7ce8ff" opacity="0.8" />
    </svg>
  );
}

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

/** The doors into Foundry's sections, with clear benefit copy until a category reaches
 * PUBLIC_METRIC_THRESHOLD items. */
function FoundryToday({ across = false }: { across?: boolean }) {
  const { data } = usePublicMetrics();
  return (
    <nav className={`front-today${across ? " is-across" : ""}`} aria-label="On Foundry today">
      <p className="front-today-head">On Foundry today</p>
      <ul>
        {sections.map(({ key, title, summary, to, Icon, plural }) => {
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
                    {total >= PUBLIC_METRIC_THRESHOLD
                      ? `${formatter.format(total)} ${plural}`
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

/** Foundry's front page: the headline beside the live Alloy workspace showcase, the four section
 * doors, the 60-second instant wedges, the three apps, public builders, open roles beside live
 * Marketplace and Glint preview cards, and a closing invitation. */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
  nextSteps,
  roles,
  query = "",
  onQueryChange,
  onSearch
}: {
  start: string;
  hero: ReactNode;
  /** The lead project, when one is recruiting. Displayed above open project roles. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  nextSteps?: ReactNode;
  /** Rows of the open-role index, or its loading and error states. */
  roles?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div className="foundry-home-page">
      <div className="front-aurora" aria-hidden="true">
        <svg className="front-aurora-waves" viewBox="0 0 1440 520" preserveAspectRatio="none" focusable="false">
          <defs>
            <linearGradient id="foundry-ribbon-a" x1="0%" y1="30%" x2="100%" y2="70%">
              <stop offset="0%" stopColor="var(--glow-3)" stopOpacity="0" />
              <stop offset="28%" stopColor="var(--accent)" stopOpacity="0.58" />
              <stop offset="68%" stopColor="var(--glow-2)" stopOpacity="0.62" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="foundry-ribbon-b" x1="10%" y1="80%" x2="95%" y2="15%">
              <stop offset="0%" stopColor="var(--glow-2)" stopOpacity="0" />
              <stop offset="35%" stopColor="var(--glow-3)" stopOpacity="0.48" />
              <stop offset="72%" stopColor="var(--accent)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--glow-2)" stopOpacity="0" />
            </linearGradient>
            <filter id="foundry-ribbon-glow" x="-10%" y="-30%" width="120%" height="160%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>
          <path
            d="M-40 370 C 260 220, 560 440, 880 245 C 1100 112, 1300 165, 1480 95"
            fill="none"
            stroke="url(#foundry-ribbon-a)"
            strokeWidth="26"
            filter="url(#foundry-ribbon-glow)"
          />
          <path
            d="M-40 370 C 260 220, 560 440, 880 245 C 1100 112, 1300 165, 1480 95"
            fill="none"
            stroke="url(#foundry-ribbon-a)"
            strokeWidth="1.75"
          />
          <path
            d="M-60 420 C 310 315, 620 465, 960 285 C 1180 168, 1330 220, 1500 155"
            fill="none"
            stroke="url(#foundry-ribbon-b)"
            strokeWidth="18"
            filter="url(#foundry-ribbon-glow)"
          />
          <path
            d="M-60 420 C 310 315, 620 465, 960 285 C 1180 168, 1330 220, 1500 155"
            fill="none"
            stroke="url(#foundry-ribbon-b)"
            strokeWidth="1.25"
          />
        </svg>
      </div>
      <div className="front-sheet">
        <div className="front-lead">
          {hero}
          <aside className="front-lead-showcase" aria-label="Interactive Alloy workspace preview">
            <div className="front-lead-showcase-head">
              <span className="front-lead-kicker">Interactive preview · Zero sign-in required</span>
              <Link className="text-link front-lead-how" to="/help/foundry/how-it-works">
                How Foundry &amp; Alloy work <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <AlloyShowcase compact />
          </aside>
        </div>

        <FoundryToday across />

        {nextSteps && <div className="front-next-steps">{nextSteps}</div>}

        <section className="front-wedges" aria-labelledby="front-wedges-title">
          <header className="front-section-head">
            <div>
              <h2 id="front-wedges-title">Try free in 60 seconds</h2>
              <p className="front-section-sub">
                Built for shipping real software and indie games without slop, bloat, or paywalls on core tools.
              </p>
            </div>
            <Link className="text-link" to="/pricing">
              Compare Free &amp; Paid Plans <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </header>
          <div className="front-wedges-grid">
            {instantWedges.map(({ kicker, title, summary, tags, to, action, Icon }) => (
              <Link key={to} className="front-wedge-card" to={to}>
                <div className="front-wedge-top">
                  <span className="front-wedge-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <span className="front-wedge-kicker">{kicker}</span>
                </div>
                <h3>{title}</h3>
                <p>{summary}</p>
                <ul className="front-wedge-tags" aria-label={`${title} highlights`}>
                  {tags.map(tag => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
                <span className="front-wedge-link">
                  {action} <ArrowRight size={15} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="front-family" aria-labelledby="front-family-title">
          <header className="front-section-head">
            <h2 id="front-family-title">One account, three apps</h2>
          </header>
          <div className="front-family-set">
            <Link className="front-family-foundry" to="/marketplace">
              <span className="front-family-brand">
                <FoundryMark />
                <span className="front-family-name">Marketplace &amp; Security Scanner (Foundry)</span>
              </span>
              <h3>Build with a team and sell inspected dev tools.</h3>
              <p>
                Recruit collaborators, publish tools with 10% flat free-tier fees, and let our Security
                Scanner (Package X-Ray) inspect every Marketplace file before download.
              </p>
              <span className="front-family-link">
                Explore Marketplace <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
            <a className="front-family-alloy" href={alloyPath("/alloy")} suppressHydrationWarning>
              <span className="front-family-brand">
                <AlloyMark />
                <span className="front-family-name">Team Workspace (Alloy)</span>
              </span>
              <h3>Where your team talks, tracks tasks, and reviews builds.</h3>
              <p>
                Post devlogs on Pulse, message other builders, and run your project&apos;s Hub with
                Rooms, a Kanban board, visual Workbench diffs, and MCP agent file-scope locks.
              </p>
              <span className="front-family-link">
                Open Alloy <ArrowRight size={16} aria-hidden="true" />
              </span>
            </a>
            <a className="front-family-glint" href={glintUrl("/")} suppressHydrationWarning>
              <span className="front-family-brand">
                <GlintMark />
                <span className="front-family-name">Browser Arcade (Glint)</span>
              </span>
              <h3>Indie games that play instantly in your browser.</h3>
              <p>
                Play free and paid WebGL and HTML5 games without installing anything, join Game Jams,
                or ship multiplayer browser builds with the Glint SDK.
              </p>
              <span className="front-family-link">
                Play on Glint <ArrowRight size={16} aria-hidden="true" />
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
            {spotlight && (
              <aside className="front-plate front-spotlight-inline" aria-label="Recruiting Now">
                <p className="foundry-kicker">Recruiting now</p>
                {spotlight}
              </aside>
            )}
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

          <aside className="front-dispatches" aria-label="Marketplace and Glint previews">
            <article className="front-preview-card is-marketplace">
              <div className="front-preview-stage is-xray">
                <div className="front-preview-stage-bar">
                  <PackageXRayBadge size="large" iconSize={18} />
                  <span className="front-preview-status">
                    <ShieldCheck size={14} weight="fill" aria-hidden="true" />
                    Static inspection before download
                  </span>
                </div>
                {marketplaceState.status === "populated" ? (
                  <ul className="front-preview-rows" aria-label="Latest inspected Marketplace listings">
                    {marketplaceState.items.map(item => (
                      <li key={item.id}>
                        <Link to={`/marketplace/products/${encodeURIComponent(item.id)}`}>
                          <span className="front-preview-row-name">{item.title}</span>
                          <span className="front-preview-row-pills">
                            <span className="front-preview-pill">{item.priceLabel}</span>
                            <span className="front-preview-pill is-clean">{item.categoryLabel}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="front-preview-honest">
                    Every uploaded ZIP is statically checked for source readability, outbound network hosts,
                    system touchpoints, and SHA-256 before anyone downloads it. Try scanning your own archive
                    free right now.
                  </p>
                )}
              </div>
              <div className="front-preview-body">
                <h3>
                  <Link to="/marketplace">Security Scanner (Package X-Ray) verified dev tools and kits</Link>
                </h3>
                <p>
                  Inspect every release&apos;s file tree and security signals upfront. Free tools are ready now,
                  and paid listings start at 10% flat with zero per-sale surcharge (down to 3% on Studio).
                </p>
                <div className="front-preview-links">
                  <Link className="text-link" to="/marketplace">
                    Browse Marketplace <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link className="text-link" to="/marketplace?pricing=free">
                    Free Tools <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link className="text-link" to="/try/package-xray">
                    Scan a ZIP Free <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>

            <article className="front-preview-card is-glint">
              <div className="front-preview-stage is-arcade">
                <GlintMiniStage />
                <span className="front-glint-stage-pill is-top">
                  <GlintMark decorative />
                  <span>Glint Arcade</span>
                </span>
                <span className="front-glint-stage-pill is-bottom">
                  <Play size={12} weight="fill" aria-hidden="true" />
                  <span>Instant browser play · 0 installs</span>
                </span>
              </div>
              <div className="front-preview-body">
                <h3>
                  <a href={glintUrl("/")} suppressHydrationWarning>
                    Playable indie browser games on Glint
                  </a>
                </h3>
                <p>
                  Launch WebGL and HTML5 games right in your tab with cloud saves, join weekend Game
                  Jams, or ship your own playable builds in Glint Studio.
                </p>
                <div className="front-preview-links">
                  <a className="text-link" href={glintUrl("/")} suppressHydrationWarning>
                    Play on Glint <ArrowRight size={16} aria-hidden="true" />
                  </a>
                  <Link className="text-link" to="/jams">
                    Explore Game Jams <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          </aside>
        </section>

        <section className="front-closing" aria-labelledby="foundry-closing-heading">
          <div className="front-closing-band">
            <h2 id="foundry-closing-heading">Ready to build, learn, or play?</h2>
            <p>Use one free account across Foundry, Alloy, and Glint.</p>
            <div className="front-actions">
              <Link className="button large" to={start}>
                {start.startsWith("/register")
                  ? "Create Free Account"
                  : start.startsWith("/sign-in/mfa")
                    ? "Complete Sign-In"
                    : "Start a Project"}{" "}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="text-link" to="/try/business-card">
                Try 3D Card Free <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      <FoundryFooter marketing />
    </div>
  );
}
