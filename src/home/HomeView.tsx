import type { ChangeEventHandler, FormEventHandler, ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ArrowRight, Check, Play } from "@/components/icons";
import type { MediaAttachment } from "../domain/models";
import { SectionLoader } from "../components/loading/Loaders";
import { HomeHeroView } from "./HomeHeroView";
import { usePublicMetrics } from "./metrics";
import "../home.css";
import "./home-flow.css";

export { HomeHeroView };

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

const marketQuickLinks = [
  { label: "All", to: "/marketplace" },
  { label: "Tools", to: "/marketplace?categories=tools-utilities" },
  { label: "Assets", to: "/marketplace?categories=game-assets" },
  { label: "Templates", to: "/marketplace?categories=templates-starters" },
  { label: "Plugins", to: "/marketplace?categories=plugins-extensions" },
  { label: "Courses", to: "/learning/courses" }
] as const;

const roomStripItems = [
  {
    index: "01",
    surface: "foundry" as const,
    name: "Foundry",
    summary: "Public projects, X-Ray inspected downloads, and 0%-fee playtesting.",
    links: [
      { label: "Marketplace", to: "/marketplace" },
      { label: "Projects", to: "/projects" },
      { label: "Testing", to: "/testing" },
      { label: "Workspace", to: "/workspace" }
    ]
  },
  {
    index: "02",
    surface: "alloy" as const,
    name: "Alloy",
    summary: "Team hubs with chat rooms, Kanban boards, visual diffs, and Pulse devlogs.",
    links: [
      { label: "Hubs", to: "/alloy" },
      { label: "Pulse", to: "/alloy/pulse" }
    ]
  },
  {
    index: "03",
    surface: "glint" as const,
    name: "Glint",
    summary: "Instant HTML5 and WebGL browser games, game jams, and creator studio.",
    links: [
      { label: "Arcade", to: "/glint" },
      { label: "Studio", to: "/glint/studio" }
    ]
  }
] as const;

