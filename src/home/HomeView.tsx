import { useState, type ChangeEventHandler, type FormEventHandler, type ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ArrowRight, Play } from "@/components/icons";
import { PackageXRayBadge } from "../components/BrandMarks";
import type { MediaAttachment } from "../domain/models";
import { SectionLoader } from "../components/loading/Loaders";
import { HomeHeroView } from "./HomeHeroView";
import { usePublicMetrics } from "./metrics";
import "../home.css";
import "./home-flow.css";

export { HomeHeroView };

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

type DiscoverFilter = "all" | "marketplace" | "glint" | "projects" | "testing" | "live";

const marketQuickLinks = [
  { label: "All", to: "/marketplace" },
  { label: "Tools", to: "/marketplace?categories=tools-utilities" },
  { label: "Assets", to: "/marketplace?categories=game-assets" },
  { label: "Templates", to: "/marketplace?categories=templates-starters" },
  { label: "Plugins", to: "/marketplace?categories=plugins-extensions" },
  { label: "Courses", to: "/learning/courses" }
] as const;

const utilityTools = [
  { label: "Package X-Ray", to: "/try/package-xray" },
  { label: "3D Business Card", to: "/business-card" },
  { label: "GitHub Importer", to: "/try/github-import" },
  { label: "Resume Builder", to: "/try/resume" },
  { label: "MCP for Claude Code, Codex & Cursor", to: "/mcp" }
] as const;

export type HomeMarketplaceItem = {
  id: string;
  title: string;
  priceLabel: string;
  categoryLabel: string;
  categoryCode?: string;
  summary?: string;
  isFree?: boolean;
  hasXRay?: boolean;
  coverUrl?: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  coverAlt?: string;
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
  engine: string;
  shippedCount: number;
  queuedPitchCount: number;
  kind?: "stream" | "showdown";
  to?: string;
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

export type HomeProjectRowItem = {
  id: string;
  name: string;
  tagline?: string;
  stageLabel?: string;
  demo?: boolean;
  engineLabel: string;
  termsLabel: string;
  roles: { id?: string; title: string }[];
  totalOpenRoles: number;
};

export type HomeGlintGameItem = {
  id: string;
  slug: string;
  title: string;
  genreLabel: string;
  priceLabel: string;
  creatorName?: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
};

export type HomeGlintState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeGlintGameItem[] };

export type HomePulsePostItem = {
  id: string;
  authorName: string;
  authorHandle: string;
  tagLabel?: string;
  excerpt: string;
};

export type HomePulseState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomePulsePostItem[] };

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

function shortMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return title.trim().slice(0, 2).toUpperCase() || "FD";
}

/** Concept 9 / Concept 10 Discover view inside Foundry's unified siderail.
 * Splits top stage into editorial controls + live featured spotlight, renders only
 * populated real sections, and eliminates redundant marketing brochure strips. */
