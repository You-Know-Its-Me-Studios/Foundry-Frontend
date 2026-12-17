import { useState, type ChangeEventHandler, type FormEventHandler, type ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ArrowRight, Play } from "@/components/icons";
import { PackageXRayBadge } from "../components/BrandMarks";
import type { MediaAttachment } from "../domain/models";
import type {
  DiscoverMode,
  DiscoverResumeItem,
  DiscoverSectionKey,
  DiscoverSpotlight
} from "../services/discover";
import { SectionLoader } from "../components/loading/Loaders";
import { HomeHeroView } from "./HomeHeroView";
import { usePublicMetrics } from "./metrics";
import { BUILD_TOGETHER_ENABLED } from "../creator-platform/featureFlags";
import "../home.css";
import "./home-flow.css";

export { HomeHeroView };

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

type DiscoverFilter = "all" | "marketplace" | "glint" | "projects" | "testing" | "live" | "courses";

const DEFAULT_SECTION_ORDER: DiscoverSectionKey[] = [
  "marketplace",
  "glint",
  "projects",
  "testing",
  "courses",
  "live",
  "creators"
];

const marketQuickLinks = [
  { label: "All", to: "/marketplace" },
  { label: "Tools & Utilities", to: "/marketplace?categories=tools-utilities" },
  { label: "Game Assets", to: "/marketplace?categories=game-assets" },
  { label: "Templates & Starter Projects", to: "/marketplace?categories=templates-starters" },
  { label: "Coding Assistant Tools", to: "/marketplace?categories=coding-assistant-tools" },
  { label: "Plugins & Extensions", to: "/marketplace?categories=plugins-extensions" },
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
  status: "scheduled" | "live" | "active" | "ended";
  hostName: string;
  engine: string;
  shippedCount: number;
  queuedPitchCount: number;
  metaLabel?: string;
  kind?: "stream" | "showdown" | "build-together" | "series" | "sprint";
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
  loadsFast?: boolean;
  playingNow?: number;
  openRooms?: number;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  lastPlayedAt?: string;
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
};