const instantTools = [
  {
    title: "Package X-Ray",
    summary: "Inspect any .zip for readable source, outbound hosts, and SHA-256.",
    to: "/try/package-xray"
  },
  {
    title: "3D Business Card",
    summary: "Export a live QR card, contact file, and print-ready PDF.",
    to: "/business-card"
  },
  {
    title: "GitHub Importer",
    summary: "Create a Foundry project page and open roles from a public repo.",
    to: "/try/github-import"
  },
  {
    title: "Resume Builder",
    summary: "Format and export a developer or game-dev resume as PDF.",
    to: "/try/resume"
  }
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

/** Editorial hairline Discover view inside Foundry's unified siderail.
 * Inactive features stay hidden when their live API returns empty. */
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

  const hasProjectsContent = Boolean(
    projectsLoading || projectsError || (projectRows && projectRows.length > 0) || roles
  );
  const hasTestingContent = testingState.status === "populated";
  const hasGlintContent = glintState.status === "populated";
  const hasPulseContent = pulseState.status === "populated";
  const effectiveHero = hero || <HomeHeroView start={start} />;

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className={`front-lead${activeLiveSession ? "" : " is-single"}`}>
          <div className="front-lead-primary">{effectiveHero}</div>

          {activeLiveSession && (
            <aside className="front-hero-stage" aria-label="Active live session">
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
        </div>

        {liveSessions.length > 0 && (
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

        <section className="front-band front-market-band" aria-labelledby="front-market-heading">
          <header className="front-band-head">
            <div className="front-band-title-wrap">
              <h2 id="front-market-heading">Marketplace</h2>
              <nav className="front-cat-links" aria-label="Marketplace categories">
                {marketQuickLinks.map(link => (
                  <Link key={link.to} to={link.to} className="front-cat-link">
                    {link.label}
                  </Link>
                ))}
              </nav>
              {!hasProjectsContent && foundryCountNote && (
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

          {marketplaceState.status === "populated" ? (
            <ul
              className="front-market-grid front-live-rows"
              aria-label="Latest inspected Marketplace listings"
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
                          <span className="front-xray-inline">
                            <Check size={11} weight="bold" aria-hidden="true" />
                            X-Ray
                          </span>
                        )}
                      </div>
                      <strong className="front-market-card-title">{item.title}</strong>
                      <div className="front-market-card-foot">
                        <span className="front-market-card-price">{item.priceLabel}</span>
                        {item.isFree ? (
                          <span className="front-market-action">
                            Open <ArrowRight size={12} aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="front-market-meta">Up to 97% to creator</span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="front-market-honest-bar">
              <p className="front-live-honest">
                Every uploaded ZIP is scanned by Package X-Ray for readable source, outbound hosts,
                and SHA-256 before download.
              </p>
              <Link className="front-quiet-link" to="/try/package-xray">
                Open Package X-Ray <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        {hasGlintContent && (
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

            <ul className="front-glint-grid" aria-label="Browser games on Glint Arcade">
              {glintState.items.slice(0, 4).map(game => (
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
                            <span className="front-card-monogram">{shortMonogram(game.title)}</span>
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
          </section>
        )}

        {(hasProjectsContent || hasTestingContent) && (
          <section
            className={`front-dual-band${hasProjectsContent && hasTestingContent ? "" : " is-single"}`}
            aria-label="Projects and Testing Suite"
          >
            {hasProjectsContent && (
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

            {hasTestingContent && (
              <div className="front-dual-col">
                <header className="front-band-head">
                  <div className="front-band-title-wrap">
                    <h2 id="front-testing-title">Testing Suite</h2>
                    <span className="front-zero-fee-inline">0% fee</span>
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

        {hasPulseContent && (
          <section
            className="front-band front-pulse-band"
            data-surface="alloy"
            aria-labelledby="front-alloy-heading"
          >
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <span className="front-surface-mark" aria-hidden="true" />
                <h2 id="front-alloy-heading">Alloy Pulse</h2>
                <span className="front-mono-label">$0 / seat</span>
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

        <section className="front-rooms-strip" aria-label="Foundry, Alloy, and Glint">
          {roomStripItems.map(room => (
            <div key={room.surface} className="front-room-col" data-surface={room.surface}>
              <div className="front-room-head">
                <span className="front-room-index">{room.index}</span>
                <h2>{room.name}</h2>
              </div>
              <p className="front-room-summary">{room.summary}</p>
              <nav className="front-room-links" aria-label={`${room.name} links`}>
                {room.links.map(link => (
                  <Link key={link.to} to={link.to}>
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
          ))}
        </section>

        <section className="front-band front-tools-band" aria-labelledby="front-wedges-title">
          <header className="front-band-head">
            <h2 id="front-wedges-title">Free Tools</h2>
            <Link className="front-quiet-link front-tools-mcp" to="/mcp">
              MCP for Claude Code, Codex &amp; Cursor <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </header>

          <ul className="front-tools-grid" aria-labelledby="front-wedges-title">
            {instantTools.map(({ title, summary, to }) => (
              <li key={to}>
                <Link className="front-tool-cell" to={to}>
                  <span className="front-tool-copy">
                    <span className="front-tool-title">{title}</span>
                    <span className="front-tool-summary">{summary}</span>
                  </span>
                  <ArrowRight className="front-tool-arrow" size={14} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {peopleState.status !== "empty" && (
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

        <div className="front-economics" aria-label="Platform fees">
          <div className="front-economics-facts">
            <span>$0 collaborator seats</span>
            <span className="front-sep" aria-hidden="true">
              ·
            </span>
            <span>0% fee on playtesting</span>
            <span className="front-sep" aria-hidden="true">
              ·
            </span>
            <span>Up to 97% creator payout</span>
          </div>
          <div className="front-economics-links">
            <Link className="front-quiet-link" to="/pricing">
              Pricing <ArrowRight size={13} aria-hidden="true" />
            </Link>
            <Link className="front-quiet-link" to="/about">
              About
            </Link>
          </div>
        </div>
      </div>

      <FoundryFooter compact />
    </div>
  );
}