export function HomeView({
  start,
  hero,
  projectRows,
  projectsLoading = false,
  projectsError,
  onRetryProjects,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
  liveState = { status: "empty" },
  testingState = { status: "empty" },
  glintState = { status: "empty" },
  pulseState = { status: "empty" },
  roles
}: {
  start: string;
  hero?: ReactNode;
  spotlight?: ReactNode;
  projectRows?: HomeProjectRowItem[];
  projectsLoading?: boolean;
  projectsError?: Error | null;
  onRetryProjects?: () => void;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  liveState?: HomeLiveState;
  testingState?: HomeTestingState;
  glintState?: HomeGlintState;
  pulseState?: HomePulseState;
  roles?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  const [activeFilter, setActiveFilter] = useState<DiscoverFilter>("all");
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

  const liveSessions = liveState.status === "populated" ? liveState.items : [];
  const hasActiveBroadcast = liveSessions.some(item => item.status === "live");
  const activeLiveSession = liveSessions.find(item => item.status === "live") || liveSessions[0];
  const marketItems = marketplaceState.status === "populated" ? marketplaceState.items : [];
  const glintItems = glintState.status === "populated" ? glintState.items : [];

  const hasProjectsContent = Boolean(
    projectsLoading || projectsError || (projectRows && projectRows.length > 0) || roles
  );
  const hasTestingContent = testingState.status === "populated";
  const hasGlintContent = glintItems.length > 0;
  const hasPulseContent = pulseState.status === "populated";
  const effectiveHero = hero || <HomeHeroView start={start} />;

  // Right hero spotlight priority: active live broadcast -> featured Glint game -> latest Marketplace item.
  const heroStageKind: "live" | "glint" | "market" | null = activeLiveSession
    ? "live"
    : glintItems.length > 0
      ? "glint"
      : marketItems.length > 0
        ? "market"
        : null;

  const filterOptions: Array<{ key: DiscoverFilter; label: string }> = [
    { key: "all", label: "Everything" },
    { key: "marketplace", label: "Marketplace" }
  ];
  if (hasGlintContent) filterOptions.push({ key: "glint", label: "Glint Arcade" });
  if (hasProjectsContent) filterOptions.push({ key: "projects", label: "Projects" });
  if (hasTestingContent) filterOptions.push({ key: "testing", label: "Testing" });
  if (liveSessions.length > 0) filterOptions.push({ key: "live", label: "Live & Play" });

  const resolvedFilter: DiscoverFilter = filterOptions.some(opt => opt.key === activeFilter)
    ? activeFilter
    : "all";

  const showLive =
    liveSessions.length > 0 && (resolvedFilter === "all" || resolvedFilter === "live");
  const showProjects =
    hasProjectsContent && (resolvedFilter === "all" || resolvedFilter === "projects");
  const showTesting =
    hasTestingContent && (resolvedFilter === "all" || resolvedFilter === "testing");
  const showMarketplace = resolvedFilter === "all" || resolvedFilter === "marketplace";
  // Avoid duplicating a lone Glint game directly beneath the hero when it already anchors the hero stage.
  const showGlintBand =
    hasGlintContent &&
    (resolvedFilter === "glint" ||
      (resolvedFilter === "all" && !(heroStageKind === "glint" && glintItems.length === 1)));
  const showPulse = hasPulseContent && resolvedFilter === "all";
  const showPeople = peopleState.status !== "empty" && resolvedFilter === "all";

  const featuredGame = glintItems[0];
  const featuredMarket = marketItems[0];

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className={`front-lead${heroStageKind ? "" : " is-single"}`}>
          <div className="front-lead-primary">
            {effectiveHero}

            <div className="front-show-me" role="group" aria-label="Filter Discover sections">
              <span className="front-show-me-label">Show me</span>
              <div className="front-show-me-pills">
                {filterOptions.map(option => (
                  <button
                    key={option.key}
                    type="button"
                    className={`front-filter-pill${resolvedFilter === option.key ? " is-active" : ""}`}
                    aria-pressed={resolvedFilter === option.key}
                    onClick={() => setActiveFilter(option.key)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {heroStageKind === "live" && activeLiveSession && (
            <aside className="front-hero-stage" aria-label="Featured live session">
              <Link
                className="front-stage-card"
                to={
                  activeLiveSession.to ||
                  `/live/${encodeURIComponent(activeLiveSession.slug)}`
                }
              >
                <div className="front-stage-real-head">
                  {activeLiveSession.status === "live" ? (
                    <span className="front-live-badge">
                      <span className="front-live-dot" aria-hidden="true" />
                      LIVE
                    </span>
                  ) : (
                    <span className="front-stage-chip">
                      {activeLiveSession.status === "scheduled"
                        ? "UPCOMING"
                        : activeLiveSession.kind === "showdown"
                          ? "SHOWDOWN"
                          : "STREAM"}
                    </span>
                  )}
                  <span className="front-mono-label">{activeLiveSession.engine}</span>
                </div>
                <strong className="front-stage-title">{activeLiveSession.title}</strong>
                <span className="front-stage-sub">
                  {activeLiveSession.projectTitle} · {activeLiveSession.hostName}
                </span>
                <div className="front-stage-real-foot">
                  <span className="front-table-mono">
                    {activeLiveSession.kind === "showdown"
                      ? "Build Showdown"
                      : `${activeLiveSession.shippedCount} shipped · ${activeLiveSession.queuedPitchCount} pitched`}
                  </span>
                  <span className="front-stage-cta">
                    {activeLiveSession.status === "live" ? "Watch" : "Open"}
                    <ArrowRight size={12} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </aside>
          )}

          {heroStageKind === "glint" && featuredGame && (
            <aside
              className="front-hero-stage"
              data-surface="glint"
              aria-label="Featured game on Glint Arcade"
            >
              <Link
                className="front-stage-card front-stage-media-card"
                to={`/glint/games/${encodeURIComponent(featuredGame.slug)}`}
              >
                <div className="front-stage-thumb">
                  {featuredGame.coverMediaId || featuredGame.coverMedia ? (
                    <ResponsiveMedia
                      mediaId={featuredGame.coverMediaId || featuredGame.coverMedia?.id}
                      media={featuredGame.coverMedia}
                      alt={featuredGame.title}
                      imageWidth={512}
                      sizes="(max-width: 960px) 100vw, 42vw"
                      retryable={false}
                      fallback={
                        <span className="front-card-monogram">
                          {shortMonogram(featuredGame.title)}
                        </span>
                      }
                    />
                  ) : (
                    <span className="front-card-monogram">
                      {shortMonogram(featuredGame.title)}
                    </span>
                  )}
                  <span className="front-stage-corner-tag">
                    <span className="front-surface-mark" aria-hidden="true" />
                    Glint Arcade
                  </span>
                </div>
                <div className="front-stage-media-foot">
                  <div className="front-stage-media-copy">
                    <strong className="front-stage-title">{featuredGame.title}</strong>
                    <span className="front-stage-sub">
                      {featuredGame.genreLabel} · {featuredGame.priceLabel}
                      {featuredGame.creatorName ? ` · ${featuredGame.creatorName}` : ""}
                    </span>
                  </div>
                  <span className="front-glint-play">
                    <Play size={10} weight="fill" aria-hidden="true" />
                    Play
                  </span>
                </div>
              </Link>
            </aside>
          )}

          {heroStageKind === "market" && featuredMarket && (
            <aside className="front-hero-stage" aria-label="Featured Marketplace release">
              <Link
                className="front-stage-card front-stage-media-card"
                to={`/marketplace/products/${encodeURIComponent(featuredMarket.id)}`}
              >
                <div className="front-stage-thumb">
                  {featuredMarket.coverMediaId || featuredMarket.coverUrl ? (
                    <ResponsiveMedia
                      mediaId={featuredMarket.coverMediaId}
                      media={featuredMarket.coverMedia}
                      src={featuredMarket.coverUrl}
                      alt={featuredMarket.coverAlt || featuredMarket.title}
                      imageWidth={512}
                      sizes="(max-width: 960px) 100vw, 42vw"
                      retryable={false}
                      fallback={
                        <div className="front-market-cover-art" aria-hidden="true">
                          <span className="front-cover-code">
                            {featuredMarket.categoryCode || featuredMarket.categoryLabel}
                          </span>
                          <span className="front-card-monogram">
                            {shortMonogram(featuredMarket.title)}
                          </span>
                        </div>
                      }
                    />
                  ) : (
                    <div className="front-market-cover-art" aria-hidden="true">
                      <span className="front-cover-code">
                        {featuredMarket.categoryCode || featuredMarket.categoryLabel}
                      </span>
                      <span className="front-card-monogram">
                        {shortMonogram(featuredMarket.title)}
                      </span>
                    </div>
                  )}
                  <span className="front-stage-corner-tag">{featuredMarket.categoryLabel}</span>
                </div>
                <div className="front-stage-media-foot">
                  <div className="front-stage-media-copy">
                    <strong className="front-stage-title">{featuredMarket.title}</strong>
                    <span className="front-stage-sub">
                      {featuredMarket.priceLabel}
                      {featuredMarket.summary ? ` · ${featuredMarket.summary}` : ""}
                    </span>
                  </div>
                  <span className="front-market-view-btn">View</span>
                </div>
              </Link>
            </aside>
          )}
        </div>

        {showLive && (
          <section className="front-band" aria-labelledby="front-live-play-heading">
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                {hasActiveBroadcast && <span className="front-live-dot" aria-hidden="true" />}
                <h2 id="front-live-play-heading">Live &amp; Play</h2>
              </div>
              <div className="front-band-links">
                <Link className="front-quiet-link" to="/live">
                  Streams
                </Link>
                <Link className="front-quiet-link" to="/showdowns">
                  Showdowns
                </Link>
                <Link className="front-quiet-link" to="/build-together">
                  Build Together <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <div className="front-card-row front-card-row-4">
              {liveSessions.slice(0, 4).map(stream => (
                <Link
                  key={stream.id}
                  to={stream.to || `/live/${encodeURIComponent(stream.slug)}`}
                  className="front-live-card"
                >
                  <div className="front-live-card-body">
                    <div className="front-card-eyebrow">
                      {stream.status === "live" ? (
                        <span className="front-live-badge">
                          <span className="front-live-dot" aria-hidden="true" />
                          LIVE
                        </span>
                      ) : (
                        <span className="front-mono-label">
                          {stream.kind === "showdown"
                            ? "Showdown"
                            : stream.status === "scheduled"
                              ? "Upcoming"
                              : "Stream"}
                        </span>
                      )}
                      {stream.engine && <span className="front-mono-label">{stream.engine}</span>}
                    </div>
                    <h3>{stream.title}</h3>
                    <p className="front-live-card-sub">
                      {stream.projectTitle} · {stream.hostName}
                    </p>
                    <div className="front-live-card-foot">
                      <span>
                        {stream.kind === "showdown"
                          ? "Build Showdown"
                          : `${stream.shippedCount} shipped · ${stream.queuedPitchCount} pitched`}
                      </span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {(showProjects || showTesting) && (
          <section
            className={`front-dual-band${showProjects && showTesting ? "" : " is-single"}`}
            aria-label="Projects and Testing Suite"
          >
            {showProjects && (
              <div className="front-dual-col">
                <header className="front-band-head">
                  <div className="front-band-title-wrap">
                    <h2 id="foundry-discovery-title">Projects &amp; Recruiting</h2>
                    {foundryCountNote && (
                      <span className="front-live-metrics">{foundryCountNote}</span>
                    )}
                  </div>
                  <Link className="front-quiet-link" to="/projects">
                    All projects <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </header>

                <div className="front-roles">
                  {projectsError ? (
                    <div className="front-load-state" role="alert">
                      <p className="front-sparse">
                        {projectsError.message || "Projects unavailable."}
                      </p>
                      {onRetryProjects && (
                        <button type="button" className="text-link" onClick={onRetryProjects}>
                          Retry Projects <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ) : projectsLoading && !(projectRows && projectRows.length) ? (
                    <SectionLoader className="front-loading" label="Loading Open Roles…" />
                  ) : projectRows && projectRows.length > 0 ? (
                    <div className="front-table-scroll">
                      <table
                        className="front-compact-table"
                        aria-labelledby="foundry-discovery-title"
                      >
                        <thead>
                          <tr>
                            <th>Project</th>
                            <th>Looking For</th>
                            <th>Engine</th>
                            <th>Terms</th>
                          </tr>
                        </thead>
                        <tbody>
                          {projectRows.map(row => (
                            <tr key={row.id}>
                              <td>
                                <div className="front-table-project">
                                  <div className="front-table-project-title">
                                    <Link to={`/projects/${encodeURIComponent(row.id)}`}>
                                      {row.name}
                                    </Link>
                                    {row.demo && <span className="front-sample-chip">Sample</span>}
                                  </div>
                                  {row.tagline && (
                                    <span className="front-table-project-sub">{row.tagline}</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className="front-table-roles">
                                  {row.roles.slice(0, 2).map((role, index) =>
                                    role.id ? (
                                      <Link
                                        key={role.id}
                                        className="front-role-chip"
                                        to={`/projects/${encodeURIComponent(row.id)}/roles/${encodeURIComponent(role.id)}`}
                                      >
                                        {role.title}
                                      </Link>
                                    ) : (
                                      <span key={`${row.id}-${index}`} className="front-role-chip">
                                        {role.title}
                                      </span>
                                    )
                                  )}
                                  {row.totalOpenRoles > 2 && (
                                    <span className="front-role-more">
                                      +{row.totalOpenRoles - 2}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="front-table-mono">{row.engineLabel}</td>
                              <td className="front-table-terms">{row.termsLabel}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    roles
                  )}
                </div>
              </div>
            )}

            {showTesting && testingState.status === "populated" && (
              <div className="front-dual-col">
                <header className="front-band-head">
                  <div className="front-band-title-wrap">
                    <h2 id="front-testing-title">Testing Suite</h2>
                  </div>
                  <Link className="front-quiet-link" to="/testing">
                    All runs <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </header>

                <div className="front-table-scroll">
                  <table className="front-compact-table" aria-labelledby="front-testing-title">
                    <thead>
                      <tr>
                        <th>Build</th>
                        <th>Payout</th>
                        <th>Seats</th>
                      </tr>
                    </thead>
                    <tbody>
                      {testingState.items.map(test => {
                        const filled = Math.max(0, test.totalSlots - test.openSlots);
                        const pct =
                          test.totalSlots > 0
                            ? Math.min(100, Math.round((filled / test.totalSlots) * 100))
                            : 0;
                        return (
                          <tr key={test.id}>
                            <td>
                              <div className="front-table-project">
                                <div className="front-table-project-title">
                                  <Link to={`/testing/${encodeURIComponent(test.id)}`}>
                                    {test.title}
                                  </Link>
                                  <span className="front-mono-inline">
                                    v{test.versionLabel.replace(/^v+/i, "")}
                                  </span>
                                </div>
                                <span className="front-table-project-sub">
                                  {test.targetLabel} · {test.minTierLabel}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span className={`front-bounty-tag${test.isPaid ? " is-paid" : ""}`}>
                                {test.bountyLabel}
                              </span>
                            </td>
                            <td>
                              <div className="front-seats-cell">
                                <span className="front-table-mono">
                                  {filled}/{test.totalSlots}
                                </span>
                                <span className="front-seats-track" aria-hidden="true">
                                  <span
                                    className="front-seats-fill"
                                    style={{ width: `${pct}%` }}
                                  />
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {showMarketplace && (
          <section className="front-band front-market-band" aria-labelledby="front-market-heading">
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <h2 id="front-market-heading">Marketplace</h2>
                {!showProjects && foundryCountNote && (
                  <span className="front-live-metrics">{foundryCountNote}</span>
                )}
              </div>
              <div className="front-band-links">
                <Link className="front-quiet-link" to="/marketplace/sell">
                  Sell
                </Link>
                <Link className="front-quiet-link" to="/marketplace">
                  All listings <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <nav className="front-cat-links" aria-label="Marketplace categories">
              {marketQuickLinks.map(link => (
                <Link key={link.to} to={link.to} className="front-cat-link">
                  {link.label}
                </Link>
              ))}
            </nav>

            {marketplaceState.status === "populated" ? (
              <ul
                className="front-market-grid front-live-rows"
                aria-label="Latest Marketplace listings"
              >
                {marketplaceState.items.slice(0, 4).map(item => (
                  <li key={item.id}>
                    <Link
                      className="front-market-card"
                      to={`/marketplace/products/${encodeURIComponent(item.id)}`}
                    >
                      <div className="front-market-cover">
                        {item.coverMediaId || item.coverUrl ? (
                          <ResponsiveMedia
                            mediaId={item.coverMediaId}
                            media={item.coverMedia}
                            src={item.coverUrl}
                            alt={item.coverAlt || item.title}
                            imageWidth={512}
                            sizes="(max-width: 720px) 100vw, 25vw"
                            retryable={false}
                            fallback={
                              <div className="front-market-cover-art" aria-hidden="true">
                                <span className="front-cover-code">
                                  {item.categoryCode || item.categoryLabel}
                                </span>
                                <span className="front-card-monogram">
                                  {shortMonogram(item.title)}
                                </span>
                              </div>
                            }
                          />
                        ) : (
                          <div className="front-market-cover-art" aria-hidden="true">
                            <span className="front-cover-code">
                              {item.categoryCode || item.categoryLabel}
                            </span>
                            <span className="front-card-monogram">{shortMonogram(item.title)}</span>
                          </div>
                        )}
                      </div>
                      <div className="front-market-card-body">
                        <div className="front-card-eyebrow">
                          <span className="front-market-cat">{item.categoryLabel}</span>
                          {item.hasXRay !== false && (
                            <PackageXRayBadge size="small" iconSize={16} />
                          )}
                        </div>
                        <strong className="front-market-card-title">{item.title}</strong>
                        {item.summary && (
                          <p className="front-market-card-summary">{item.summary}</p>
                        )}
                        <div className="front-market-card-foot">
                          <span className="front-market-card-price">{item.priceLabel}</span>
                          <span className="front-market-view-btn">View</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="front-market-honest-bar">
                <p className="front-live-honest">No listings published yet.</p>
                <Link className="front-quiet-link" to="/marketplace/sell">
                  Sell <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
        )}

        {showGlintBand && (
          <section
            className="front-band front-glint-band"
            data-surface="glint"
            aria-labelledby="front-glint-heading"
          >
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <span className="front-surface-mark" aria-hidden="true" />
                <h2 id="front-glint-heading">Glint Arcade</h2>
                <span className="front-mono-label">HTML5 / WebGL</span>
              </div>
              <div className="front-band-links">
                <Link className="front-quiet-link" to="/glint/studio">
                  Studio
                </Link>
                <Link className="front-quiet-link" to="/glint">
                  All games <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </header>

            {glintItems.length === 1 ? (
              <Link
                className="front-glint-feature"
                to={`/glint/games/${encodeURIComponent(glintItems[0].slug)}`}
              >
                <div className="front-glint-thumb">
                  {glintItems[0].coverMediaId || glintItems[0].coverMedia ? (
                    <ResponsiveMedia
                      mediaId={glintItems[0].coverMediaId || glintItems[0].coverMedia?.id}
                      media={glintItems[0].coverMedia}
                      alt={glintItems[0].title}
                      imageWidth={512}
                      sizes="(max-width: 720px) 100vw, 40vw"
                      retryable={false}
                      fallback={
                        <span className="front-card-monogram">
                          {shortMonogram(glintItems[0].title)}
                        </span>
                      }
                    />
                  ) : (
                    <span className="front-card-monogram">
                      {shortMonogram(glintItems[0].title)}
                    </span>
                  )}
                </div>
                <div className="front-glint-feature-body">
                  <span className="front-mono-label">{glintItems[0].genreLabel}</span>
                  <strong className="front-glint-feature-title">{glintItems[0].title}</strong>
                  <div className="front-glint-foot">
                    <span className="front-glint-meta">
                      {glintItems[0].priceLabel}
                      {glintItems[0].creatorName ? ` · ${glintItems[0].creatorName}` : ""}
                    </span>
                    <span className="front-glint-play">
                      <Play size={10} weight="fill" aria-hidden="true" />
                      Play
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <ul
                className="front-glint-grid"
                data-count={Math.min(glintItems.length, 4)}
                aria-label="Browser games on Glint Arcade"
              >
                {glintItems.slice(0, 4).map(game => (
                  <li key={game.id}>
                    <Link
                      className="front-glint-card"
                      to={`/glint/games/${encodeURIComponent(game.slug)}`}
                    >
                      <div className="front-glint-thumb">
                        {game.coverMediaId || game.coverMedia ? (
                          <ResponsiveMedia
                            mediaId={game.coverMediaId || game.coverMedia?.id}
                            media={game.coverMedia}
                            alt={game.title}
                            imageWidth={512}
                            sizes="(max-width: 720px) 50vw, 25vw"
                            retryable={false}
                            fallback={
                              <span className="front-card-monogram">
                                {shortMonogram(game.title)}
                              </span>
                            }
                          />
                        ) : (
                          <span className="front-card-monogram">{shortMonogram(game.title)}</span>
                        )}
                      </div>
                      <div className="front-glint-body">
                        <strong className="front-glint-title">{game.title}</strong>
                        <div className="front-glint-foot">
                          <span className="front-glint-meta">
                            {game.genreLabel} · {game.priceLabel}
                          </span>
                          <span className="front-glint-play">
                            <Play size={10} weight="fill" aria-hidden="true" />
                            Play
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {showPulse && pulseState.status === "populated" && (
          <section
            className="front-band front-pulse-band"
            data-surface="alloy"
            aria-labelledby="front-alloy-heading"
          >
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <span className="front-surface-mark" aria-hidden="true" />
                <h2 id="front-alloy-heading">Alloy Pulse</h2>
              </div>
              <div className="front-band-links">
                <Link className="front-quiet-link" to="/alloy">
                  Hubs
                </Link>
                <Link className="front-quiet-link" to="/alloy/pulse">
                  All posts <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <ul className="front-pulse-grid" aria-label="Latest Alloy Pulse devlogs">
              {pulseState.items.slice(0, 3).map(post => (
                <li key={post.id}>
                  <Link
                    className="front-pulse-card"
                    to={`/alloy/posts/${encodeURIComponent(post.id)}`}
                  >
                    <div className="front-pulse-head">
                      <strong>{post.authorName}</strong>
                      {post.authorHandle && (
                        <span className="front-mono-inline">@{post.authorHandle}</span>
                      )}
                      {post.tagLabel && (
                        <span className="front-mono-label front-pulse-tag">{post.tagLabel}</span>
                      )}
                    </div>
                    <p className="front-pulse-excerpt">{post.excerpt}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {showPeople && (
          <section className="front-band front-people" aria-labelledby="home-people">
            <header className="front-band-head">
              <h2 id="home-people">People on Foundry</h2>
              <Link className="front-quiet-link" to="/people">
                All people <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </header>
            <div className="front-people-set">
              <HomePeople state={peopleState} />
            </div>
          </section>
        )}

        <nav className="front-utility-bar" aria-label="Free Foundry tools">
          <span className="front-utility-label">Tools</span>
          <div className="front-utility-links">
            {utilityTools.map(item => (
              <Link key={item.to} className="front-utility-link" to={item.to}>
                {item.label}
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </nav>
      </div>

      <FoundryFooter compact />
    </div>
  );
}
