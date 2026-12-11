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
  FileText,
  IdentificationCard,
  ShieldCheck,
  Terminal
} from "@/components/icons";
import { PackageXRayBadge } from "../components/BrandMarks";
import { SectionLoader } from "../components/loading/Loaders";
import { alloyPath, glintUrl } from "../domain/origins";
import { AlloyMark } from "../alloy/AlloyBrand";
import { FoundryMark } from "../components/FoundryBrand";
import { GlintMark } from "../glint/brand";
import { AlloyShowcase } from "./AlloyShowcase";
import { usePublicMetrics } from "./metrics";
import "./home-flow.css";

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

const instantTools = [
  {
    title: "3D Business Card",
    summary: "Design a 3D card and export a live QR link, contact file, and print PDF.",
    to: "/business-card",
    action: "Open Card Studio",
    Icon: IdentificationCard
  },
  {
    title: "GitHub Importer",
    summary: "Turn a public repo into a project page with starter roles and a live badge.",
    to: "/try/github-import",
    action: "Import a Repo",
    Icon: Code
  },
  {
    title: "ZIP Security Scanner (Package X-Ray)",
    summary: "Check any .zip for source readability, outbound hosts, touchpoints, and SHA-256.",
    to: "/try/package-xray",
    action: "Scan a ZIP",
    Icon: ShieldCheck
  },
  {
    title: "Resume Builder",
    summary: "Build and export a clean developer or game-dev resume in minutes.",
    to: "/try/resume",
    action: "Build a Resume",
    Icon: FileText
  },
  {
    title: "MCP",
    summary: "Connect Claude Code, Codex, Cursor, Claude.ai, or ChatGPT to Foundry tools.",
    to: "/mcp",
    action: "Connect MCP",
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

/** Foundry's front page: intent-first headline and 4 goal doorways above the fold,
 * one unified three-app showcase with interactive Alloy preview below, one compact
 * Free Instant Tools strip, live People/Open Roles/Marketplace highlights, and a closing CTA. */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
  roles
}: {
  start: string;
  hero: ReactNode;
  /** The lead project, when one is recruiting. Displayed above open project roles. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  /** Rows of the open-role index, or its loading and error states. */
  roles?: ReactNode;
  /** Kept optional for caller compatibility; global search now lives in the top bar. */
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  const { data: metrics } = usePublicMetrics();
  const projectCount = metrics?.projects ?? 0;
  const productCount = metrics?.products ?? 0;
  const foundryCountNote =
    projectCount >= PUBLIC_METRIC_THRESHOLD || productCount >= PUBLIC_METRIC_THRESHOLD
      ? [
          projectCount >= PUBLIC_METRIC_THRESHOLD
            ? `${formatter.format(projectCount)} projects`
            : "",
          productCount >= PUBLIC_METRIC_THRESHOLD
            ? `${formatter.format(productCount)} marketplace products`
            : ""
        ]
          .filter(Boolean)
          .join(" · ")
      : "";

  return (
    <div className="foundry-home-page">
      <div className="front-aurora" aria-hidden="true">
        <svg
          className="front-aurora-waves"
          viewBox="0 0 1440 520"
          preserveAspectRatio="none"
          focusable="false"
        >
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
        <div className="front-lead is-intent-first">{hero}</div>

        <section
          className="front-family front-ecosystem"
          aria-labelledby="front-family-title"
        >
          <header className="front-section-head">
            <div>
              <h2 id="front-family-title">How the three apps fit together</h2>
              <p className="front-section-sub">
                One account connects your projects, team hubs, and playable games.
              </p>
            </div>
            <Link className="text-link" to="/help/foundry/how-it-works">
              How Foundry &amp; Alloy work <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </header>
          <div className="front-family-set">
            <Link className="front-family-foundry" to="/projects">
              <span className="front-family-brand">
                <FoundryMark />
                <span className="front-family-name">Foundry</span>
              </span>
              <h3>Projects, 0%-fee playtesting, courses, and inspected tools.</h3>
              <p>
                Recruit collaborators on clear written terms, run human tests with direct Stripe
                payouts, and sell dev tools and courses checked by ZIP Security Scanner (Package
                X-Ray).
              </p>
              {foundryCountNote && <span className="front-family-metric">{foundryCountNote}</span>}
              <span className="front-family-link">
                Explore Foundry <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
            <a
              className="front-family-alloy"
              href={alloyPath("/alloy")}
              suppressHydrationWarning
            >
              <span className="front-family-brand">
                <AlloyMark />
                <span className="front-family-name">Team Hubs &amp; Devlogs (Alloy)</span>
              </span>
              <h3>Team rooms and devlogs built for shipping.</h3>
              <p>
                Post devlogs on Pulse, message other builders, and run your team hub with chat
                rooms, a Kanban board, visual file diffs, and agent file locks.
              </p>
              <span className="front-family-link">
                Open Alloy <ArrowRight size={16} aria-hidden="true" />
              </span>
            </a>
            <a
              className="front-family-glint"
              href={glintUrl("/")}
              suppressHydrationWarning
            >
              <span className="front-family-brand">
                <GlintMark />
                <span className="front-family-name">Browser Games (Glint)</span>
              </span>
              <h3>HTML5 and WebGL games that run straight in the browser.</h3>
              <p>
                Play with zero installs or publish your own builds with fast browser loading, cloud
                saves, achievements, multiplayer rooms, and free Game Jams.
              </p>
              <span className="front-family-link">
                Play on Glint <ArrowRight size={16} aria-hidden="true" />
              </span>
            </a>
          </div>
          <div className="front-ecosystem-preview" aria-label="Team Hubs and Devlogs preview">
            <div className="front-ecosystem-preview-head">
              <p className="front-ecosystem-preview-label">
                Inside Team Hubs &amp; Devlogs (Alloy)
              </p>
            </div>
            <AlloyShowcase compact />
          </div>
        </section>

        <section
          className="front-wedges front-instant-tools"
          aria-labelledby="front-wedges-title"
        >
          <header className="front-section-head">
            <div>
              <h2 id="front-wedges-title">Free instant tools</h2>
              <p className="front-section-sub">
                Try standalone browser tools now with no account required.
              </p>
            </div>
            <Link className="text-link" to="/pricing">
              Compare Free &amp; Paid Plans <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </header>
          <div className="front-instant-strip">
            {instantTools.map(({ title, summary, to, action, Icon }) => (
              <Link key={to} className="front-instant-card" to={to}>
                <div className="front-instant-card-top">
                  <span className="front-instant-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <h3>{title}</h3>
                </div>
                <p>{summary}</p>
                <span className="front-instant-cta">
                  {action} <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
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

        <section
          className={`front-spread${!roles && !spotlight ? " is-sparse" : ""}`}
          aria-labelledby="foundry-discovery-title"
        >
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
            <nav className="front-topics" aria-label="Explore project topics">
              <Link to="/projects?search=Development">Development</Link>
              <Link to="/projects?search=Design">Design</Link>
              <Link to="/projects?search=Games">Games</Link>
              <Link to="/projects">All Projects</Link>
            </nav>
          </div>

          <aside
            className="front-dispatches is-single-dispatch"
            aria-label="Marketplace highlights"
          >
            <article className="front-preview-card is-marketplace">
              <div className="front-preview-stage is-xray">
                <div className="front-preview-stage-bar">
                  <PackageXRayBadge size="large" iconSize={18} />
                  <span className="front-preview-status">
                    <ShieldCheck size={14} weight="fill" aria-hidden="true" />
                    Scanned before download
                  </span>
                </div>
                {marketplaceState.status === "populated" ? (
                  <ul
                    className="front-preview-rows"
                    aria-label="Latest inspected Marketplace listings"
                  >
                    {marketplaceState.items.map(item => (
                      <li key={item.id}>
                        <Link to={`/marketplace/products/${encodeURIComponent(item.id)}`}>
                          <span className="front-preview-row-name">{item.title}</span>
                          <span className="front-preview-row-pills">
                            <span className="front-preview-pill">{item.priceLabel}</span>
                            <span className="front-preview-pill is-clean">
                              {item.categoryLabel}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="front-preview-honest">
                    Every uploaded ZIP is statically checked by ZIP Security Scanner (Package X-Ray)
                    for source readability, outbound network hosts, system touchpoints, and SHA-256
                    before download.
                  </p>
                )}
              </div>
              <div className="front-preview-body">
                <h3>Inspected tools, assets, and courses</h3>
                <p>
                  Free tools are ready to download now. Paid listings pay 10% flat on Free, 5% on
                  Pro ($19/mo), and 3% on Studio ($39/mo) with zero per-sale surcharge.
                </p>
                <div className="front-preview-links">
                  <Link className="text-link" to="/marketplace">
                    Browse Marketplace <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          </aside>
        </section>

        <section className="front-closing" aria-labelledby="foundry-closing-heading">
          <div className="front-closing-band">
            <h2 id="foundry-closing-heading">Start on Foundry.</h2>
            <p>Free to start. One account across Foundry, Alloy, Testing, and Glint.</p>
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
                About Foundry <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      <FoundryFooter marketing />
    </div>
  );
}
