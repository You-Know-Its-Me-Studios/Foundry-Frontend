import { useState, type ChangeEventHandler, type FormEventHandler, type ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ArrowRight, Play } from "@/components/icons";
import { PackageXRayBadge } from "../components/BrandMarks";
import type { MediaAttachment } from "../domain/models";
import type {
  DiscoverMode,
  DiscoverSectionKey,
  DiscoverSpotlight
} from "../services/discover";
import { SectionLoader } from "../components/loading/Loaders";
import { HomeHeroView } from "./HomeHeroView";
import { usePublicMetrics } from "./metrics";
import "../home.css";
import "./home-flow.css";

export { HomeHeroView };

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

type DiscoverFilter = "all" | "marketplace" | "glint" | "projects" | "testing" | "live" | "courses";

const DEFAULT_SECTION_ORDER: DiscoverSectionKey[] = [
  "live",
  "projects",
  "testing",
  "marketplace",
  "glint",
  "courses",
  "pulse",
  "creators"
];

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
  reason?: string;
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
  status: "scheduled" | "live" | "active" | "ended";
  hostName: string;
  engine: string;
  shippedCount: number;
  queuedPitchCount: number;
  metaLabel?: string;
  kind?: "stream" | "showdown" | "build-together" | "series" | "sprint" | "kit";
  to?: string;
  reason?: string;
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
  reason?: string;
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
  reason?: string;
};

export type HomeGlintGameItem = {
  id: string;
  slug: string;
  title: string;
  genreLabel: string;
  priceLabel: string;
  creatorName?: string;
  loadsFast?: boolean;
  playingNow?: number;
  openRooms?: number;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  lastPlayedAt?: string;
  reason?: string;
};

export type HomeGlintState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeGlintGameItem[] };

export type HomeCourseItem = {
  id: string;
  title: string;
  summary?: string;
  difficulty?: string;
  priceLabel: string;
  instructorName: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  reason?: string;
};

export type HomeCoursesState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeCourseItem[] };

export type HomePulsePostItem = {
  id: string;
  authorName: string;
  authorHandle: string;
  tagLabel?: string;
  excerpt: string;
  reason?: string;
};

export type HomePulseState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomePulsePostItem[] };

export type HomeCreatorItem = {
  id: string;
  name: string;
  handle: string;
  headline: string;
  avatarMediaId?: string;
  avatarMedia?: MediaAttachment;
  disciplines: string[];
  productCount: number;
  gameCount: number;
  projectCount: number;
  courseCount: number;
  following: boolean;
  reason?: string;
};

export type HomeCreatorsState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeCreatorItem[] };

export type HomePeopleState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; retry?: () => void }
  | { status: "populated"; content: ReactNode };

export type HomeDiscoverSignals = {
  topCategories: string[];
  topGenres: string[];
  followedCount: number;
  purchaseCount: number;
  playCount: number;
  savedCount: number;
  testClaimCount: number;
};

export type HomeGlintMeta = {
  openRoomCount: number;
  activeJam: { slug: string; title: string; theme: string; phase: "upcoming" | "live" | "voting" } | null;
};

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

function creatorWorkSummary(creator: HomeCreatorItem): string {
  const parts: string[] = [];
  if (creator.productCount > 0) {
    parts.push(`${creator.productCount} ${creator.productCount === 1 ? "listing" : "listings"}`);
  }
  if (creator.gameCount > 0) {
    parts.push(`${creator.gameCount} ${creator.gameCount === 1 ? "game" : "games"}`);
  }
  if (creator.projectCount > 0) {
    parts.push(`${creator.projectCount} ${creator.projectCount === 1 ? "project" : "projects"}`);
  }
  if (creator.courseCount > 0) {
    parts.push(`${creator.courseCount} ${creator.courseCount === 1 ? "course" : "courses"}`);
  }
  return parts.join(" · ") || creator.disciplines.join(" · ");
}

function liveKindBadge(stream: HomeLiveStreamItem): string {
  if (stream.kind === "showdown") return "Showdown";
  if (stream.kind === "build-together") return "Build Together";
  if (stream.kind === "series") return "Episodic";
  if (stream.kind === "sprint") return "Sprint";
  if (stream.kind === "kit") return "Kit";
  if (stream.status === "scheduled") return "Upcoming";
  return "Stream";
}

/** Tight, informational Discover hub with real per-user behavioral personalization
 * for returning members and a clean cross-platform sneak preview for new visitors. */