export type HomeCoursesState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeCourseItem[] };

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
  if (state.status === "loading") return <SectionLoader label="Loading Creators…" />;
  if (state.status === "empty")
    return (
      <p>
        No public profiles to display yet. <Link to="/people">Explore Creators</Link>
      </p>
    );
  if (state.status === "error")
    return (
      <div role="alert">
        <p>Creators could not be loaded.</p>
        {state.retry && (
          <button className="button subtle" type="button" onClick={state.retry}>
            Retry Creators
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
  resumeItems,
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
  resumeItems?: DiscoverResumeItem[];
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

  const rawLiveSessions = liveState.status === "populated" ? liveState.items : [];
  const liveSessions = BUILD_TOGETHER_ENABLED
    ? rawLiveSessions
    : rawLiveSessions.filter(item => item.kind !== "build-together");
  const hasActiveBroadcast = liveSessions.some(item => item.status === "live");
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
  const effectiveHero = hero || <HomeHeroView start={start} />;

  // Merge provided personalized sectionOrder with defaults so every active section renders cleanly
  const orderedKeys: DiscoverSectionKey[] = sectionOrder?.length
    ? [
        ...sectionOrder,
        ...DEFAULT_SECTION_ORDER.filter(key => !sectionOrder.includes(key))
      ]
    : DEFAULT_SECTION_ORDER;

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
      label: "UX Testing",
      count: testingState.status === "populated" ? testingState.items.length : undefined
    });
  }
  if (liveSessions.length > 0) {
    filterOptions.push({ key: "live", label: "Live", count: liveSessions.length });
  }
  if (hasCoursesContent) {
    filterOptions.push({ key: "courses", label: "Courses", count: courseItems.length });
  }

  const resolvedFilter: DiscoverFilter = filterOptions.some(opt => opt.key === activeFilter)
    ? activeFilter
    : "all";

  // Compact "Pick up where you left off" strip (cross-platform: games, UX tests, drafts, courses)
  const resolvedResumeItems: DiscoverResumeItem[] = (
    resumeItems !== undefined
      ? resumeItems
      : continuePlaying.map(game => ({
          kind: "glint" as const,
          id: game.id,
          title: game.title,
          subtitle: game.genreLabel,
          ctaLabel: "Play",
          to: `/glint/games/${encodeURIComponent(game.slug)}`,
          coverMediaId: game.coverMediaId,
          coverMedia: game.coverMedia,
          updatedAt: game.lastPlayedAt
        }))
  ).slice(0, 4);

  const showResumeStrip = resolvedFilter === "all" && resolvedResumeItems.length > 0;
  const resumeKeys = new Set(
    showResumeStrip ? resolvedResumeItems.map(item => `${item.kind}:${item.id}`) : []
  );

  // Build fresh fallback spotlights from visual catalog surfaces (Marketplace, Glint, Courses)
  // that never repeat anything in "Pick up where you left off".
  const freshGlintForSpotlight = glintItems.find(g => !resumeKeys.has(`glint:${g.id}`));
  const freshMarketForSpotlight = marketItems.find(m => !resumeKeys.has(`marketplace:${m.id}`));
  const freshCourseForSpotlight = courseItems.find(c => !resumeKeys.has(`course:${c.id}`));

  const glintSpotlight: DiscoverSpotlight | null = freshGlintForSpotlight
    ? {
        kind: "glint",
        id: freshGlintForSpotlight.id,
        title: freshGlintForSpotlight.title,
        subtitle: [
          freshGlintForSpotlight.genreLabel,
          freshGlintForSpotlight.priceLabel,
          freshGlintForSpotlight.creatorName
        ]
          .filter(Boolean)
          .join(" · "),
        eyebrow: "Glint Arcade",
        ctaLabel: "Play",
        to: `/glint/games/${encodeURIComponent(freshGlintForSpotlight.slug)}`,
        coverMediaId: freshGlintForSpotlight.coverMediaId,
        coverMedia: freshGlintForSpotlight.coverMedia
      }
    : null;

  const marketSpotlight: DiscoverSpotlight | null = freshMarketForSpotlight
    ? {
        kind: "marketplace",
        id: freshMarketForSpotlight.id,
        title: freshMarketForSpotlight.title,
        subtitle: [freshMarketForSpotlight.categoryLabel, freshMarketForSpotlight.priceLabel]
          .filter(Boolean)
          .join(" · "),
        eyebrow: freshMarketForSpotlight.categoryLabel,
        ctaLabel: "View",
        to: `/marketplace/products/${encodeURIComponent(freshMarketForSpotlight.id)}`,
        coverUrl: freshMarketForSpotlight.coverUrl,
        coverMediaId: freshMarketForSpotlight.coverMediaId,
        coverMedia: freshMarketForSpotlight.coverMedia
      }
    : null;

  const courseSpotlight: DiscoverSpotlight | null = freshCourseForSpotlight
    ? {
        kind: "course",
        id: freshCourseForSpotlight.id,
        title: freshCourseForSpotlight.title,
        subtitle: [
          freshCourseForSpotlight.difficulty || "Course",
          freshCourseForSpotlight.priceLabel,
          freshCourseForSpotlight.instructorName
        ]
          .filter(Boolean)
          .join(" · "),
        eyebrow: "Courses",
        ctaLabel: "Open",
        to: `/learning/courses/${encodeURIComponent(freshCourseForSpotlight.id)}`,
        coverMediaId: freshCourseForSpotlight.coverMediaId,
        coverMedia: freshCourseForSpotlight.coverMedia
      }
    : null;

  let fallbackSpotlight: DiscoverSpotlight | null = null;
  for (const key of orderedKeys) {
    if (key === "marketplace" && marketSpotlight) {
      fallbackSpotlight = marketSpotlight;
      break;
    }
    if (key === "glint" && glintSpotlight) {
      fallbackSpotlight = glintSpotlight;
      break;
    }
    if (key === "courses" && courseSpotlight) {
      fallbackSpotlight = courseSpotlight;
      break;
    }
  }
  if (!fallbackSpotlight) {
    fallbackSpotlight = marketSpotlight || glintSpotlight || courseSpotlight;
  }

  // Never hijack Discover with a live broadcast or duplicate an item already in "Pick up where you left off".
  const resolvedSpotlight: DiscoverSpotlight | null =
    discoverSpotlight !== undefined
      ? discoverSpotlight === null
        ? null
        : discoverSpotlight.kind !== "live" &&
            !resumeKeys.has(`${discoverSpotlight.kind}:${discoverSpotlight.id}`)
          ? discoverSpotlight
          : fallbackSpotlight
      : fallbackSpotlight;

  const showSpotlight = Boolean(resolvedSpotlight && resolvedFilter === "all");

  // Strict page-wide deduplication on Everything (all viewports): items shown in "Pick up where you left off"
  // or Featured Spotlight never repeat in a band below.
  const isAllView = resolvedFilter === "all";
  const isSpotlightItem = (kind: DiscoverSpotlight["kind"], id: string) =>
    Boolean(showSpotlight && resolvedSpotlight?.kind === kind && resolvedSpotlight.id === id);

  const bandMarketItems = isAllView
    ? marketItems.filter(item => !isSpotlightItem("marketplace", item.id))
    : marketItems;
  const bandGlintItems = isAllView
    ? glintItems.filter(
        game => !resumeKeys.has(`glint:${game.id}`) && !isSpotlightItem("glint", game.id)
      )
    : glintItems;
  const bandProjectRows = isAllView
    ? (projectRows || []).filter(
        row => !resumeKeys.has(`project:${row.id}`) && !isSpotlightItem("project", row.id)
      )
    : projectRows || [];
  const bandTestingItems =
    testingState.status === "populated"
      ? isAllView
        ? testingState.items.filter(
            item => !resumeKeys.has(`testing:${item.id}`) && !isSpotlightItem("testing", item.id)
          )
        : testingState.items
      : [];
  const bandCourseItems = isAllView
    ? courseItems.filter(
        course => !resumeKeys.has(`course:${course.id}`) && !isSpotlightItem("course", course.id)
      )
    : courseItems;

  const showLive =
    liveSessions.length > 0 && (resolvedFilter === "all" || resolvedFilter === "live");
  const showProjects =
    (resolvedFilter === "projects" && hasProjectsContent) ||
    (isAllView &&
      Boolean(projectsLoading || projectsError || bandProjectRows.length > 0 || roles));
  const showTesting =
    (resolvedFilter === "testing" && hasTestingContent) ||
    (isAllView && bandTestingItems.length > 0);
  const showMarketplace =
    resolvedFilter === "marketplace" ||
    (isAllView && (marketplaceState.status !== "populated" || bandMarketItems.length > 0));
  const hasGlintTicker = Boolean(glintMeta && (glintMeta.openRoomCount > 0 || glintMeta.activeJam));
  const showGlintBand =
    (resolvedFilter === "glint" && hasGlintContent) ||
    (isAllView && (bandGlintItems.length > 0 || (hasGlintContent && hasGlintTicker)));
  const showCourses =
    (resolvedFilter === "courses" && hasCoursesContent) ||
    (isAllView && bandCourseItems.length > 0);
  const showCreators =
    isAllView &&
    (creatorsState ? creatorItems.length > 0 : peopleState.status !== "empty");

  const glintPreviewLimit = resolvedFilter === "glint" ? 6 : 4;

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

  const renderLiveSection = () => {
    if (!showLive) return null;
    return (
      <section
        key="live"
        className="front-band front-live-band"
        aria-labelledby="front-live-play-heading"
      >
        <header className="front-band-head">
          <div className="front-band-title-wrap">
            {hasActiveBroadcast && <span className="front-live-dot" aria-hidden="true" />}
            <h2 id="front-live-play-heading">Live</h2>
            <span className="front-dev-badge">In Development</span>
          </div>
          <div className="front-band-links">
            <Link className="front-quiet-link" to="/live">
              Code with Me
            </Link>
            <Link className="front-quiet-link" to="/showdowns">
              Showdowns{!BUILD_TOGETHER_ENABLED && <> <ArrowRight size={13} aria-hidden="true" /></>}
            </Link>
            {BUILD_TOGETHER_ENABLED && (
              <Link className="front-quiet-link" to="/build-together">
                Build Together <ArrowRight size={13} aria-hidden="true" />
              </Link>
            )}
            <Link className="front-quiet-link front-mobile-only-link" to="/creator">
              All live <ArrowRight size={13} aria-hidden="true" />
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
                  {stream.engine && <span className="front-mono-label">{stream.engine}</span>}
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
        aria-label="Projects and UX Testing"
      >
        {showProjects && (
          <div className="front-dual-col">
            <header className="front-band-head">
              <div className="front-band-title-wrap">
                <h2 id="foundry-discovery-title">Projects</h2>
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
              ) : projectsLoading && !bandProjectRows.length ? (
                <SectionLoader className="front-loading" label="Loading Open Roles…" />
              ) : bandProjectRows.length > 0 ? (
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
                      {bandProjectRows.map(row => (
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
                <h2 id="front-testing-title">UX Testing</h2>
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
                  {bandTestingItems.map(test => {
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
            {bandMarketItems.slice(0, limit).map(item => (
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
                        sizes="(max-width: 719px) 50vw, 25vw"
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
                      <span className="front-market-cat" title={item.categoryLabel}>
                        {item.categoryLabel}
                      </span>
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
          </div>
        )}
      </section>
    );
  };

  const renderGlintSection = () => {
    if (!showGlintBand) return null;
    const limit = glintPreviewLimit;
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
              {discoverMode === "personalized" &&
              signals?.topGenres.length &&
              bandGlintItems.length > 0
                ? "Glint Arcade For You"
                : "Glint Arcade"}
            </h2>
            <span className="front-mono-label">HTML5 / WebGL</span>
          </div>
          <div className="front-band-links">
            <Link className="front-quiet-link" to="/glint/rooms">
              Rooms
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

        {bandGlintItems.length === 1 ? (
          <Link
            className="front-glint-feature"
            to={`/glint/games/${encodeURIComponent(bandGlintItems[0].slug)}`}
          >
            <div className="front-glint-thumb">
              {bandGlintItems[0].coverMediaId || bandGlintItems[0].coverMedia ? (
                <ResponsiveMedia
                  mediaId={bandGlintItems[0].coverMediaId || bandGlintItems[0].coverMedia?.id}
                  media={bandGlintItems[0].coverMedia}
                  alt={bandGlintItems[0].title}
                  imageWidth={512}
                  sizes="(max-width: 720px) 100vw, 40vw"
                  retryable={false}
                  fallback={
                    <span className="front-card-monogram">
                      {shortMonogram(bandGlintItems[0].title)}
                    </span>
                  }
                />
              ) : (
                <span className="front-card-monogram">
                  {shortMonogram(bandGlintItems[0].title)}
                </span>
              )}
            </div>
            <div className="front-glint-feature-body">
              <div className="front-card-eyebrow">
                <span className="front-mono-label">{bandGlintItems[0].genreLabel}</span>
              </div>
              <strong className="front-glint-feature-title">{bandGlintItems[0].title}</strong>
              <div className="front-glint-foot">
                <span className="front-glint-meta">
                  {[bandGlintItems[0].priceLabel, bandGlintItems[0].creatorName]
                    .filter(Boolean)
                    .join(" · ")}
                  {bandGlintItems[0].loadsFast && (
                    <span className="front-glint-meta-extra">
                      {bandGlintItems[0].priceLabel || bandGlintItems[0].creatorName ? " · " : ""}
                      Loads Fast
                    </span>
                  )}
                </span>
                <span className="front-glint-play">
                  <Play size={10} weight="fill" aria-hidden="true" />
                  Play
                </span>
              </div>
            </div>
          </Link>
        ) : bandGlintItems.length > 1 ? (
          <ul
            className="front-glint-grid"
            data-count={Math.min(bandGlintItems.length, limit)}
            aria-label="Browser games on Glint Arcade"
          >
            {bandGlintItems.slice(0, limit).map(game => (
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
        ) : null}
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
          {bandCourseItems.slice(0, 4).map(course => (
            <li key={course.id}>
              <Link
                className="front-course-card"
                to={`/learning/courses/${encodeURIComponent(course.id)}`}
              >
                <div className="front-card-eyebrow">
                  <span className="front-mono-label">{course.difficulty || "Course"}</span>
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
          <h2 id="home-people">Creators on Foundry</h2>
          <Link className="front-quiet-link" to="/people">
            All creators <ArrowRight size={13} aria-hidden="true" />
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
    if (key === "creators") return renderCreatorsSection();
    return null;
  });

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className={`front-lead${showSpotlight ? "" : " is-single"}`}>
          <div className="front-lead-primary">
            {effectiveHero}

            <div className="front-controls-bar">
              <div className="front-show-me" role="group" aria-label="Filter Discover sections">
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
                  {signalChips.length > 0 && (
                    <div className="front-signal-chips">
                      {signalChips.map(chip => (
                        <span key={chip} className="front-signal-chip">
                          {chip}
                        </span>
                      ))}
                    </div>
                  )}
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
                </div>
              )}
            </div>
          </div>

          {showResumeStrip && (
            <section
              className="front-continue-strip"
              aria-label="Pick up where you left off"
            >
              <div className="front-continue-head">
                <span className="front-mono-label">Pick up where you left off</span>
              </div>
              <ul className="front-continue-row">
                {resolvedResumeItems.map(item => (
                  <li
                    key={`${item.kind}:${item.id}`}
                    data-surface={item.kind === "glint" ? "glint" : undefined}
                  >
                    <Link className="front-continue-item" to={item.to}>
                      {(item.coverMediaId || item.coverMedia) && (
                        <span className="front-continue-thumb">
                          <ResponsiveMedia
                            mediaId={item.coverMediaId || item.coverMedia?.id}
                            media={item.coverMedia}
                            alt={item.title}
                            imageWidth={256}
                            sizes="48px"
                            retryable={false}
                            fallback={<span>{shortMonogram(item.title)}</span>}
                          />
                        </span>
                      )}
                      <span className="front-continue-copy">
                        <strong>{item.title}</strong>
                        <span>{item.subtitle}</span>
                      </span>
                      {item.kind === "glint" ? (
                        <span className="front-glint-play">
                          <Play size={10} weight="fill" aria-hidden="true" />
                          {item.ctaLabel}
                        </span>
                      ) : (
                        <span className="front-continue-cta">
                          {item.ctaLabel}
                          <ArrowRight size={11} aria-hidden="true" />
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {showSpotlight && resolvedSpotlight && (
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
                      sizes="(max-width: 719px) 128px, 220px"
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
                      <span className="front-mono-label">
                        Featured · {resolvedSpotlight.eyebrow}
                      </span>
                    )}
                  </div>
                  <strong className="front-stage-title">{resolvedSpotlight.title}</strong>
                  <span className="front-stage-sub">{resolvedSpotlight.subtitle}</span>
                </div>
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
              </Link>
            </aside>
          )}
        </div>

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
