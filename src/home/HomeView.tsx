import type { ChangeEventHandler, FormEventHandler, ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import {
  ArrowRight,
  Check,
  Flask,
  GameController,
  Pulse,
  ShieldCheck
} from "@/components/icons";
import type { MediaAttachment } from "../domain/models";
import { SectionLoader } from "../components/loading/Loaders";
import { HomeHeroView } from "./HomeHeroView";
import { usePublicMetrics } from "./metrics";
import "../home.css";
import "./home-flow.css";

export { HomeHeroView };

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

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

/** Honest Discover view inside Foundry's unified siderail:
 * Only renders live sections that actually have real data (no fake placeholders for inactive formats). */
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
                className="front-stage-card front-stage-card-real"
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
                  <span className="front-stage-chip is-muted">{activeLiveSession.engine}</span>
                </div>
                <strong className="front-stage-title">{activeLiveSession.title}</strong>
                <span className="front-stage-sub">
                  {activeLiveSession.projectTitle} · Hosted by {activeLiveSession.hostName}
                </span>
                <div className="front-stage-real-foot">
                  <span className="front-table-mono">
                    {activeLiveSession.kind === "showdown"
                      ? "Live Build Showdown"
                      : `${activeLiveSession.shippedCount} shipped · ${activeLiveSession.queuedPitchCount} pitched`}
                  </span>
                  <span className="front-stage-cta">
                    {activeLiveSession.status === "live" ? "Watch" : "Open"}
                    <ArrowRight size={13} aria-hidden="true" />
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
                <span className="front-live-dot" aria-hidden="true" />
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
                  className="front-live-card front-live-card-compact"
                >
                  <div className="front-live-card-body">
                    <div className="front-studio-card-top">
                      {stream.status === "live" ? (
                        <span className="front-live-badge">
                          <span className="front-live-dot" aria-hidden="true" />
                          LIVE
                        </span>
                      ) : (
                        <span className="front-mono-chip">
                          {stream.kind === "showdown"
                            ? "Showdown"
                            : stream.status === "scheduled"
                              ? "Upcoming"
                              : "Stream"}
                        </span>
                      )}
                      {stream.engine && <span className="front-mono-chip">{stream.engine}</span>}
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
                      <ArrowRight size={13} aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="front-band" aria-labelledby="front-market-heading">
          <header className="front-band-head">
            <div className="front-band-title-wrap">
              <h2 id="front-market-heading">Marketplace</h2>
              <span className="front-band-sub">
                Tools, assets, templates, and indie releases inspected with Package X-Ray.
              </span>
              {!hasProjectsContent && foundryCountNote && (
                <span className="front-live-metrics">{foundryCountNote}</span>
              )}
            </div>
            <div className="front-band-links">
              <Link className="front-quiet-link" to="/marketplace/sell">
                Start Selling
              </Link>
              <Link className="front-quiet-link" to="/marketplace">
                All Listings <ArrowRight size={13} aria-hidden="true" />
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
                              <span className="front-stage-chip">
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
                          <span className="front-stage-chip">
                            {item.categoryCode || item.categoryLabel}
                          </span>
                          <span className="front-card-monogram">{shortMonogram(item.title)}</span>
                        </div>
                      )}
                    </div>
                    <div className="front-market-card-body">
                      <div className="front-studio-card-top">
                        <span className="front-mono-chip">{item.categoryLabel}</span>
                        {item.hasXRay !== false && (
                          <span className="front-xray-chip">
                            <ShieldCheck size={12} aria-hidden="true" />
                            X-Ray
                          </span>
                        )}
                      </div>
                      <strong className="front-market-card-title">{item.title}</strong>
                      <span className="front-split-caption">
                        {item.isFree ? "Free · $0 platform fee" : "Up to 97% creator payout"}
                      </span>
                      <div className="front-market-card-foot">
                        <span className="front-market-card-price">{item.priceLabel}</span>
                        <span className="front-market-view-link">
                          View <ArrowRight size={12} aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="front-market-honest-bar">
              <p className="front-live-honest">
                Every uploaded ZIP is statically scanned by Package X-Ray for source readability,
                outbound hosts, and SHA-256 before download.
              </p>
              <Link className="front-quiet-link" to="/try/package-xray">
                Try Package X-Ray Scanner <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        {(hasGlintContent || hasPulseContent) && (
          <section
            className={`front-rooms-band${hasGlintContent && hasPulseContent ? "" : " is-single"}`}
            aria-label="Glint Arcade and Alloy Pulse"
          >
            {hasGlintContent && (
              <div className="front-room-panel" aria-labelledby="front-glint-heading">
                <header className="front-col-head">
                  <div className="front-col-title-group">
                    <h2 id="front-glint-heading" className="front-col-title-icon">
                      <GameController size={16} aria-hidden="true" />
                      Glint Arcade
                    </h2>
                    <span className="front-mono-chip">HTML5 &amp; WebGL</span>
                  </div>
                  <div className="front-band-links">
                    <Link className="front-quiet-link" to="/glint/studio">
                      Studio
                    </Link>
                    <Link className="front-quiet-link" to="/glint">
                      Open Arcade <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </header>

                <ul className="front-glint-strip" aria-label="Browser games on Glint Arcade">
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
                              sizes="(max-width: 720px) 50vw, 240px"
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
                        <div className="front-glint-copy">
                          <strong>{game.title}</strong>
                          <span>
                            {game.genreLabel} · {game.priceLabel}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasPulseContent && (
              <div className="front-room-panel" aria-labelledby="front-alloy-heading">
                <header className="front-col-head">
                  <div className="front-col-title-group">
                    <h2 id="front-alloy-heading" className="front-col-title-icon">
                      <Pulse size={16} aria-hidden="true" />
                      Alloy Pulse
                    </h2>
                    <span className="front-mono-chip">$0 / seat</span>
                  </div>
                  <div className="front-band-links">
                    <Link className="front-quiet-link" to="/alloy">
                      Hubs
                    </Link>
                    <Link className="front-quiet-link" to="/alloy/pulse">
                      Open Pulse <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </header>

                <ul className="front-pulse-strip" aria-label="Latest Alloy Pulse devlogs">
                  {pulseState.items.slice(0, 3).map(post => (
                    <li key={post.id}>
                      <Link
                        className="front-pulse-row"
                        to={`/alloy/posts/${encodeURIComponent(post.id)}`}
                      >
                        <div className="front-pulse-head">
                          <strong>{post.authorName}</strong>
                          {post.authorHandle && (
                            <span className="front-mono-inline">@{post.authorHandle}</span>
                          )}
                          {post.tagLabel && (
                            <span className="front-mono-chip">{post.tagLabel}</span>
                          )}
                        </div>
                        <p className="front-pulse-excerpt">{post.excerpt}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {(hasProjectsContent || hasTestingContent) && (
          <section
            className={`front-dual-band${hasProjectsContent && hasTestingContent ? "" : " is-single"}`}
            aria-label="Projects and Testing Suite"
          >
            {hasProjectsContent && (
              <div className="front-dual-panel">
                <header className="front-col-head">
                  <div className="front-col-title-group">
                    <h2 id="foundry-discovery-title">Projects &amp; Recruiting</h2>
                    {foundryCountNote && (
                      <span className="front-live-metrics">{foundryCountNote}</span>
                    )}
                  </div>
                  <Link className="front-quiet-link" to="/projects">
                    All Projects <ArrowRight size={13} aria-hidden="true" />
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
              <div className="front-dual-panel">
                <header className="front-col-head">
                  <div className="front-col-title-group">
                    <h2 id="front-testing-title" className="front-col-title-icon">
                      <Flask size={16} aria-hidden="true" />
                      Testing Suite
                    </h2>
                    <span className="front-zero-fee-chip">0% fee</span>
                  </div>
                  <Link className="front-quiet-link" to="/testing">
                    All Open Runs <ArrowRight size={13} aria-hidden="true" />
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
                      <ArrowRight className="front-tool-arrow" size={15} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="front-tools-mcp">
                <Link to="/mcp">
                  Using Claude Code, Codex, or Cursor? Connect via MCP{" "}
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </p>
            </div>

            <div className="front-live">
              {peopleState.status !== "empty" && (
                <div className="front-people" aria-labelledby="home-people">
                  <header className="front-col-head">
                    <h2 id="home-people">People on Foundry</h2>
                    <Link className="front-quiet-link" to="/people">
                      Explore People <ArrowRight size={13} aria-hidden="true" />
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
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/glint">Glint Arcade</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/alloy/pulse">Alloy Pulse</Link>
              </nav>
            </div>
          </div>

          <div className="front-economics" aria-label="Foundry economics">
            <div className="front-economics-facts">
              <span>
                <Check size={13} aria-hidden="true" /> $0 collaborator seats
              </span>
              <span className="front-hero-sep" aria-hidden="true">
                ·
              </span>
              <span>0% fee on playtesting</span>
              <span className="front-hero-sep" aria-hidden="true">
                ·
              </span>
              <span>Up to 97% creator payout</span>
            </div>
            <div className="front-economics-links">
              <Link className="front-quiet-link" to="/pricing">
                See full pricing <ArrowRight size={13} aria-hidden="true" />
              </Link>
              <Link className="front-quiet-link" to="/about">
                About Foundry
              </Link>
            </div>
          </div>
        </section>
      </div>

      <FoundryFooter compact />
    </div>
  );
}