export function HomeView({
  start,
  hero,
  discoverMode = "preview",
  canPersonalize = false,
  onSelectMode,
  signals,
  sectionOrder,
  discoverSpotlight,
  continuePlaying = [],
  glintMeta,
  projectRows,
  projectsLoading = false,
  projectsError,
  onRetryProjects,
  peopleState = { status: "empty" },
  creatorsState,
  marketplaceState = { status: "loading" },
  liveState = { status: "empty" },
  testingState = { status: "empty" },
  glintState = { status: "empty" },
  coursesState = { status: "empty" },
  pulseState = { status: "empty" },
  roles
}: {
  start: string;
  hero?: ReactNode;
  spotlight?: ReactNode;
  discoverMode?: DiscoverMode;
  canPersonalize?: boolean;
  onSelectMode?: (mode: "auto" | "preview") => void;
  signals?: HomeDiscoverSignals;
  sectionOrder?: DiscoverSectionKey[];
  discoverSpotlight?: DiscoverSpotlight | null;
  continuePlaying?: HomeGlintGameItem[];
  glintMeta?: HomeGlintMeta;
  projectRows?: HomeProjectRowItem[];
  projectsLoading?: boolean;
  projectsError?: Error | null;
  onRetryProjects?: () => void;
  peopleState?: HomePeopleState;
  creatorsState?: HomeCreatorsState;
  marketplaceState?: HomeMarketplaceState;
  liveState?: HomeLiveState;
  testingState?: HomeTestingState;
  glintState?: HomeGlintState;
  coursesState?: HomeCoursesState;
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
  const courseItems = coursesState.status === "populated" ? coursesState.items : [];
  const creatorItems = creatorsState?.status === "populated" ? creatorsState.items : [];

  const hasProjectsContent = Boolean(
    projectsLoading || projectsError || (projectRows && projectRows.length > 0) || roles
  );
  const hasTestingContent = testingState.status === "populated";
  const hasGlintContent = glintItems.length > 0;
  const hasCoursesContent = courseItems.length > 0;
  const hasPulseContent = pulseState.status === "populated";
  const effectiveHero = hero || <HomeHeroView start={start} />;

  // Resolve compact top Spotlight (explicit personalized spotlight -> live -> Glint -> Marketplace).
  const resolvedSpotlight: DiscoverSpotlight | null =
    discoverSpotlight !== undefined
      ? discoverSpotlight
      : activeLiveSession
        ? {
            kind: "live",
            id: activeLiveSession.id,
            title: activeLiveSession.title,
            subtitle: `${activeLiveSession.projectTitle} · ${activeLiveSession.hostName}`,
            eyebrow:
              activeLiveSession.status === "live"
                ? "Live"
                : activeLiveSession.status === "scheduled"
                  ? "Upcoming"
                  : liveKindBadge(activeLiveSession),
            ctaLabel: activeLiveSession.status === "live" ? "Watch" : "Open",
            to: activeLiveSession.to || `/live/${encodeURIComponent(activeLiveSession.slug)}`,
            isLive: activeLiveSession.status === "live",
            reason: activeLiveSession.reason
          }
        : glintItems.length > 0
          ? {
              kind: "glint",
              id: glintItems[0].id,
              title: glintItems[0].title,
              subtitle: [glintItems[0].genreLabel, glintItems[0].priceLabel, glintItems[0].creatorName]
                .filter(Boolean)
                .join(" · "),
              eyebrow: "Glint Arcade",
              ctaLabel: "Play",
              to: `/glint/games/${encodeURIComponent(glintItems[0].slug)}`,
              coverMediaId: glintItems[0].coverMediaId,
              coverMedia: glintItems[0].coverMedia,
              reason: glintItems[0].reason
            }
          : marketItems.length > 0
            ? {
                kind: "marketplace",
                id: marketItems[0].id,
                title: marketItems[0].title,
                subtitle: [marketItems[0].categoryLabel, marketItems[0].priceLabel]
                  .filter(Boolean)
                  .join(" · "),
                eyebrow: marketItems[0].categoryLabel,
                ctaLabel: "View",
                to: `/marketplace/products/${encodeURIComponent(marketItems[0].id)}`,
                coverUrl: marketItems[0].coverUrl,
                coverMediaId: marketItems[0].coverMediaId,
                coverMedia: marketItems[0].coverMedia,
                reason: marketItems[0].reason
              }
            : null;

  const filterOptions: Array<{ key: DiscoverFilter; label: string; count?: number }> = [
    { key: "all", label: "Everything" },
    { key: "marketplace", label: "Marketplace", count: marketItems.length || undefined }
  ];
  if (hasGlintContent) filterOptions.push({ key: "glint", label: "Glint Arcade", count: glintItems.length });
  if (hasProjectsContent) {
    filterOptions.push({ key: "projects", label: "Projects", count: projectRows?.length || undefined });
  }
  if (hasTestingContent) {
    filterOptions.push({
      key: "testing",
      label: "Testing",
      count: testingState.status === "populated" ? testingState.items.length : undefined
    });
  }
  if (liveSessions.length > 0) {
    filterOptions.push({ key: "live", label: "Live & Play", count: liveSessions.length });
  }
  if (hasCoursesContent) {
    filterOptions.push({ key: "courses", label: "Courses", count: courseItems.length });
  }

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
  const hasGlintTicker = Boolean(glintMeta && (glintMeta.openRoomCount > 0 || glintMeta.activeJam));
  // Avoid duplicating a lone Glint game directly beneath a Glint spotlight unless Glint has extra live meta or is filtered.
  const showGlintBand =
    hasGlintContent &&
    (resolvedFilter === "glint" ||
      (resolvedFilter === "all" &&
        !(resolvedSpotlight?.kind === "glint" && glintItems.length === 1 && !hasGlintTicker)));
  const showCourses =
    hasCoursesContent && (resolvedFilter === "all" || resolvedFilter === "courses");
  const showPulse = hasPulseContent && resolvedFilter === "all";
  const showCreators =
    resolvedFilter === "all" &&
    (creatorsState ? creatorItems.length > 0 : peopleState.status !== "empty");

  const showContinuePlaying =
    continuePlaying.length > 0 && (resolvedFilter === "all" || resolvedFilter === "glint");

  // Compact factual signal chips for personalized returning users
  const signalChips: string[] = [];
  if (discoverMode === "personalized" && signals) {
    for (const cat of signals.topCategories.slice(0, 2)) signalChips.push(cat);
    for (const genre of signals.topGenres.slice(0, 2)) {
      if (!signalChips.includes(genre)) signalChips.push(genre);
    }
    if (signals.followedCount > 0) signalChips.push(`${signals.followedCount} following`);
    if (signals.playCount > 0 && signalChips.length < 4) {
      signalChips.push(`${signals.playCount} played`);
    }
  }

  // Merge provided personalized sectionOrder with defaults so every active section renders cleanly
  const orderedKeys: DiscoverSectionKey[] = sectionOrder?.length
    ? [
        ...sectionOrder,
        ...DEFAULT_SECTION_ORDER.filter(key => !sectionOrder.includes(key))
      ]
    : DEFAULT_SECTION_ORDER;

  const renderLiveSection = () => {
    if (!showLive) return null;
    return (
      <section key="live" className="front-band" aria-labelledby="front-live-play-heading">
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
                    <span className="front-mono-label">{liveKindBadge(stream)}</span>
                  )}
                  {stream.reason ? (
                    <span className="front-reason-tag">{stream.reason}</span>
                  ) : (
                    stream.engine && <span className="front-mono-label">{stream.engine}</span>
                  )}
                </div>
                <h3>{stream.title}</h3>
                <p className="front-live-card-sub">
                  {[stream.projectTitle, stream.hostName].filter(Boolean).join(" · ")}
                </p>
                <div className="front-live-card-foot">
                  <span>
                    {stream.metaLabel ||
                      (stream.kind === "showdown"
                        ? "Build Showdown"
                        : `${stream.shippedCount} shipped · ${stream.queuedPitchCount} pitched`)}
                  </span>
                  <ArrowRight size={12} aria-hidden="true" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    );
  };

  const renderProjectsAndTesting = () => {
    if (!showProjects && !showTesting) return null;
    return (
      <section
        key="projects-testing"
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
                                {row.reason && (
                                  <span className="front-reason-tag">{row.reason}</span>
                                )}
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
                                <span className="front-role-more">+{row.totalOpenRoles - 2}</span>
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
                              {test.reason && (
                                <span className="front-reason-tag">{test.reason}</span>
                              )}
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
    );
  };

  const renderMarketplaceSection = () => {
    if (!showMarketplace) return null;
    const limit = resolvedFilter === "marketplace" ? 6 : 4;
    return (
      <section
        key="marketplace"
        className="front-band front-market-band"
        aria-labelledby="front-market-heading"
      >
        <header className="front-band-head front-band-head-inline">
          <div className="front-band-title-wrap">
            <h2 id="front-market-heading">
              {discoverMode === "personalized" && signals?.topCategories.length
                ? "Marketplace For You"
                : "Marketplace"}
            </h2>
            {!showProjects && foundryCountNote && (
              <span className="front-live-metrics">{foundryCountNote}</span>
            )}
            <nav className="front-cat-links" aria-label="Marketplace categories">
              {marketQuickLinks.map(link => (
                <Link key={link.to} to={link.to} className="front-cat-link">
                  {link.label}
                </Link>
              ))}
            </nav>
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
            aria-label="Marketplace listings"
          >
            {marketplaceState.items.slice(0, limit).map(item => (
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
                      <div className="front-card-badges">
                        {item.reason && <span className="front-reason-tag">{item.reason}</span>}
                        {item.hasXRay !== false && (
                          <PackageXRayBadge size="small" iconSize={16} />
                        )}
                      </div>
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
    );
  };

  const renderGlintSection = () => {
    if (!showGlintBand) return null;
    const limit = resolvedFilter === "glint" ? 6 : 4;
    return (
      <section
        key="glint"
        className="front-band front-glint-band"
        data-surface="glint"
        aria-labelledby="front-glint-heading"
      >
        <header className="front-band-head">
          <div className="front-band-title-wrap">
            <span className="front-surface-mark" aria-hidden="true" />
            <h2 id="front-glint-heading">
              {discoverMode === "personalized" && signals?.topGenres.length
                ? "Glint Arcade For You"
                : "Glint Arcade"}
            </h2>
            <span className="front-mono-label">HTML5 / WebGL</span>
          </div>
          <div className="front-band-links">
            <Link className="front-quiet-link" to="/glint/rooms">
              Rooms
            </Link>
            <Link className="front-quiet-link" to="/glint/studio">
              Studio
            </Link>
            <Link className="front-quiet-link" to="/glint">
              All games <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </header>

        {hasGlintTicker && glintMeta && (
          <div className="front-glint-ticker">
            {glintMeta.openRoomCount > 0 && (
              <Link className="front-glint-ticker-item" to="/glint/rooms">
                <span className="front-mono-label">ROOMS</span>
                <span>
                  {glintMeta.openRoomCount}{" "}
                  {glintMeta.openRoomCount === 1 ? "public lobby open" : "public lobbies open"}
                </span>
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            )}
            {glintMeta.activeJam && (
              <Link
                className="front-glint-ticker-item"
                to={`/glint/jams/${encodeURIComponent(glintMeta.activeJam.slug)}`}
              >
                <span className="front-mono-label">
                  {glintMeta.activeJam.phase === "voting"
                    ? "VOTING"
                    : glintMeta.activeJam.phase === "live"
                      ? "JAM LIVE"
                      : "UPCOMING JAM"}
                </span>
                <span>
                  {glintMeta.activeJam.title}
                  {glintMeta.activeJam.theme ? ` · ${glintMeta.activeJam.theme}` : ""}
                </span>
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            )}
          </div>
        )}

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
                <span className="front-card-monogram">{shortMonogram(glintItems[0].title)}</span>
              )}
            </div>
            <div className="front-glint-feature-body">
              <div className="front-card-eyebrow">
                <span className="front-mono-label">{glintItems[0].genreLabel}</span>
                {glintItems[0].reason && (
                  <span className="front-reason-tag">{glintItems[0].reason}</span>
                )}
              </div>
              <strong className="front-glint-feature-title">{glintItems[0].title}</strong>
              <div className="front-glint-foot">
                <span className="front-glint-meta">
                  {[
                    glintItems[0].priceLabel,
                    glintItems[0].creatorName,
                    glintItems[0].loadsFast ? "Loads Fast" : null
                  ]
                    .filter(Boolean)
                    .join(" · ")}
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
            data-count={Math.min(glintItems.length, limit)}
            aria-label="Browser games on Glint Arcade"
          >
            {glintItems.slice(0, limit).map(game => (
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
                    {game.reason && <span className="front-reason-tag">{game.reason}</span>}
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
    );
  };

  const renderCoursesSection = () => {
    if (!showCourses) return null;
    return (
      <section key="courses" className="front-band front-courses-band" aria-labelledby="front-courses-heading">
        <header className="front-band-head">
          <div className="front-band-title-wrap">
            <h2 id="front-courses-heading">Courses</h2>
          </div>
          <Link className="front-quiet-link" to="/learning/courses">
            All courses <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </header>

        <ul className="front-course-grid" aria-label="Published courses">
          {courseItems.slice(0, 4).map(course => (
            <li key={course.id}>
              <Link
                className="front-course-card"
                to={`/learning/courses/${encodeURIComponent(course.id)}`}
              >
                <div className="front-card-eyebrow">
                  <span className="front-mono-label">{course.difficulty || "Course"}</span>
                  {course.reason && <span className="front-reason-tag">{course.reason}</span>}
                </div>
                <strong className="front-course-title">{course.title}</strong>
                {course.summary && <p className="front-course-summary">{course.summary}</p>}
                <div className="front-market-card-foot">
                  <span className="front-table-project-sub">
                    {course.instructorName} · {course.priceLabel}
                  </span>
                  <span className="front-market-view-btn">Open</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  const renderPulseSection = () => {
    if (!showPulse || pulseState.status !== "populated") return null;
    return (
      <section
        key="pulse"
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
                  {post.reason ? (
                    <span className="front-reason-tag">{post.reason}</span>
                  ) : (
                    post.tagLabel && (
                      <span className="front-mono-label front-pulse-tag">{post.tagLabel}</span>
                    )
                  )}
                </div>
                <p className="front-pulse-excerpt">{post.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  const renderCreatorsSection = () => {
    if (!showCreators) return null;
    if (creatorsState) {
      if (creatorItems.length === 0) return null;
      return (
        <section
          key="creators"
          className="front-band front-creators-band"
          aria-labelledby="home-people"
        >
          <header className="front-band-head">
            <h2 id="home-people">
              {discoverMode === "personalized" ? "Creators to Watch" : "Active Creators"}
            </h2>
            <Link className="front-quiet-link" to="/people">
              All creators <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </header>
          <ul className="front-creators-grid" aria-label="Active creators on Foundry">
            {creatorItems.slice(0, 4).map(creator => (
              <li key={creator.id}>
                <Link
                  className="front-creator-card"
                  to={`/people/${encodeURIComponent(creator.id)}`}
                >
                  <div className="front-creator-head">
                    <span className="front-creator-avatar" aria-hidden="true">
                      {creator.avatarMediaId || creator.avatarMedia ? (
                        <ResponsiveMedia
                          mediaId={creator.avatarMediaId || creator.avatarMedia?.id}
                          media={creator.avatarMedia}
                          alt={creator.name}
                          imageWidth={128}
                          sizes="36px"
                          retryable={false}
                          fallback={<span>{shortMonogram(creator.name)}</span>}
                        />
                      ) : (
                        <span>{shortMonogram(creator.name)}</span>
                      )}
                    </span>
                    <div className="front-creator-id">
                      <strong>{creator.name}</strong>
                      {creator.handle && (
                        <span className="front-mono-inline">@{creator.handle}</span>
                      )}
                    </div>
                    {creator.reason && <span className="front-reason-tag">{creator.reason}</span>}
                  </div>
                  {creator.headline && (
                    <p className="front-creator-headline">{creator.headline}</p>
                  )}
                  <div className="front-creator-foot">
                    <span className="front-table-mono">{creatorWorkSummary(creator)}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    return (
      <section key="creators" className="front-band front-people" aria-labelledby="home-people">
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
    );
  };

  let renderedDual = false;
  const orderedBands = orderedKeys.map(key => {
    if (key === "live") return renderLiveSection();
    if (key === "projects" || key === "testing") {
      if (renderedDual) return null;
      renderedDual = true;
      return renderProjectsAndTesting();
    }
    if (key === "marketplace") return renderMarketplaceSection();
    if (key === "glint") return renderGlintSection();
    if (key === "courses") return renderCoursesSection();
    if (key === "pulse") return renderPulseSection();
    if (key === "creators") return renderCreatorsSection();
    return null;
  });

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className={`front-lead${resolvedSpotlight ? "" : " is-single"}`}>
          <div className="front-lead-primary">
            {effectiveHero}

            <div className="front-controls-bar">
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
                      <span>{option.label}</span>
                      {option.count !== undefined && (
                        <span className="front-pill-count">{option.count}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {(canPersonalize || signalChips.length > 0) && (
                <div className="front-personalize-bar" aria-label="Feed mode">
                  {canPersonalize && onSelectMode && (
                    <div className="front-mode-switch" role="group" aria-label="Personalization mode">
                      <button
                        type="button"
                        className={`front-mode-btn${discoverMode === "personalized" ? " is-active" : ""}`}
                        aria-pressed={discoverMode === "personalized"}
                        onClick={() => onSelectMode("auto")}
                      >
                        For You
                      </button>
                      <button
                        type="button"
                        className={`front-mode-btn${discoverMode === "preview" ? " is-active" : ""}`}
                        aria-pressed={discoverMode === "preview"}
                        onClick={() => onSelectMode("preview")}
                      >
                        All Latest
                      </button>
                    </div>
                  )}
                  {signalChips.length > 0 && (
                    <div className="front-signal-chips">
                      {signalChips.map(chip => (
                        <span key={chip} className="front-signal-chip">
                          {chip}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {resolvedSpotlight && (
            <aside
              className="front-hero-stage"
              data-surface={resolvedSpotlight.kind === "glint" ? "glint" : undefined}
              aria-label={`Featured ${resolvedSpotlight.eyebrow}`}
            >
              <Link className="front-stage-card front-spotlight-compact" to={resolvedSpotlight.to}>
                {(resolvedSpotlight.coverMediaId ||
                  resolvedSpotlight.coverMedia ||
                  resolvedSpotlight.coverUrl) && (
                  <div className="front-spotlight-thumb">
                    <ResponsiveMedia
                      mediaId={resolvedSpotlight.coverMediaId || resolvedSpotlight.coverMedia?.id}
                      media={resolvedSpotlight.coverMedia}
                      src={resolvedSpotlight.coverUrl}
                      alt={resolvedSpotlight.title}
                      imageWidth={512}
                      sizes="220px"
                      retryable={false}
                      fallback={
                        <span className="front-card-monogram">
                          {shortMonogram(resolvedSpotlight.title)}
                        </span>
                      }
                    />
                  </div>
                )}
                <div className="front-spotlight-body">
                  <div className="front-stage-real-head">
                    {resolvedSpotlight.isLive ? (
                      <span className="front-live-badge">
                        <span className="front-live-dot" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : (
                      <span className="front-stage-chip">
                        {resolvedSpotlight.kind === "glint" && (
                          <span className="front-surface-mark" aria-hidden="true" />
                        )}
                        {resolvedSpotlight.eyebrow}
                      </span>
                    )}
                    {resolvedSpotlight.reason && (
                      <span className="front-reason-tag">{resolvedSpotlight.reason}</span>
                    )}
                  </div>
                  <strong className="front-stage-title">{resolvedSpotlight.title}</strong>
                  <span className="front-stage-sub">{resolvedSpotlight.subtitle}</span>
                  <div className="front-spotlight-foot">
                    {resolvedSpotlight.kind === "glint" ? (
                      <span className="front-glint-play">
                        <Play size={10} weight="fill" aria-hidden="true" />
                        {resolvedSpotlight.ctaLabel}
                      </span>
                    ) : (
                      <span className="front-stage-cta">
                        {resolvedSpotlight.ctaLabel}
                        <ArrowRight size={12} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </aside>
          )}
        </div>

        {showContinuePlaying && (
          <section className="front-continue-strip" data-surface="glint" aria-label="Continue playing">
            <div className="front-continue-head">
              <span className="front-mono-label">Continue Playing</span>
              <Link className="front-quiet-link" to="/glint/library">
                Library <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
            <ul className="front-continue-row">
              {continuePlaying.slice(0, 4).map(game => (
                <li key={game.id}>
                  <Link
                    className="front-continue-item"
                    to={`/glint/games/${encodeURIComponent(game.slug)}`}
                  >
                    <span className="front-continue-thumb">
                      {game.coverMediaId || game.coverMedia ? (
                        <ResponsiveMedia
                          mediaId={game.coverMediaId || game.coverMedia?.id}
                          media={game.coverMedia}
                          alt={game.title}
                          imageWidth={256}
                          sizes="64px"
                          retryable={false}
                          fallback={<span>{shortMonogram(game.title)}</span>}
                        />
                      ) : (
                        <span>{shortMonogram(game.title)}</span>
                      )}
                    </span>
                    <span className="front-continue-copy">
                      <strong>{game.title}</strong>
                      <span>{game.genreLabel}</span>
                    </span>
                    <span className="front-glint-play">
                      <Play size={10} weight="fill" aria-hidden="true" />
                      Play
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {orderedBands}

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
