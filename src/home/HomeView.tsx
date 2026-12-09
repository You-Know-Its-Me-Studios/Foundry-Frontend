import { FoundryFooter } from "../components/FoundryFooter";
import {
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  Code,
  Flask,
  GameController,
  IdentificationCard,
  MagnifyingGlass,
  Play,
  ShieldCheck,
  Tag,
  Terminal,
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

/** Foundry's four-stage loop: Build -> Test -> Ship & Sell -> Play. Live counts replace
 * benefit copy once a catalog category reaches PUBLIC_METRIC_THRESHOLD items. */
const sections = [
  {
    key: "projects" as const,
    metricKey: "projects" as const,
    title: "1. Build",
    summary:
      "Define real roles, put terms in writing, and run your team in Alloy Hubs with Kanban, visual Workbench diffs, signed Contribution Receipts, and MCP agent scope locks.",
    to: "/projects",
    external: false,
    Icon: Users,
    plural: "projects"
  },
  {
    key: "testing" as const,
    metricKey: null,
    title: "2. Test",
    summary:
      "Get real human pass-throughs on Glint builds, web apps, TestFlight links, or X-Ray scanned APKs and ZIPs. Fund paid bounties upfront or post a $0 open test. Merit-ranked: sharp testers rise, slop gets filtered out.",
    to: "/testing",
    external: false,
    Icon: Flask,
    plural: "open tests"
  },
  {
    key: "products" as const,
    metricKey: "products" as const,
    title: "3. Ship & Sell",
    summary:
      "Distribute dev tools, assets, and courses with automated Package X-Ray static inspection and direct Stripe Connect payouts. No mystery binaries, no hidden discovery tax.",
    to: "/marketplace",
    external: false,
    Icon: Tag,
    plural: "products"
  },
  {
    key: "play" as const,
    metricKey: null,
    title: "4. Play",
    summary:
      "Run HTML5 and WebGL games straight in the browser with Brotli-11 packaging, cloud saves, achievements, and multiplayer rooms. Built for devs who ship playable builds, not pitch decks.",
    to: glintUrl("/"),
    external: true,
    Icon: GameController,
    plural: "browser games"
  }
] as const;

const instantWedges = [
  {
    kicker: "Business Card",
    title: "3D Business Card Studio",
    summary:
      "Design a 3D card and export a live QR link, vCard, and 300-DPI print PDF.",
    tags: ["3D Preview", "Live QR", "300-DPI PDF"],
    to: "/business-card",
    action: "Open Card Studio",
    Icon: IdentificationCard
  },
  {
    kicker: "Projects",
    title: "GitHub Repo Importer",
    summary:
      "Generate a Foundry project card, starter roles, and a live README SVG milestone badge from a public GitHub URL.",
    tags: ["Project Card", "Live SVG Badge", "Starter Roles"],
    to: "/try/github-import",
    action: "Import a Repo",
    Icon: Code
  },
  {
    kicker: "Security",
    title: "Package X-Ray",
    summary:
      "Static in-memory scan for .zip skills, MCP servers, and asset packs: readability, outbound hosts, touchpoints, and SHA-256.",
    tags: ["Static Scan", "Outbound Hosts", "SHA-256"],
    to: "/try/package-xray",
    action: "Open Package X-Ray",
    Icon: ShieldCheck
  },
  {
    kicker: "MCP Server",
    title: "Remote MCP Quickstart",
    summary:
      "Connect Claude Code, Codex, Cursor, Claude.ai, or ChatGPT to 13 public tools and 50+ workspace tools.",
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

/** The four-stage loop into Foundry: Build -> Test -> Ship & Sell -> Play. */
function FoundryToday({ across = false }: { across?: boolean }) {
  const { data } = usePublicMetrics();
  return (
    <nav className={`front-today${across ? " is-across" : ""}`} aria-label="Build, test, ship, and play">
      <p className="front-today-head">Build, test, ship, and play</p>
      <ul>
        {sections.map(({ key, metricKey, title, summary, to, external, Icon, plural }) => {
          const total = metricKey ? (data?.[metricKey] ?? 0) : 0;
          const body = (
            <>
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
            </>
          );
          return (
            <li key={key}>
              {external ? (
                <a href={to} suppressHydrationWarning>
                  {body}
                </a>
              ) : (
                <Link to={to}>{body}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Foundry's front page: the headline beside the Alloy workspace preview, the four section
 * doors, the built-in tools, the three apps, public builders, open roles beside live
 * Marketplace and Glint preview cards, and a closing invitation. */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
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
          <aside className="front-lead-showcase" aria-label="Alloy workspace preview">
            <div className="front-lead-showcase-head">
              <Link className="text-link front-lead-how" to="/help/foundry/how-it-works">
                How Foundry &amp; Alloy work <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <AlloyShowcase compact />
          </aside>
        </div>

        <FoundryToday across />

        <section className="front-wedges" aria-labelledby="front-wedges-title">
          <header className="front-section-head">
            <div>
              <h2 id="front-wedges-title">Built-in tools</h2>
              <p className="front-section-sub">
                Core tools for indie software and game teams.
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
                <span className="front-family-name">Foundry</span>
              </span>
              <h3>Projects, 0%-fee testing, courses, and inspected releases.</h3>
              <p>
                Recruit collaborators on clear written terms, run merit-ranked human tests, and sell
                dev tools and courses checked by Package X-Ray with direct Stripe Connect payouts.
              </p>
              <span className="front-family-link">
                Explore Marketplace <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
            <a className="front-family-alloy" href={alloyPath("/alloy")} suppressHydrationWarning>
              <span className="front-family-brand">
                <AlloyMark />
                <span className="front-family-name">Alloy</span>
              </span>
              <h3>Team rooms built for shipping.</h3>
              <p>
                Post devlogs on Pulse, message other builders, and run your project Hub with Rooms,
                a Kanban board, visual Workbench diffs, and MCP agent file-scope locks.
              </p>
              <span className="front-family-link">
                Open Alloy <ArrowRight size={16} aria-hidden="true" />
              </span>
            </a>
            <a className="front-family-glint" href={glintUrl("/")} suppressHydrationWarning>
              <span className="front-family-brand">
                <GlintMark />
                <span className="front-family-name">Glint</span>
              </span>
              <h3>HTML5 and WebGL games that run straight in the browser.</h3>
              <p>
                Ship playable builds with Brotli-11 packaging, cloud saves, achievements, multiplayer
                rooms, and free Game Jams instead of static pitch decks.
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
                    system touchpoints, and SHA-256 before download.
                  </p>
                )}
              </div>
              <div className="front-preview-body">
                <h3>
                  <Link to="/marketplace">Package X-Ray verified dev tools and kits</Link>
                </h3>
                <p>
                  Inspect every release file tree and security signal upfront. Free tools are ready
                  now, and paid listings are 10% flat on Free, 5% on Pro ($19/mo), and 3% on Studio
                  ($39/mo) with zero per-sale surcharge.
                </p>
                <div className="front-preview-links">
                  <Link className="text-link" to="/marketplace">
                    Browse Marketplace <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link className="text-link" to="/marketplace?pricing=free">
                    Free Tools <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link className="text-link" to="/try/package-xray">
                    Scan a ZIP <ArrowRight size={16} aria-hidden="true" />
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
                  <a className="text-link" href={glintUrl("/jams")} suppressHydrationWarning>
                    Explore Game Jams <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          </aside>
        </section>

        <section className="front-closing" aria-labelledby="foundry-closing-heading">
          <div className="front-closing-band">
            <h2 id="foundry-closing-heading">Built for people who ship.</h2>
            <p>
              Free to start. One account across Foundry, Alloy, Testing, and Glint. Bring real work.
            </p>
            <div className="front-actions">
              <Link className="button large" to={start}>
                {start.startsWith("/register")
                  ? "Create Account"
                  : start.startsWith("/sign-in/mfa")
                    ? "Complete Sign-In"
                    : "Open Workspace"}{" "}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="text-link" to="/about">
                Read Our Stance <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      <FoundryFooter marketing />
    </div>
  );
}
