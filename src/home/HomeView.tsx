import { useId, type ChangeEventHandler, type FormEventHandler, type ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import {
  ArrowRight,
  Check,
  Flask,
  GameController,
  Play,
  Pulse,
  ShieldCheck
} from "@/components/icons";
import { SectionLoader } from "../components/loading/Loaders";
import { DISCOVER_TOPICS, HomeHeroView, type DiscoverTopic } from "./HomeHeroView";
import { usePublicMetrics } from "./metrics";
import "../home.css";
import "./home-flow.css";

export { HomeHeroView, DISCOVER_TOPICS, type DiscoverTopic };

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

const proofPillars = [
  {
    code: "01",
    title: "0% fee on testing",
    detail: "Direct Stripe payouts to merit-ranked testers."
  },
  {
    code: "02",
    title: "Splits shown up front",
    detail: "Up to 97% creator payout before you publish."
  },
  {
    code: "03",
    title: "Every package gets an X-Ray",
    detail: "Static scan for readability, hosts, and SHA-256."
  },
  {
    code: "04",
    title: "One account, three rooms",
    detail: "Foundry, Alloy Hubs, and Glint Arcade in one shell."
  }
] as const;

const liveFormatRooms = [
  {
    id: "room-streams",
    format: "Streams",
    code: "STRM",
    title: "Creator Live Streams",
    subtitle: "Watch builds live, pitch features, and track shipped items.",
    meta: "Interactive pitch queue",
    to: "/live"
  },
  {
    id: "room-showdowns",
    format: "Showdowns",
    code: "ARNA",
    title: "Iron Chef Showdowns",
    subtitle: "Timed head-to-head build rounds with audience twists.",
    meta: "Sealed final voting",
    to: "/showdowns"
  },
  {
    id: "room-build-together",
    format: "Co-Build",
    code: "COBD",
    title: "Build Together",
    subtitle: "Take turns steering a live browser build with the room.",
    meta: "Live playable snapshots",
    to: "/build-together"
  },
  {
    id: "room-series",
    format: "Episodes",
    code: "EPIS",
    title: "Weekly Episodes",
    subtitle: "Serialized browser games with persistent saves and theory boards.",
    meta: "Spoiler-shielded threads",
    to: "/series"
  },
  {
    id: "room-sprints",
    format: "Sprints",
    code: "SPRT",
    title: "Micro-Sprints",
    subtitle: "Short funded build sprints with milestone check-ins.",
    meta: "Milestone-backed drops",
    to: "/sprints"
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
  categoryCode?: string;
  isFree?: boolean;
  hasXRay?: boolean;
  coverUrl?: string;
  coverMediaId?: string;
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
  engine?: string;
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

function shortMonogram(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return label.trim().slice(0, 2).toUpperCase() || "FD";
}

function StageVisualCanvas({
  uid,
  code,
  accentLive
}: {
  uid: string;
  code: string;
  accentLive?: boolean;
}) {
  return (
    <svg
      className="front-stage-grid-svg"
      viewBox="0 0 480 270"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={`${uid}-grid`} width="32" height="32" patternUnits="userSpaceOnUse">
          <path
            d="M 32 0 L 0 0 0 32"
            fill="none"
            stroke="rgba(236,232,224,0.06)"
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="480" height="270" fill="#141818" />
      <rect width="480" height="270" fill={`url(#${uid}-grid)`} />
      <rect
        x="24"
        y="52"
        width="268"
        height="164"
        rx="4"
        fill="#1c1c24"
        stroke="rgba(236,232,224,0.14)"
        strokeWidth="1"
      />
      <rect x="24" y="52" width="268" height="22" rx="4" fill="#242830" />
      <circle cx="38" cy="63" r="3" fill={accentLive ? "#fc5810" : "#fcc800"} />
      <circle cx="49" cy="63" r="3" fill="rgba(236,232,224,0.22)" />
      <circle cx="60" cy="63" r="3" fill="rgba(236,232,224,0.22)" />
      <path
        d="M 40 184 L 96 142 L 154 162 L 214 114 L 276 150 L 276 202 L 40 202 Z"
        fill="rgba(252,200,0,0.13)"
      />
      <polyline
        points="40,184 96,142 154,162 214,114 276,150"
        fill="none"
        stroke="#fcc800"
        strokeWidth="2"
      />
      <rect
        x="306"
        y="52"
        width="150"
        height="76"
        rx="4"
        fill="#1c1c24"
        stroke="rgba(236,232,224,0.12)"
        strokeWidth="1"
      />
      <rect x="320" y="68" width="68" height="6" rx="2" fill="rgba(236,232,224,0.34)" />
      <rect x="320" y="84" width="114" height="5" rx="2" fill="rgba(236,232,224,0.16)" />
      <rect x="320" y="96" width="94" height="5" rx="2" fill="rgba(236,232,224,0.16)" />
      <rect x="320" y="109" width="52" height="6" rx="2" fill="#fcc800" />
      <rect
        x="306"
        y="140"
        width="150"
        height="76"
        rx="4"
        fill="#1c1c24"
        stroke="rgba(236,232,224,0.12)"
        strokeWidth="1"
      />
      <text
        x="320"
        y="174"
        fill="rgba(236,232,224,0.52)"
        fontFamily="monospace"
        fontSize="11"
        letterSpacing="1.4"
      >
        {code}
      </text>
      <rect x="320" y="188" width="106" height="5" rx="2" fill="rgba(236,232,224,0.16)" />
      <rect x="320" y="200" width="76" height="5" rx="2" fill="rgba(236,232,224,0.12)" />
    </svg>
  );
}

function CardArtworkHeader({
  code,
  monogram,
  badge,
  isLive,
  tagRight
}: {
  code: string;
  monogram: string;
  badge?: string;
  isLive?: boolean;
  tagRight?: string;
}) {
  return (
    <div className="front-card-media" aria-hidden="true">
      <div className="front-card-media-grid" />
      <div className="front-card-media-top">
        {isLive ? (
          <span className="front-live-badge">
            <span className="front-live-dot" />
            LIVE
          </span>
        ) : badge ? (
          <span className="front-stage-chip">{badge}</span>
        ) : (
          <span className="front-stage-chip">{code}</span>
        )}
        {tagRight && <span className="front-stage-chip is-muted">{tagRight}</span>}
      </div>
      <div className="front-card-media-center">
        <span className="front-card-monogram">{monogram}</span>
      </div>
    </div>
  );
}

/** Concept 9 + Concept 6 unified Discover screen:
 * 1. Editorial Hero Split (55/45) with interactive SHOW ME topic filter + dark Live-Stage Preview Card
 * 2. Compact 4-Column Proof Strip
 * 3. Live & Play 4-Column Row
 * 4. Side-by-Side Split: Projects & Recruiting compact table (60%) + Testing Suite runs table (40%)
 * 5. Marketplace 4-Column Compact Studio Row
 * 6. Glint Arcade Strip + From Alloy Hubs Pulse Strip (all single-domain in-app links)
 * 7. Free tools, People on Foundry, and Economics strip */
export function HomeView({
  start,
  hero,
  activeTopic = "everything",
  onSelectTopic,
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
  activeTopic?: DiscoverTopic;
  onSelectTopic?: (topic: DiscoverTopic) => void;
  projectRows?: HomeProjectRowItem[];
  projectsLoading?: boolean;
  projectsError?: Error;
  onRetryProjects?: () => void;
  /** Kept optional for compatibility with callers/tests. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  liveState?: HomeLiveState;
  testingState?: HomeTestingState;
  glintState?: HomeGlintState;
  pulseState?: HomePulseState;
  /** Fallback role list or error/loading node when provided directly. */
  roles?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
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

  const featuredLive =
    liveState.status === "populated"
      ? liveState.items.find(item => item.status === "live") || liveState.items[0]
      : undefined;
  const featuredLiveHref = featuredLive
    ? featuredLive.to || `/live/${encodeURIComponent(featuredLive.slug)}`
    : "/live";

  const showLiveBand = activeTopic === "everything" || activeTopic === "watching";
  const showProjectsCol =
    activeTopic === "everything" ||
    activeTopic === "making" ||
    activeTopic === "hiring" ||
    activeTopic === "testing";
  const showTestingCol = activeTopic === "everything" || activeTopic === "testing";
  const showMarketBand = activeTopic === "everything" || activeTopic === "making";
  const showGlintBand = activeTopic === "everything" || activeTopic === "watching";
  const showAlloyBand =
    activeTopic === "everything" || activeTopic === "making" || activeTopic === "watching";
  const showUtilityBand =
    activeTopic === "everything" || activeTopic === "making" || activeTopic === "hiring";

  const activeTopicLabel =
    DISCOVER_TOPICS.find(topic => topic.id === activeTopic)?.label || "Everything";

  // Combine real live streams/showdowns first, then fill up to 4 slots cleanly with real Foundry Live rooms.
  const liveCards = (() => {
    const realItems =
      liveState.status === "populated"
        ? liveState.items.slice(0, 4).map(stream => ({
            id: stream.id,
            to: stream.to || `/live/${encodeURIComponent(stream.slug)}`,
            isLive: stream.status === "live",
            badge:
              stream.kind === "showdown"
                ? "Showdown"
                : stream.status === "scheduled"
                  ? "Upcoming"
                  : "Stream",
            code: stream.kind === "showdown" ? "ARNA" : "STRM",
            tagRight: stream.engine || (stream.kind === "showdown" ? "Arena" : "Live Room"),
            title: stream.title,
            subtitle: `${stream.projectTitle} · ${stream.hostName}`,
            footerLeft:
              stream.kind === "showdown"
                ? "Head-to-head build"
                : `${stream.shippedCount} shipped · ${stream.queuedPitchCount} pitched`
          }))
        : [];
    if (realItems.length >= 4) return realItems.slice(0, 4);
    const existingRoutes = new Set(realItems.map(item => item.to));
    const fillers = liveFormatRooms
      .filter(room => !existingRoutes.has(room.to))
      .slice(0, 4 - realItems.length)
      .map(room => ({
        id: room.id,
        to: room.to,
        isLive: false,
        badge: room.format,
        code: room.code,
        tagRight: "Foundry Live",
        title: room.title,
        subtitle: room.subtitle,
        footerLeft: room.meta
      }));
    return [...realItems, ...fillers];
  })();

  const dualIsSingle = showProjectsCol !== showTestingCol;
  const effectiveHero = hero || (
    <HomeHeroView start={start} activeTopic={activeTopic} onSelectTopic={onSelectTopic} />
  );

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className="front-lead">
          <div className="front-lead-primary">{effectiveHero}</div>

          <aside className="front-hero-stage" aria-label="Featured live build stage">
            <Link className="front-stage-card" to={featuredLiveHref}>
              <div className="front-stage-viewport">
                <StageVisualCanvas
                  uid={uid}
                  code={featuredLive?.engine?.toUpperCase() || "FOUNDRY LIVE"}
                  accentLive={featuredLive?.status === "live"}
                />
                <div className="front-stage-overlay-top">
                  {featuredLive?.status === "live" ? (
                    <span className="front-live-badge">
                      <span className="front-live-dot" aria-hidden="true" />
                      LIVE
                    </span>
                  ) : (
                    <span className="front-stage-chip">
                      {featuredLive?.status === "scheduled"
                        ? "UPCOMING STREAM"
                        : featuredLive?.kind === "showdown"
                          ? "SHOWDOWN ARENA"
                          : "LIVE STUDIO"}
                    </span>
                  )}
                  <span className="front-stage-chip is-muted">
                    {featuredLive?.engine || "Streams · Showdowns"}
                  </span>
                </div>
                <div className="front-stage-play" aria-hidden="true">
                  <Play size={16} weight="fill" />
                </div>
              </div>

              <div className="front-stage-footer">
                <div className="front-stage-meta">
                  <strong className="front-stage-title">
                    {featuredLive ? featuredLive.title : "Live Dev Streams & Iron Chef Showdowns"}
                  </strong>
                  <span className="front-stage-sub">
                    {featuredLive
                      ? `${featuredLive.projectTitle} · Hosted by ${featuredLive.hostName}`
                      : "Pitch live features, vote on twists, and watch playable builds ship."}
                  </span>
                </div>
                <span className="front-stage-cta">
                  {featuredLive?.status === "live" ? "Watch" : "Open Live"}
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </div>
            </Link>
          </aside>
        </div>

        <section className="front-proof-strip" aria-label="Foundry platform guarantees">
          {proofPillars.map(item => (
            <div key={item.code} className="front-proof-cell">
              <div className="front-proof-head">
                <span className="front-proof-code">{item.code}</span>
                <strong className="front-proof-title">{item.title}</strong>
              </div>
              <p className="front-proof-detail">{item.detail}</p>
            </div>
          ))}
        </section>

        {activeTopic !== "everything" && onSelectTopic && (
          <div className="front-active-topic-bar" role="status">
            <span>
              Showing <strong>{activeTopicLabel}</strong> across Foundry, Alloy, and Glint.
            </span>
            <button
              type="button"
              className="front-quiet-btn"
              onClick={() => onSelectTopic("everything")}
            >
              Show everything
            </button>
          </div>
        )}

        {showLiveBand && (
          <section className="front-band" aria-labelledby="front-live-play-heading">
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <span className="front-live-dot" aria-hidden="true" />
                <h2 id="front-live-play-heading">Live &amp; Play</h2>
                <span className="front-band-sub">
                  Creator streams, Iron Chef showdowns, Build Together, and weekly episodes.
                </span>
              </div>
              <div className="front-band-links">
                <Link className="front-quiet-link" to="/live">
                  Streams
                </Link>
                <Link className="front-quiet-link" to="/showdowns">
                  Showdowns
                </Link>
                <Link className="front-quiet-link" to="/build-together">
                  Build Together
                </Link>
                <Link className="front-quiet-link" to="/series">
                  Episodes
                </Link>
                <Link className="front-quiet-link" to="/sprints">
                  Sprints <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <div className="front-card-row front-card-row-4">
              {liveCards.map(item => (
                <Link key={item.id} to={item.to} className="front-live-card">
                  <CardArtworkHeader
                    code={item.code}
                    monogram={shortMonogram(item.title)}
                    badge={item.badge}
                    isLive={item.isLive}
                    tagRight={item.tagRight}
                  />
                  <div className="front-live-card-body">
                    <h3>{item.title}</h3>
                    <p className="front-live-card-sub">{item.subtitle}</p>
                    <div className="front-live-card-foot">
                      <span>{item.footerLeft}</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {(showProjectsCol || showTestingCol) && (
          <section
            className={`front-dual-band${dualIsSingle ? " is-single" : ""}`}
            aria-label="Projects and Recruiting alongside 0% Merit-Ranked Testing Suite"
          >
            {showProjectsCol && (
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
                      <p className="front-sparse">{projectsError.message || "Projects unavailable."}</p>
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
                      <table className="front-compact-table" aria-labelledby="foundry-discovery-title">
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
                  ) : roles ? (
                    roles
                  ) : (
                    <div className="front-empty-inline">
                      <p className="front-sparse">
                        No open project roles yet. Post a project to list the first role here.
                      </p>
                      <Link className="front-quiet-link" to="/projects/new">
                        Post a Project <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {showTestingCol && (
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

                {testingState.status === "populated" ? (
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
                ) : (
                  <div className="front-testing-honest">
                    <p className="front-sparse">
                      Testers keep 100% of direct Stripe payouts with 0% Foundry fee. Complete 3
                      free starter runs to unlock paid bounties.
                    </p>
                    <div className="front-merit-steps">
                      <span>1. Free runs (3)</span>
                      <span>2. Proven rank</span>
                      <span>3. Paid direct Stripe</span>
                    </div>
                    <div className="front-testing-cta-row">
                      <Link className="button small" to="/testing/new">
                        Post a Build
                      </Link>
                      <Link className="front-quiet-link" to="/testing">
                        Browse Testing Suite <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {showMarketBand && (
          <section className="front-band" aria-labelledby="front-market-heading">
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <h2 id="front-market-heading">Marketplace</h2>
                <span className="front-band-sub">
                  Package X-Ray static scan on every archive. Creator splits shown up front.
                </span>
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
                            src={item.coverUrl}
                            alt={item.coverAlt || item.title}
                            imageWidth={480}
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
                              X-Ray clear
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
        )}

        {(showGlintBand || showAlloyBand) && (
          <section
            className={`front-rooms-band${showGlintBand && showAlloyBand ? "" : " is-single"}`}
            aria-label="Glint Arcade and Alloy Hubs"
          >
            {showGlintBand && (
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

                {glintState.status === "populated" ? (
                  <ul className="front-glint-strip" aria-label="Playable Glint browser games">
                    {glintState.items.slice(0, 4).map(game => (
                      <li key={game.id}>
                        <Link
                          className="front-glint-card"
                          to={`/glint/games/${encodeURIComponent(game.slug)}`}
                        >
                          <div className="front-glint-thumb">
                            {game.coverMediaId ? (
                              <ResponsiveMedia
                                mediaId={game.coverMediaId}
                                alt={game.title}
                                imageWidth={360}
                                sizes="(max-width: 720px) 50vw, 240px"
                                retryable={false}
                              />
                            ) : (
                              <span className="front-card-monogram">
                                {shortMonogram(game.title)}
                              </span>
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
                ) : (
                  <div className="front-room-links-grid">
                    <Link className="front-room-tile" to="/glint">
                      <strong>Play Browser Games</strong>
                      <span>Instant HTML5 and WebGL runs with cloud saves.</span>
                    </Link>
                    <Link className="front-room-tile" to="/glint/jams">
                      <strong>Game Jams</strong>
                      <span>Join weekend jams and play community entries.</span>
                    </Link>
                    <Link className="front-room-tile" to="/glint/studio">
                      <strong>Creator Studio &amp; SDK</strong>
                      <span>Publish WebGL builds with zero install friction.</span>
                    </Link>
                  </div>
                )}
              </div>
            )}

            {showAlloyBand && (
              <div className="front-room-panel" aria-labelledby="front-alloy-heading">
                <header className="front-col-head">
                  <div className="front-col-title-group">
                    <h2 id="front-alloy-heading" className="front-col-title-icon">
                      <Pulse size={16} aria-hidden="true" />
                      From Alloy Hubs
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

                {pulseState.status === "populated" ? (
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
                ) : (
                  <div className="front-room-links-grid is-two">
                    <Link className="front-room-tile" to="/alloy">
                      <strong>Alloy Team Hubs</strong>
                      <span>Rooms, Kanban boards, and visual build diffs at $0 per seat.</span>
                    </Link>
                    <Link className="front-room-tile" to="/alloy/pulse">
                      <strong>Alloy Pulse Devlogs</strong>
                      <span>Follow chronological build logs and shipped releases.</span>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {showUtilityBand && (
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
        )}
      </div>

      <FoundryFooter compact />
    </div>
  );
}
