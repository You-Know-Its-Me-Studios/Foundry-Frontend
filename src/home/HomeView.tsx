import { FoundryFooter } from "../components/FoundryFooter";
import {
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Flask, ShieldCheck } from "@/components/icons";
import { SectionLoader } from "../components/loading/Loaders";
import { alloyPath, glintUrl } from "../domain/origins";
import { usePublicMetrics } from "./metrics";
import { PillarShowcase } from "./PillarShowcase";
import "./home-flow.css";

export { HomeHeroView } from "./HomeHeroView";

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

const proofPillars = [
  {
    code: "01",
    title: "0% fee on testing",
    detail: "Direct Stripe payouts to merit-ranked testers. Pay only on approval."
  },
  {
    code: "02",
    title: "Splits shown up front",
    detail: "Up to 97% creator payout with itemized fees before you publish."
  },
  {
    code: "03",
    title: "Every package gets an X-Ray",
    detail: "Static ZIP scan for source readability, outbound hosts, and SHA-256."
  },
  {
    code: "04",
    title: "One account across Foundry, Alloy & Glint",
    detail: "Single sign-in across Marketplace, Team Hubs, and Browser Arcade."
  }
] as const;

const liveSurfaces = [
  {
    tag: "Streams",
    title: "Live Dev Streams",
    summary: "Watch live build sessions, pitch features in real time, and track shipped milestones.",
    to: "/live"
  },
  {
    tag: "Arena",
    title: "Live Showdowns",
    summary: "Timed head-to-head build matches with live audience twists and sealed final votes.",
    to: "/showdowns"
  },
  {
    tag: "Co-Build",
    title: "Build Together",
    summary: "Collaborative rooms where viewers vote on mechanics and test live iterations.",
    to: "/build-together"
  },
  {
    tag: "Episodes",
    title: "Episodic Series",
    summary: "Serialized browser games with scheduled episodes and persistent save state.",
    to: "/series"
  }
] as const;

const instantTools = [
  {
    title: "ZIP Security Scanner (Package X-Ray)",
    summary: "Check any .zip for source readability, outbound hosts, and SHA-256.",
    to: "/try/package-xray"
  },
  {
    title: "3D Business Card Studio",
    summary: "Design a 3D card and export a live QR link, contact file, and print PDF.",
    to: "/business-card"
  },
  {
    title: "GitHub Repo Importer",
    summary: "Turn a public repo into a project page with starter roles and a live badge.",
    to: "/try/github-import"
  },
  {
    title: "Developer Resume Builder",
    summary: "Build and export a clean developer or game-dev resume in minutes.",
    to: "/try/resume"
  }
] as const;

export type HomeMarketplaceItem = {
  id: string;
  title: string;
  summary?: string;
  priceLabel: string;
  categoryLabel: string;
  isFree?: boolean;
  hasXRay?: boolean;
};

export type HomeMarketplaceState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeMarketplaceItem[] };

export type HomeLiveStreamItem = {
  id: string;
  slug: string;
  title: string;
  projectTitle: string;
  status: "scheduled" | "live" | "ended";
  hostName: string;
  engine?: string;
  shippedCount: number;
  queuedPitchCount: number;
};

export type HomeLiveState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeLiveStreamItem[] };

export type HomeTestingItem = {
  id: string;
  title: string;
  versionLabel: string;
  targetLabel: string;
  bountyLabel: string;
  isPaid: boolean;
  openSlots: number;
  totalSlots: number;
  minTierLabel: string;
  creatorName: string;
};

export type HomeTestingState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeTestingItem[] };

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

/** High-signal Foundry Discover landing canvas:
 * 1. Editorial hero paired with featured live/showcase preview
 * 2. Compact 4-pillar proof strip
 * 3. Interactive 4-tab PillarShowcase
 * 4. Scannable Live & Play section
 * 5. Projects & Recruiting + 0% Merit-Ranked Testing Suite side-by-side
 * 6. Marketplace with Package X-Ray & payout split badges
 * 7. Glint Arcade & Alloy Hubs entry cards
 * 8. Free instant tools + People on Foundry + honest economics strip + closing CTA */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
  liveState = { status: "empty" },
  testingState = { status: "empty" },
  roles
}: {
  start: string;
  hero: ReactNode;
  /** The lead project, when one is recruiting. Displayed cleanly in Recruiting / Showcase. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  liveState?: HomeLiveState;
  testingState?: HomeTestingState;
  /** Rows of the open-role index, or its loading and error states. */
  roles?: ReactNode;
  /** Kept optional for caller compatibility; global search lives in browse/workspace chrome. */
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

  const featuredStream =
    liveState.status === "populated"
      ? liveState.items.find(item => item.status === "live") || liveState.items[0]
      : undefined;
  const featuredTest =
    testingState.status === "populated" ? testingState.items[0] : undefined;
  const glintHomeUrl = glintUrl("/");
  const glintStudioUrl = glintUrl("/studio");
  const alloyPulseUrl = alloyPath("/alloy/pulse");
  const alloyHomeUrl = alloyPath("/alloy");

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className="front-lead">
          <div className="front-lead-primary">{hero}</div>

          <aside className="front-hero-showcase" aria-label="Featured live and studio preview">
            {featuredStream ? (
              <div className="front-showcase-card">
                <div className="front-showcase-head">
                  {featuredStream.status === "live" ? (
                    <span className="front-live-badge">
                      <span className="front-live-dot" aria-hidden="true" />
                      LIVE NOW
                    </span>
                  ) : (
                    <span className="front-mono-chip">
                      {featuredStream.status === "scheduled" ? "UPCOMING STREAM" : "RECENT STREAM"}
                    </span>
                  )}
                  {featuredStream.engine && (
                    <span className="front-mono-chip">{featuredStream.engine}</span>
                  )}
                </div>
                <div className="front-showcase-body">
                  <p className="front-showcase-kicker">{featuredStream.projectTitle}</p>
                  <h2 className="front-showcase-title">
                    <Link to={`/live/${encodeURIComponent(featuredStream.slug)}`}>
                      {featuredStream.title}
                    </Link>
                  </h2>
                  <p className="front-showcase-meta">
                    Hosted by <strong>{featuredStream.hostName}</strong>
                  </p>
                </div>
                <dl className="front-showcase-stats">
                  <div>
                    <dt>Shipped</dt>
                    <dd>{featuredStream.shippedCount}</dd>
                  </div>
                  <div>
                    <dt>Queued Pitches</dt>
                    <dd>{featuredStream.queuedPitchCount}</dd>
                  </div>
                </dl>
                <div className="front-showcase-foot">
                  <Link
                    className="front-quiet-link"
                    to={`/live/${encodeURIComponent(featuredStream.slug)}`}
                  >
                    Open Live Room <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link className="front-quiet-link" to="/live">
                    All Live &amp; Play
                  </Link>
                </div>
              </div>
            ) : featuredTest ? (
              <div className="front-showcase-card">
                <div className="front-showcase-head">
                  <span className="front-mono-chip">0% FEE PLAYTEST</span>
                  <span className="front-mono-chip">
                    {featuredTest.openSlots}/{featuredTest.totalSlots} open
                  </span>
                </div>
                <div className="front-showcase-body">
                  <p className="front-showcase-kicker">
                    {featuredTest.targetLabel} · v{featuredTest.versionLabel}
                  </p>
                  <h2 className="front-showcase-title">
                    <Link to={`/testing/${encodeURIComponent(featuredTest.id)}`}>
                      {featuredTest.title}
                    </Link>
                  </h2>
                  <p className="front-showcase-meta">
                    <strong>{featuredTest.bountyLabel}</strong> · {featuredTest.minTierLabel}
                  </p>
                </div>
                <div className="front-showcase-foot">
                  <Link
                    className="front-quiet-link"
                    to={`/testing/${encodeURIComponent(featuredTest.id)}`}
                  >
                    Inspect Test Brief <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link className="front-quiet-link" to="/testing">
                    All Open Tests
                  </Link>
                </div>
              </div>
            ) : (
              <div className="front-showcase-card">
                <div className="front-showcase-head">
                  <span className="front-mono-chip">FOUNDRY STUDIO</span>
                  {foundryCountNote && <span className="front-live-metrics">{foundryCountNote}</span>}
                </div>
                <div className="front-showcase-body">
                  <h2 className="front-showcase-title">Three rooms. One workflow.</h2>
                  <p className="front-showcase-meta">
                    Move from live playtesting and team hubs to Package X-Ray releases without
                    switching accounts.
                  </p>
                </div>
                <ul className="front-showcase-links">
                  <li>
                    <Link to="/live">
                      <span>
                        <span className="front-live-dot is-inline" aria-hidden="true" />
                        Live &amp; Play
                      </span>
                      <span className="front-showcase-link-note">Streams &amp; Showdowns</span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/testing">
                      <span>0%-Fee Testing Suite</span>
                      <span className="front-showcase-link-note">Merit-ranked human QA</span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/marketplace">
                      <span>Marketplace</span>
                      <span className="front-showcase-link-note">Package X-Ray inspected</span>
                    </Link>
                  </li>
                </ul>
              </div>
            )}
          </aside>
        </div>

        <section className="front-proof-strip" aria-label="Foundry platform guarantees">
          {proofPillars.map(item => (
            <div key={item.code} className="front-proof-cell">
              <span className="front-proof-code">{item.code}</span>
              <strong className="front-proof-title">{item.title}</strong>
              <p className="front-proof-detail">{item.detail}</p>
            </div>
          ))}
        </section>

        <PillarShowcase />

        <section className="front-band" aria-labelledby="front-live-play-heading">
          <header className="front-band-head">
            <div className="front-band-title-wrap">
              <span className="front-live-dot" aria-hidden="true" />
              <h2 id="front-live-play-heading">Live &amp; Play</h2>
              <span className="front-band-sub">
                Real-time creator streams, head-to-head showdowns, and interactive co-building.
              </span>
            </div>
            <div className="front-band-links">
              <Link className="front-quiet-link" to="/live">
                Streams <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link className="front-quiet-link" to="/showdowns">
                Showdowns
              </Link>
              <Link className="front-quiet-link" to="/creator">
                All Creator Formats
              </Link>
            </div>
          </header>

          {liveState.status === "populated" ? (
            <div className="front-card-row front-card-row-3">
              {liveState.items.map(stream => (
                <Link
                  key={stream.id}
                  to={`/live/${encodeURIComponent(stream.slug)}`}
                  className="front-studio-card"
                >
                  <div className="front-studio-card-top">
                    {stream.status === "live" ? (
                      <span className="front-live-badge">
                        <span className="front-live-dot" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : (
                      <span className="front-mono-chip">
                        {stream.status === "scheduled" ? "Scheduled" : "Ended"}
                      </span>
                    )}
                    {stream.engine && <span className="front-mono-chip">{stream.engine}</span>}
                  </div>
                  <h3>{stream.title}</h3>
                  <p className="front-studio-card-sub">
                    {stream.projectTitle} · by {stream.hostName}
                  </p>
                  <div className="front-studio-card-foot">
                    <span>{stream.shippedCount} shipped</span>
                    <span>{stream.queuedPitchCount} queued</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="front-card-row front-card-row-4">
              {liveSurfaces.map(surface => (
                <Link key={surface.to} to={surface.to} className="front-studio-card">
                  <div className="front-studio-card-top">
                    <span className="front-mono-chip">{surface.tag}</span>
                  </div>
                  <h3>{surface.title}</h3>
                  <p className="front-studio-card-sub">{surface.summary}</p>
                  <div className="front-studio-card-foot">
                    <span>Open room</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section
          className="front-dual-band"
          aria-label="Projects and Recruiting alongside 0% Merit-Ranked Testing Suite"
        >
          <div className="front-dual-panel">
            <header className="front-col-head">
              <h2 id="foundry-discovery-title">Projects &amp; Recruiting</h2>
              <div className="front-band-links">
                {foundryCountNote && (
                  <span className="front-live-metrics">{foundryCountNote}</span>
                )}
                <Link className="front-quiet-link" to="/projects">
                  All Projects <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <div className="front-roles">
              {spotlight && (
                <div className="front-spotlight-inline" aria-label="Recruiting now">
                  <p className="front-live-kicker">Recruiting now</p>
                  {spotlight}
                </div>
              )}
              {roles ||
                (!spotlight && (
                  <p className="front-sparse">
                    No open project roles yet. Post a project to list the first role here.
                  </p>
                ))}
            </div>
          </div>

          <div className="front-dual-panel">
            <header className="front-col-head">
              <h2 id="front-testing-title" className="front-col-title-icon">
                <Flask size={18} aria-hidden="true" />
                0% Merit-Ranked Testing Suite
              </h2>
              <Link className="front-quiet-link" to="/testing">
                All Open Tests <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </header>

            {testingState.status === "populated" ? (
              <ul className="front-testing-list" aria-labelledby="front-testing-title">
                {testingState.items.map(test => (
                  <li key={test.id}>
                    <Link
                      to={`/testing/${encodeURIComponent(test.id)}`}
                      className="front-testing-row"
                    >
                      <div className="front-testing-row-top">
                        <span className={`front-bounty-tag${test.isPaid ? " is-paid" : ""}`}>
                          {test.bountyLabel}
                        </span>
                        <span className="front-mono-chip">
                          {test.openSlots}/{test.totalSlots} open
                        </span>
                      </div>
                      <strong>
                        {test.title} <span className="front-mono-inline">v{test.versionLabel}</span>
                      </strong>
                      <span className="front-testing-row-meta">
                        {test.targetLabel} · {test.minTierLabel} · {test.creatorName}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="front-testing-honest">
                <p className="front-sparse">
                  Testers earn 100% of direct Stripe payouts with 0% Foundry fee. Complete 3 free
                  starter passes to unlock paid bounties.
                </p>
                <div className="front-testing-cta-row">
                  <Link className="button small" to="/testing/new">
                    Post a Build
                  </Link>
                  <Link className="front-quiet-link" to="/testing">
                    Browse Testing Suite <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="front-band" aria-labelledby="front-market-heading">
          <header className="front-band-head">
            <div className="front-band-title-wrap">
              <h2 id="front-market-heading">Marketplace</h2>
              <span className="front-band-sub">
                Package X-Ray static inspection on every release. Creator splits shown up front.
              </span>
            </div>
            <div className="front-band-links">
              <Link className="front-quiet-link" to="/marketplace/sell">
                Start Selling
              </Link>
              <Link className="front-quiet-link" to="/marketplace">
                Browse Marketplace <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </header>

          {marketplaceState.status === "populated" ? (
            <ul
              className="front-market-grid front-live-rows"
              aria-label="Latest inspected Marketplace listings"
            >
              {marketplaceState.items.slice(0, 6).map(item => (
                <li key={item.id}>
                  <Link
                    className="front-market-card"
                    to={`/marketplace/products/${encodeURIComponent(item.id)}`}
                  >
                    <div className="front-studio-card-top">
                      <span className="front-mono-chip">{item.categoryLabel}</span>
                      {item.hasXRay !== false && (
                        <span className="front-xray-chip">
                          <ShieldCheck size={13} aria-hidden="true" />
                          X-Ray
                        </span>
                      )}
                    </div>
                    <strong className="front-market-card-title">{item.title}</strong>
                    {item.summary && <p className="front-market-card-summary">{item.summary}</p>}
                    <div className="front-market-card-foot">
                      <span className="front-market-card-price">{item.priceLabel}</span>
                      <span className="front-split-chip">
                        {item.isFree ? "Free · $0 fee" : "Up to 97% payout"}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="front-market-honest-bar">
              <p className="front-live-honest">
                Every uploaded ZIP is statically checked by Package X-Ray for source readability,
                outbound hosts, and SHA-256 before download.
              </p>
              <Link className="front-quiet-link" to="/try/package-xray">
                Try Package X-Ray Scanner <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        <section className="front-ecosystem-band" aria-label="Glint Arcade and Alloy Team Hubs">
          <article className="front-ecosystem-card">
            <div className="front-ecosystem-top">
              <span className="front-mono-chip">GLINT ARCADE</span>
              <span className="front-mono-chip">HTML5 &amp; WebGL</span>
            </div>
            <h2>Glint Arcade &amp; Creator Studio</h2>
            <p>
              Play browser builds instantly with cloud saves, multiplayer rooms, and community game
              jams, or publish directly from Creator Studio.
            </p>
            <div className="front-ecosystem-actions">
              <a className="button small" href={glintHomeUrl} suppressHydrationWarning>
                Open Glint Arcade <ArrowRight size={14} aria-hidden="true" />
              </a>
              <a className="front-quiet-link" href={glintStudioUrl} suppressHydrationWarning>
                Creator Studio
              </a>
            </div>
          </article>

          <article className="front-ecosystem-card">
            <div className="front-ecosystem-top">
              <span className="front-mono-chip">ALLOY HUBS</span>
              <span className="front-mono-chip">$0 / collaborator seat</span>
            </div>
            <h2>Alloy Team Hubs &amp; Pulse</h2>
            <p>
              Organize tasks on Kanban boards, review visual build diffs with pinned notes, and
              publish public Pulse devlogs from one shared workspace.
            </p>
            <div className="front-ecosystem-actions">
              <a className="button subtle small" href={alloyPulseUrl} suppressHydrationWarning>
                Open Alloy Pulse <ArrowRight size={14} aria-hidden="true" />
              </a>
              <a className="front-quiet-link" href={alloyHomeUrl} suppressHydrationWarning>
                Team Hubs
              </a>
            </div>
          </article>
        </section>

        <section className="front-utility-band" aria-label="Free tools and people on Foundry">
          <div className="front-split">
            <div className="front-tools">
              <header className="front-col-head">
                <h2 id="front-wedges-title">Free tools, no account required</h2>
              </header>
              <ul className="front-tools-list" aria-labelledby="front-wedges-title">
                {instantTools.map(({ title, summary, to }) => (
                  <li key={to}>
                    <Link className="front-tool-row" to={to}>
                      <span className="front-tool-copy">
                        <span className="front-tool-title">{title}</span>
                        <span className="front-tool-summary">{summary}</span>
                      </span>
                      <ArrowRight className="front-tool-arrow" size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="front-tools-mcp">
                <Link to="/mcp">
                  Using Claude Code, Codex, or Cursor? Connect via MCP{" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </p>
            </div>

            <div className="front-live">
              {peopleState.status !== "empty" && (
                <div className="front-people" aria-labelledby="home-people">
                  <header className="front-col-head">
                    <h2 id="home-people">People on Foundry</h2>
                    <Link className="front-quiet-link" to="/people">
                      Explore People <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </header>
                  <div className="front-people-set">
                    <HomePeople state={peopleState} />
                  </div>
                </div>
              )}

              <nav className="front-topics" aria-label="Browse Foundry">
                <Link to="/projects">All Projects</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/people">People</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/marketplace">Marketplace</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/testing">Testing Suite</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/projects?search=Games">Games</Link>
              </nav>
            </div>
          </div>

          <div className="front-economics" aria-label="Foundry economics">
            <div className="front-economics-facts">
              <span>$0 collaborator seats</span>
              <span className="front-hero-sep" aria-hidden="true">
                ·
              </span>
              <span>0% fee on playtesting</span>
              <span className="front-hero-sep" aria-hidden="true">
                ·
              </span>
              <span>Up to 97% creator payout</span>
            </div>
            <Link className="front-quiet-link" to="/pricing">
              See full pricing <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="front-closing" aria-labelledby="foundry-closing-heading">
          <h2 id="foundry-closing-heading">Free to start. Pay only if you grow.</h2>
          <p className="front-closing-copy">
            One account for browser games, 0%-fee human playtesting, inspected marketplace tools,
            and team hubs.
          </p>
          <div className="front-closing-actions">
            <Link className="button large front-hero-primary" to={start}>
              {start.startsWith("/register")
                ? "Create Free Account"
                : start.startsWith("/sign-in/mfa")
                  ? "Complete Sign-In"
                  : "Open Workspace"}{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link className="front-quiet-link" to="/about">
              About Foundry <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <FoundryFooter marketing />
    </div>
  );
}
