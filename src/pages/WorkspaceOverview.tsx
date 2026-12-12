import { createContext, useContext, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  File as FileIcon,
  Flask,
  Folder,
  GameController,
  Plus,
  ShoppingBag,
  Storefront,
  UsersThree
} from "@/components/icons";
import { expansionServices, useExpansion } from "../app/expansion";
import { AppContext, useWorkspaceSummary, type AppState } from "../app/state";
import { notificationServices } from "../services/data";
import { workspaceServices, type WorkspaceSummary } from "../services/workspace";
import {
  TESTER_TIER_LABELS,
  testingApi,
  type AlloyHubOption,
  type WorkspaceTestingResponse
} from "../services/testing";
import { fileApi, type FilePage, type FileRow } from "../files/api";
import { sizeLabel, studioApi, type GlintGame } from "../glint/api";
import { tool } from "../components/MembershipTools";
import { enumLabel } from "../domain/labels";
import type { Project } from "../domain/models";
import { alloyDestination } from "../alloy/navigation";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/unread";
import { AlloyMark } from "../alloy/AlloyBrand";
import { GlintMark } from "../glint/brand";
import { useNotificationRead } from "../components/useNotificationRead";
import { notificationAge } from "../components/NotificationMenu";
import { Badge, DateLabel, ErrorBox, PageHead } from "../components/ui";
import { SectionLoader } from "../components/loading/Loaders";
import "./foundry-workspace.css";

const NEEDS_ACTION_LIMIT = 5;
const FALLBACK_APP_CONTEXT = createContext<AppState | null>(null);

type BasicSummaryPayload = {
  totals: {
    profileViews: number;
    projectViews: number;
    productViews: number;
    courseViews: number;
    storefrontViews: number;
    totalViews: number;
    downloads: number;
    enrollments: number;
    followers: number;
    publishedProjects: number;
    publishedProducts: number;
    publishedCourses: number;
  };
};

type PricingSummaryPayload = {
  membership?: {
    tier: string;
    name?: string;
    premium: boolean;
    platformFeeBps: number;
  } | null;
};

type ActivityFlags = {
  projects: boolean;
  testing: boolean;
  store: boolean;
  library: boolean;
  learning: boolean;
  recruitment: boolean;
  publishing: boolean;
  hasAny: boolean;
};

function isBasicSummary(value: unknown): value is BasicSummaryPayload {
  return Boolean(
    value &&
      typeof value === "object" &&
      "totals" in value &&
      (value as BasicSummaryPayload).totals &&
      typeof (value as BasicSummaryPayload).totals.totalViews === "number"
  );
}

function isTestingSummary(value: unknown): value is WorkspaceTestingResponse {
  return Boolean(
    value &&
      typeof value === "object" &&
      Array.isArray((value as WorkspaceTestingResponse).hostedRequests) &&
      Array.isArray((value as WorkspaceTestingResponse).activeClaims)
  );
}

function isFilePage(value: unknown): value is FilePage {
  return Boolean(
    value &&
      typeof value === "object" &&
      Array.isArray((value as FilePage).items) &&
      typeof (value as FilePage).total === "number"
  );
}

function isGlintGamesPayload(value: unknown): value is { items: GlintGame[] } {
  return Boolean(
    value &&
      typeof value === "object" &&
      Array.isArray((value as { items?: unknown }).items) &&
      ((value as { items: unknown[] }).items.length === 0 ||
        typeof ((value as { items: Record<string, unknown>[] }).items[0]?.slug) === "string")
  );
}

function isAlloyHubList(value: unknown): value is AlloyHubOption[] {
  return (
    Array.isArray(value) &&
    (value.length === 0 || (typeof value[0]?.id === "string" && typeof value[0]?.name === "string"))
  );
}

function isPricingSummary(value: unknown): value is PricingSummaryPayload {
  return Boolean(value && typeof value === "object" && "pricing" in value);
}

function normalizeName(value?: string) {
  return (value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function detectWorkspaceActivity(workspace?: WorkspaceSummary): ActivityFlags {
  if (!workspace) {
    return {
      projects: false,
      testing: false,
      store: false,
      library: false,
      learning: false,
      recruitment: false,
      publishing: false,
      hasAny: false
    };
  }
  const areas = workspace.areas as readonly string[];
  const testingCount = (workspace.counts as { testing?: number }).testing ?? 0;
  const projects =
    workspace.counts.projects > 0 ||
    workspace.ownedProjectIds.length > 0 ||
    areas.includes("projects");
  const testing = testingCount > 0 || areas.includes("testing");
  const store =
    (workspace.counts.products ?? 0) > 0 ||
    workspace.stores.length > 0 ||
    areas.includes("storefront") ||
    areas.includes("content");
  const library = workspace.counts.orders > 0 || areas.includes("library");
  const learning =
    workspace.counts.sessions > 0 ||
    workspace.counts.submissions > 0 ||
    areas.includes("learning");
  const recruitment =
    areas.includes("recruitment") ||
    workspace.attention.some(item => item.href.startsWith("/workspace/recruitment"));
  const publishing = areas.includes("publishing");

  return {
    projects,
    testing,
    store,
    library,
    learning,
    recruitment,
    publishing,
    hasAny: projects || testing || store || library || learning || recruitment || publishing
  };
}

function pulseLabel(tier?: NonNullable<Project["pulse"]>["activityTier"]) {
  switch (tier) {
    case "active_today":
      return "Active today";
    case "active_this_week":
      return "Active this week";
    case "active_this_month":
      return "Active this month";
    case "quiet":
      return "Quiet";
    default:
      return null;
  }
}

function fileScanStatus(row: FileRow): { label: string; tone?: "active" | "warning" | "error" } {
  const state = (row.inspectionState || row.scanState || row.state || "").toLowerCase();
  if (!state || row.kind === "folder") return { label: row.kind === "folder" ? "Folder" : "Ready" };
  if (state === "passed" || state === "clean" || state === "ready" || state === "published") {
    return { label: "Clean", tone: "active" };
  }
  if (state === "pending" || state === "inspecting" || state === "uploading") {
    return { label: "Scanning", tone: "warning" };
  }
  if (state === "failed" || state === "threat_detected" || state === "quarantined" || state === "blocked") {
    return { label: "Action needed", tone: "error" };
  }
  return { label: state.replace(/[_-]+/g, " ") };
}

function fileSourceLabel(source: FileRow["source"]) {
  if (source === "market") return "Store";
  if (source === "course") return "Course";
  if (source === "folder") return "Folder";
  return "Media";
}

/** Balanced 4-goal starter launcher shown only on Day 1 while the member has no active work. */
function QuickStartStrip() {
  const doors: Array<{
    key: string;
    title: string;
    body: string;
    to: string;
  }> = [
    {
      key: "project",
      to: "/projects",
      title: "Build or Join a Project",
      body: "Browse open team roles with written terms, or start a new project from scratch or GitHub."
    },
    {
      key: "testing",
      to: "/testing",
      title: "Test Builds & Earn or Post a Test",
      body: "Playtest unreleased games and apps for 0%-fee payouts, or post your build for feedback."
    },
    {
      key: "store",
      to: "/workspace/store",
      title: "Sell Tools or Ship a Game",
      body: "Publish tools, assets, or courses with ZIP Security Scanner, or ship a browser game on Glint."
    },
    {
      key: "browse-profile",
      to: "/marketplace",
      title: "Browse Tools & Build Profile",
      body: "Download inspected dev tools and assets, or set up your Profile & Links hub."
    }
  ];
  return (
    <section className="workspace-quick-start" aria-labelledby="workspace-quick-start-title">
      <h2 id="workspace-quick-start-title" className="workspace-quick-start-label">
        Pick a starting point
      </h2>
      <div className="workspace-quick-start-grid">
        {doors.map(door => (
          <Link className="workspace-quick-start-door" to={door.to} key={door.key}>
            <span className="workspace-quick-start-title">
              {door.title}
              <ArrowRight size={15} aria-hidden="true" />
            </span>
            <span className="workspace-overview-meta">{door.body}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Unread notifications and pending actions, newest first. Suppressed cleanly when empty. */
function NeedsAction({ workspace }: { workspace?: WorkspaceSummary }) {
  const read = useNotificationRead();
  const state = useExpansion("notifications:overview:unread", () =>
    notificationServices.list({ page: 1, pageSize: NEEDS_ACTION_LIMIT, unread: true })
  );
  const items = state.data?.items || [];
  const recruitmentAttention = (workspace?.attention || []).filter(item =>
    item.href.startsWith("/workspace/recruitment")
  );
  const hasContent = items.length > 0 || recruitmentAttention.length > 0;
  if (!hasContent && !state.error && !read.error) {
    return null;
  }
  const now = Date.now();
  return (
    <section className="workspace-overview-section ws-bento-card ws-needs-action" aria-labelledby="overview-needs-action">
      <header className="workspace-overview-section-head">
        <div className="ws-card-title-group">
          <span className="ws-signal-dot" aria-hidden="true" />
          <h2 id="overview-needs-action">Needs Action</h2>
        </div>
        {!!state.data && state.data.unread > items.length && (
          <Link className="text-link small" to="/workspace/notifications?filter=unread">
            All {state.data.unread} Unread
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </header>
      <ErrorBox error={state.error} retry={() => void state.refresh()} />
      <ErrorBox error={read.error} retry={() => void read.retry()} />
      {recruitmentAttention.length > 0 && (
        <div className="workspace-overview-rows">
          {recruitmentAttention.map(item => (
            <article className="workspace-overview-row" key={item.href}>
              <span className="workspace-overview-dot" role="img" aria-label="Action needed" />
              <div className="workspace-overview-row-copy">
                <strong>
                  {item.label}: {item.count}
                </strong>
                <p className="workspace-overview-meta">Recruiting item waiting for your response.</p>
              </div>
              <Link className="button subtle small" to={item.href}>
                Review
              </Link>
            </article>
          ))}
        </div>
      )}
      {items.length > 0 && (
        <div className="workspace-overview-rows">
          {items.map(notice => {
            const external = alloyDestination(notice.href);
            const markRead = () => {
              if (!notice.read) void read.markRead(notice.id);
            };
            return (
              <article className="workspace-overview-row" key={notice.id}>
                {!notice.read && (
                  <span className="workspace-overview-dot" role="img" aria-label="Unread" />
                )}
                <div className="workspace-overview-row-copy">
                  <strong>{notice.title}</strong>
                  <p className="workspace-overview-meta">
                    {notice.body && <>{notice.body} · </>}
                    <time
                      dateTime={notice.createdAt}
                      title={new Date(notice.createdAt).toLocaleString()}
                    >
                      {notificationAge(notice.createdAt, now)}
                    </time>
                  </p>
                </div>
                {external && !external.startsWith("/") ? (
                  <a
                    className="button subtle small"
                    href={external}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Review ${notice.title} (opens in a new tab)`}
                    onClick={markRead}
                    onAuxClick={event => {
                      if (event.button === 1) markRead();
                    }}
                  >
                    Review
                  </a>
                ) : (
                  <Link
                    className="button subtle small"
                    to={external || notice.href}
                    aria-label={`Review ${notice.title}`}
                    onClick={markRead}
                  >
                    Review
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function KpiCard({
  label,
  figure,
  badge,
  meta,
  to,
  action
}: {
  label: string;
  figure: ReactNode;
  badge?: ReactNode;
  meta: ReactNode;
  to: string;
  action: string;
}) {
  return (
    <Link className="ws-kpi-card" to={to} prefetch="intent" aria-label={`${label}: ${action}`}>
      <div className="ws-kpi-head">
        <span className="eyebrow">{label}</span>
        <span className="ws-kpi-head-right">
          {badge}
          <ArrowRight size={13} className="ws-kpi-arrow" aria-hidden="true" />
        </span>
      </div>
      <p className="ws-kpi-figure">{figure}</p>
      <p className="workspace-overview-meta ws-kpi-meta">{meta}</p>
    </Link>
  );
}

function AlloyHubSnapshotCard({ hubs }: { hubs: AlloyHubOption[] }) {
  const unread = useAlloyUnread();
  const unreadError = useAlloyUnreadError();
  const unreadLabel =
    unread > 0 && !unreadError ? `${unread} unread ${unread === 1 ? "message" : "messages"}` : "";

  return (
    <section className="ws-bento-card ws-alloy-card" aria-labelledby="ws-alloy-heading">
      <header className="ws-bento-card-head">
        <div className="ws-card-title-group">
          <AlloyMark />
          <h2 id="ws-alloy-heading">Alloy Hubs</h2>
          {unreadLabel ? (
            <span className="ws-live-pill">{unreadLabel}</span>
          ) : hubs.length > 0 ? (
            <span className="ws-count-pill">{hubs.length}</span>
          ) : null}
        </div>
        <Link className="text-link small" to="/alloy" prefetch="intent">
          Open Alloy
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </header>

      {hubs.length > 0 ? (
        <ul className="ws-hub-list" aria-label="Your Alloy hubs">
          {hubs.slice(0, 4).map(hub => (
            <li key={hub.id}>
              <Link
                className="ws-hub-row"
                to={`/alloy/communities/${encodeURIComponent(hub.id)}`}
                prefetch="intent"
              >
                <span className="ws-hub-name">{hub.name}</span>
                <span className="ws-hub-jump">
                  Open hub
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="ws-compact-empty ws-compact-empty--stacked">
          <p className="workspace-overview-meta">
            Team rooms, Kanban boards, Workbench diffs, and Pulse devlogs in one hub.
          </p>
          <div className="actions">
            <Link className="button subtle small" to="/alloy" prefetch="intent">
              Open Alloy
            </Link>
            <Link className="text-link small" to="/alloy/communities" prefetch="intent">
              Explore Hubs
            </Link>
          </div>
        </div>
      )}

      <div className="ws-card-actions ws-card-actions--tight">
        <Link className="text-link small" to="/alloy/pulse" prefetch="intent">
          Pulse Devlogs
        </Link>
        <Link className="text-link small" to="/workspace/agents" prefetch="intent">
          MCP Agents
        </Link>
        <Link className="text-link small" to="/workspace/profile" prefetch="intent">
          Profile &amp; Links
        </Link>
      </div>
    </section>
  );
}

function GlintStudioCard({ games }: { games: GlintGame[] }) {
  const liveCount = games.filter(game => game.state === "published").length;
  return (
    <section className="ws-bento-card ws-glint-card" aria-labelledby="ws-glint-heading">
      <header className="ws-bento-card-head">
        <div className="ws-card-title-group">
          <GlintMark />
          <h2 id="ws-glint-heading">Glint Studio</h2>
          {liveCount > 0 ? (
            <span className="ws-live-badge">{liveCount} Live</span>
          ) : games.length > 0 ? (
            <span className="ws-count-pill">
              {games.length} {games.length === 1 ? "game" : "games"}
            </span>
          ) : null}
        </div>
        <Link className="text-link small" to="/glint/studio" prefetch="intent">
          Open Studio
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </header>

      {games.length > 0 ? (
        <ul className="ws-hub-list" aria-label="Your Glint builds">
          {games.slice(0, 4).map(game => (
            <li key={game.id}>
              <Link className="ws-hub-row" to="/glint/studio" prefetch="intent">
                <span className="ws-hub-name">{game.title}</span>
                <Badge tone={game.state === "published" ? "active" : undefined}>
                  {game.state === "published"
                    ? "Published"
                    : game.build
                      ? "Build ready"
                      : "Draft"}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="ws-compact-empty ws-compact-empty--stacked">
          <p className="workspace-overview-meta">
            Ship HTML5 browser builds, join Game Jams, and distribute with the Glint SDK.
          </p>
          <div className="actions">
            <Link className="button subtle small" to="/glint/studio" prefetch="intent">
              Open Glint Studio
            </Link>
            <Link className="text-link small" to="/glint" prefetch="intent">
              Browse Arcade
            </Link>
          </div>
        </div>
      )}

      <div className="ws-card-actions ws-card-actions--tight">
        <Link className="text-link small" to="/glint" prefetch="intent">
          Arcade
        </Link>
        <Link className="text-link small" to="/glint/jams" prefetch="intent">
          Game Jams
        </Link>
        <Link className="text-link small" to="/glint/rooms" prefetch="intent">
          Rooms
        </Link>
      </div>
    </section>
  );
}

function StudioApps({
  compact = false,
  hubCount,
  glintCount
}: {
  compact?: boolean;
  hubCount?: number;
  glintCount?: number;
}) {
  const unread = useAlloyUnread(),
    unreadError = useAlloyUnreadError();
  const unreadLabel =
    unread > 0 && !unreadError ? `${unread} unread ${unread === 1 ? "message" : "messages"}` : "";
  return (
    <section
      className={`workspace-overview-section workspace-overview-continue ws-bento-card${compact ? " is-compact" : ""}`}
      aria-labelledby="overview-continue"
    >
      <header className="workspace-overview-section-head">
        <h2 id="overview-continue">Alloy &amp; Glint</h2>
        <div className="actions">
          <Link className="text-link small" to="/workspace/profile">
            Profile &amp; Links
          </Link>
          <Link className="text-link small" to="/workspace/agents">
            Coding Agents (MCP)
          </Link>
        </div>
      </header>
      <div className="workspace-overview-apps">
        <Link
          className="workspace-overview-app is-alloy"
          to="/alloy"
          prefetch="intent"
          aria-label={unreadLabel ? `Alloy, ${unreadLabel}` : "Alloy"}
        >
          <AlloyMark />
          <span className="workspace-overview-app-copy">
            <span className="workspace-overview-app-name">Alloy</span>
            <span className="workspace-overview-app-sub">
              {hubCount !== undefined && hubCount > 0
                ? `${hubCount} ${hubCount === 1 ? "hub" : "hubs"} · Chat, Kanban & Workbench`
                : "Team hubs, Kanban boards & file reviews"}
            </span>
          </span>
          {unreadLabel && (
            <span className="ws-live-pill" aria-hidden="true">
              {unreadLabel}
            </span>
          )}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
        <Link className="workspace-overview-app is-glint" to="/glint/studio" prefetch="intent">
          <GlintMark />
          <span className="workspace-overview-app-copy">
            <span className="workspace-overview-app-name">Glint Studio</span>
            <span className="workspace-overview-app-sub">
              {glintCount !== undefined && glintCount > 0
                ? `${glintCount} ${glintCount === 1 ? "game" : "games"} · Browser builds & Jams`
                : "Browser arcade builds, Jams & SDK"}
            </span>
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function ActiveWork({
  workspace,
  activity
}: {
  workspace: WorkspaceSummary;
  activity: ActivityFlags;
}) {
  const app = useContext(AppContext ?? FALLBACK_APP_CONTEXT);
  const profileId = app?.data.session.profileId || workspace.profileId;

  const basicSummaryState = useExpansion("workspace-overview:basic-summary", () =>
    tool<BasicSummaryPayload>("/basic-summary")
  );
  const testingState = useExpansion("workspace-overview:testing", () => testingApi.me());
  const filesState = useExpansion("workspace-overview:files", () =>
    fileApi.list({ page: 1, pageSize: 5 })
  );
  const glintState = useExpansion("workspace-overview:glint-games", () =>
    studioApi.games().catch(() => ({ items: [] as GlintGame[] }))
  );
  const alloyHubsState = useExpansion("workspace-overview:alloy-hubs", () =>
    testingApi.listMyAlloyHubs()
  );
  const pricingState = useExpansion("workspace-overview:pricing", () =>
    expansionServices?.commerce?.pricing ? expansionServices.commerce.pricing() : Promise.resolve(null)
  );

  const basicSummary = isBasicSummary(basicSummaryState.data) ? basicSummaryState.data : undefined;
  const testing = isTestingSummary(testingState.data) ? testingState.data : undefined;
  const files = isFilePage(filesState.data) ? filesState.data : undefined;
  const glintGames = isGlintGamesPayload(glintState.data) ? glintState.data.items : [];
  const alloyHubs = isAlloyHubList(alloyHubsState.data) ? alloyHubsState.data : [];
  const pricing = isPricingSummary(pricingState.data) ? pricingState.data : undefined;

  const joinedProjectIds = new Set(
    (app?.data.memberships || [])
      .filter(member => member.profileId === profileId)
      .map(member => member.projectId)
  );
  const myProjects = (app?.data.projects || [])
    .filter(project => project.ownerId === profileId || joinedProjectIds.has(project.id))
    .slice()
    .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));

  const projectCount = Math.max(workspace.counts.projects, myProjects.length);
  const ownedCount = workspace.ownedProjectIds.length;
  const store =
    workspace.stores.find(entry => entry.owner) || workspace.stores.find(entry => !entry.invitation);

  const hostedTests = testing?.hostedRequests || [];
  const activeClaims = testing?.activeClaims || [];
  const pendingTestReviews = hostedTests.reduce(
    (sum, req) => sum + (req.pendingSubmissionsCount || 0),
    0
  );
  const summaryTestCount = (workspace.counts as { testing?: number }).testing ?? 0;
  const totalTestsFigure = testing
    ? hostedTests.length + activeClaims.length
    : summaryTestCount;

  const platformFeeBps = pricing?.membership?.platformFeeBps;
  const platformFeePct =
    typeof platformFeeBps === "number" ? Math.round((platformFeeBps / 100) * 10) / 10 : undefined;
  const creatorKeepPct =
    platformFeePct !== undefined ? Math.round((100 - platformFeePct) * 10) / 10 : undefined;

  const publishedProductsCount =
    basicSummary?.totals.publishedProducts ?? workspace.counts.products ?? 0;

  const totalViews = basicSummary?.totals.totalViews;
  const liveGamesCount = glintGames.filter(game => game.state === "published").length;

  const alloyHubByName = new Map(alloyHubs.map(hub => [normalizeName(hub.name), hub]));
  const glintGameByName = new Map(glintGames.map(game => [normalizeName(game.title), game]));

  const startNewDoors: Array<{ key: string; title: string; body: string; to: string }> = [];
  if (!activity.projects) {
    startNewDoors.push({
      key: "project",
      title: "Start a Project",
      body: "Create a project page, import from GitHub, or open collaborator roles.",
      to: "/projects/new"
    });
  }
  if (!activity.testing) {
    startNewDoors.push({
      key: "testing",
      title: "Playtest or Post a Build",
      body: "Earn 0%-fee direct payouts or collect structured feedback on your build.",
      to: "/testing"
    });
  }
  if (!activity.store) {
    startNewDoors.push({
      key: "store",
      title: "Open My Store",
      body: "Sell tools, assets, or courses checked by ZIP Security Scanner.",
      to: "/workspace/store"
    });
  }
  if (!activity.publishing) {
    startNewDoors.push({
      key: "profile",
      title: "Set Up Profile & Links",
      body: "Publish your portfolio, 3D business card, resume, and Link-in-Bio.",
      to: "/workspace/profile"
    });
  }
  if (!activity.library && startNewDoors.length < 4) {
    startNewDoors.push({
      key: "library",
      title: "Browse Marketplace",
      body: "Download inspected dev tools, asset packs, and templates.",
      to: "/marketplace"
    });
  }

  const secondaryAreas: Array<{
    key: string;
    label: string;
    detail: string;
    to: string;
    action: string;
  }> = [];
  if (activity.recruitment) {
    const recruitingAttentionCount = workspace.attention
      .filter(item => item.href.startsWith("/workspace/recruitment"))
      .reduce((sum, item) => sum + item.count, 0);
    secondaryAreas.push({
      key: "recruitment",
      label: "Recruiting",
      detail:
        recruitingAttentionCount > 0
          ? `${recruitingAttentionCount} item${recruitingAttentionCount === 1 ? "" : "s"} waiting for review.`
          : "Applications, invitations, and role offers.",
      to: "/workspace/recruitment",
      action: "Open Recruiting"
    });
  }
  if (activity.learning) {
    secondaryAreas.push({
      key: "learning",
      label: "Courses & Learning",
      detail: `${workspace.counts.sessions} sessions · ${workspace.counts.submissions} submissions`,
      to: "/workspace/learning",
      action: "Open Learning"
    });
  }
  if (activity.publishing) {
    secondaryAreas.push({
      key: "publishing",
      label: "Profile & Links",
      detail: "Profile, resume, portfolio, 3D card, and Link-in-Bio.",
      to: "/workspace/profile",
      action: "Manage Profile & Links"
    });
  }

  return (
    <div className="ws-bento">
      <section className="workspace-overview-section" aria-labelledby="overview-active-work">
        <header className="workspace-overview-section-head">
          <h2 id="overview-active-work">Active Work</h2>
          <Link className="text-link small" to="/workspace/analytics">
            Trends &amp; Analytics
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </header>

        <div className="ws-kpi-strip" role="region" aria-label="Workspace key metrics">
          <KpiCard
            label="Projects"
            figure={projectCount.toLocaleString()}
            meta={
              projectCount > 0
                ? `${ownedCount} owned${projectCount > ownedCount ? ` · ${projectCount - ownedCount} joined` : ""}`
                : "Start or join a studio project"
            }
            to="/workspace/projects"
            action="Open Projects"
          />
          <KpiCard
            label="Tests"
            figure={totalTestsFigure.toLocaleString()}
            badge={<Badge tone="active">0% fee</Badge>}
            meta={
              testing
                ? `${hostedTests.length} hosted · ${activeClaims.length} active${pendingTestReviews > 0 ? ` · ${pendingTestReviews} to review` : ""}`
                : "0%-fee direct payouts & feedback"
            }
            to="/workspace/testing"
            action="Open My Tests"
          />
          <KpiCard
            label="Store"
            figure={publishedProductsCount.toLocaleString()}
            badge={
              creatorKeepPct !== undefined && platformFeePct !== undefined ? (
                <Badge>{creatorKeepPct}/{platformFeePct} split</Badge>
              ) : store ? (
                <Badge tone={store.published ? "active" : undefined}>
                  {store.published ? "Public" : "Draft"}
                </Badge>
              ) : undefined
            }
            meta={
              store
                ? `${store.name} · ${store.published ? "Public" : "Draft"}`
                : "Marketplace products, courses & payouts"
            }
            to="/workspace/store"
            action="Open My Store"
          />
          <KpiCard
            label={totalViews !== undefined ? "Views & Plays" : glintGames.length > 0 ? "Glint Builds" : "Library & Orders"}
            figure={
              totalViews !== undefined
                ? totalViews.toLocaleString()
                : glintGames.length > 0
                  ? glintGames.length.toLocaleString()
                  : workspace.counts.orders.toLocaleString()
            }
            badge={
              liveGamesCount > 0 ? (
                <span className="ws-live-badge">{liveGamesCount} Live</span>
              ) : undefined
            }
            meta={
              totalViews !== undefined
                ? `${basicSummary!.totals.downloads.toLocaleString()} downloads · ${glintGames.length} Glint ${glintGames.length === 1 ? "build" : "builds"}`
                : glintGames.length > 0
                  ? `${liveGamesCount} published on Glint Arcade`
                  : "Purchased products, downloads & files"
            }
            to={totalViews !== undefined ? "/workspace/analytics" : "/workspace/library"}
            action={totalViews !== undefined ? "Open Analytics" : "Open Library"}
          />
        </div>
      </section>

      <div className="ws-middle-band">
        <section className="ws-bento-card" aria-labelledby="ws-projects-heading">
          <header className="ws-bento-card-head">
            <div className="ws-card-title-group">
              <Folder size={16} aria-hidden="true" />
              <h2 id="ws-projects-heading">Projects</h2>
              <span className="ws-count-pill">{projectCount}</span>
            </div>
            <div className="actions">
              <Link className="button subtle small" to="/projects/new">
                <Plus size={14} aria-hidden="true" />
                New Project
              </Link>
              <Link className="text-link small" to="/workspace/projects">
                All Projects
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </header>

          {myProjects.length > 0 ? (
            <div className="ws-table-wrap">
              <table className="ws-studio-table" aria-label="Workspace projects">
                <thead>
                  <tr>
                    <th scope="col">Project</th>
                    <th scope="col">Stage</th>
                    <th scope="col">Alloy Hub</th>
                    <th scope="col">Glint Build</th>
                    <th scope="col" className="is-num">Tests</th>
                    <th scope="col" className="is-num">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {myProjects.slice(0, 6).map(project => {
                    const projectKey = normalizeName(project.name);
                    const matchedHub = alloyHubByName.get(projectKey);
                    const matchedGame = glintGameByName.get(projectKey);
                    const linkedTests = hostedTests.filter(
                      req =>
                        (matchedHub && req.alloyHubId === matchedHub.id) ||
                        (matchedGame && req.gameId === matchedGame.id) ||
                        (projectKey.length > 0 && normalizeName(req.title).includes(projectKey))
                    ).length;
                    const pulse = pulseLabel(project.pulse?.activityTier);
                    const href =
                      project.status === "draft"
                        ? `/projects/${project.id}/edit`
                        : `/manage/${project.id}`;
                    return (
                      <tr key={project.id}>
                        <td data-label="Project">
                          <div className="ws-table-primary">
                            <Link className="ws-row-link" to={href}>
                              {project.name || "Untitled Project"}
                            </Link>
                            <span className="ws-row-sub">
                              {project.ownerId === profileId ? "Owner" : "Member"}
                              {project.openRoleCount ? (
                                <>
                                  {" · "}
                                  <span className="ws-open-role-chip">
                                    {project.openRoleCount} open{" "}
                                    {project.openRoleCount === 1 ? "role" : "roles"}
                                  </span>
                                </>
                              ) : null}
                            </span>
                          </div>
                        </td>
                        <td data-label="Stage">
                          <Badge
                            tone={
                              project.status === "draft"
                                ? "warning"
                                : project.status === "published"
                                  ? "active"
                                  : undefined
                            }
                          >
                            {project.status === "draft"
                              ? "Draft"
                              : project.status === "archived"
                                ? "Archived"
                                : enumLabel(project.stage)}
                          </Badge>
                        </td>
                        <td data-label="Alloy Hub">
                          {matchedHub ? (
                            <Link
                              className="ws-inline-status-link"
                              to={`/alloy/communities/${encodeURIComponent(matchedHub.id)}`}
                              prefetch="intent"
                            >
                              <span>{pulse || "Open Hub"}</span>
                              <ArrowUpRight size={13} aria-hidden="true" />
                            </Link>
                          ) : pulse ? (
                            <span className="ws-muted-cell">{pulse}</span>
                          ) : (
                            <Link className="ws-quiet-cell-link" to={href}>
                              Configure
                            </Link>
                          )}
                        </td>
                        <td data-label="Glint Build">
                          {matchedGame ? (
                            <Link className="ws-inline-status-link" to="/glint/studio" prefetch="intent">
                              <Badge tone={matchedGame.state === "published" ? "active" : undefined}>
                                {matchedGame.state === "published"
                                  ? "Published"
                                  : matchedGame.build
                                    ? "Build ready"
                                    : "Draft"}
                              </Badge>
                            </Link>
                          ) : (
                            <span className="ws-muted-cell">-</span>
                          )}
                        </td>
                        <td data-label="Tests" className="is-num">
                          <Link className="ws-num-link" to="/workspace/testing">
                            {linkedTests}
                          </Link>
                        </td>
                        <td data-label="Updated" className="is-num">
                          <DateLabel value={project.updatedAt} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ws-compact-empty">
              <p className="workspace-overview-meta">
                {projectCount > 0
                  ? `${projectCount} ${projectCount === 1 ? "project" : "projects"} you own or joined.`
                  : "Start a project from scratch or GitHub and open written-terms collaborator roles."}
              </p>
              <Link
                className="button subtle small"
                to={projectCount > 0 ? "/workspace/projects" : "/projects/new"}
              >
                {projectCount > 0 ? "Open Projects" : "Create Project"}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        <AlloyHubSnapshotCard hubs={alloyHubs} />
      </div>

      <div className="ws-bento-pair">
        <section className="ws-bento-card" aria-labelledby="ws-store-heading">
          <header className="ws-bento-card-head">
            <div className="ws-card-title-group">
              <Storefront size={16} aria-hidden="true" />
              <h2 id="ws-store-heading">Store &amp; Payout Split</h2>
            </div>
            <Link className="text-link small" to="/workspace/store">
              Open My Store
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </header>

          <div className="ws-card-metrics">
            <div className="ws-mini-metric">
              <span className="eyebrow">Storefront</span>
              <strong>{store ? store.name : "Not opened"}</strong>
              <span className="workspace-overview-meta">
                {store ? (store.published ? "Public catalog" : "Draft store") : "Zero upfront fees"}
              </span>
            </div>
            <div className="ws-mini-metric">
              <span className="eyebrow">Listings</span>
              <strong className="ws-tabular">{publishedProductsCount.toLocaleString()}</strong>
              <span className="workspace-overview-meta">
                {basicSummary
                  ? `${basicSummary.totals.storefrontViews.toLocaleString()} store views`
                  : "Products, assets & courses"}
              </span>
            </div>
          </div>

          {creatorKeepPct !== undefined && platformFeePct !== undefined ? (
            <div className="ws-payout-split" aria-label="Creator payout split">
              <div className="ws-payout-split-head">
                <span>
                  Creator keeps <strong>{creatorKeepPct}%</strong>
                </span>
                <span className="workspace-overview-meta">
                  Foundry fee {platformFeePct}% · {pricing?.membership?.name || "Current plan"}
                </span>
              </div>
              <div className="ws-payout-bar" role="presentation">
                <div className="ws-payout-bar-fill" style={{ width: `${creatorKeepPct}%` }} />
              </div>
            </div>
          ) : (
            <p className="workspace-overview-meta">
              Direct Stripe payouts with zero per-sale surcharge. Check your active plan fee tier in
              Billing.
            </p>
          )}

          <div className="ws-card-actions">
            <Link className="button subtle small" to="/workspace/store">
              Manage Listings
            </Link>
            <Link className="text-link small" to="/workspace/billing?tab=creator">
              Creator Payouts
            </Link>
          </div>
        </section>

        <section className="ws-bento-card" aria-labelledby="ws-tests-heading">
          <header className="ws-bento-card-head">
            <div className="ws-card-title-group">
              <Flask size={16} aria-hidden="true" />
              <h2 id="ws-tests-heading">Tests</h2>
              <Badge tone="active">0% Foundry Fee</Badge>
            </div>
            <Link className="text-link small" to="/workspace/testing">
              Open My Tests
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </header>

          <div className="ws-card-metrics ws-card-metrics--3">
            <div className="ws-mini-metric">
              <span className="eyebrow">Hosted</span>
              <strong className="ws-tabular">{hostedTests.length.toLocaleString()}</strong>
              <span className="workspace-overview-meta">Build requests</span>
            </div>
            <div className="ws-mini-metric">
              <span className="eyebrow">Active Claims</span>
              <strong className="ws-tabular">{activeClaims.length.toLocaleString()}</strong>
              <span className="workspace-overview-meta">
                {testing?.reputation
                  ? TESTER_TIER_LABELS[testing.reputation.tier]
                  : "Tester claims"}
              </span>
            </div>
            <div className="ws-mini-metric">
              <span className="eyebrow">To Review</span>
              <strong className={`ws-tabular${pendingTestReviews > 0 ? " ws-signal-text" : ""}`}>
                {pendingTestReviews.toLocaleString()}
              </strong>
              <span className="workspace-overview-meta">Submissions</span>
            </div>
          </div>

          <p className="workspace-overview-meta">
            Human playtesting with structured bug export to Alloy Kanban and 0% Foundry fee on direct
            Stripe payouts.
          </p>

          <div className="ws-card-actions">
            <Link className="button subtle small" to="/testing/new">
              + Post a Build
            </Link>
            <Link className="text-link small" to="/testing">
              Browse Open Tests
            </Link>
          </div>
        </section>
      </div>

      <div className="ws-bento-pair ws-bento-pair--wide-left">
        <section className="ws-bento-card" aria-labelledby="ws-library-files-heading">
          <header className="ws-bento-card-head">
            <div className="ws-card-title-group">
              <ShoppingBag size={16} aria-hidden="true" />
              <h2 id="ws-library-files-heading">Library &amp; Files</h2>
              <span className="ws-count-pill">
                {files ? `${files.total} files` : `${workspace.counts.orders} orders`}
              </span>
            </div>
            <div className="actions">
              <Link className="text-link small" to="/workspace/library">
                Open Library
              </Link>
              <Link className="text-link small" to="/workspace/files">
                My Files
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </header>

          {files && files.items.length > 0 ? (
            <div className="ws-table-wrap">
              <table className="ws-studio-table" aria-label="Recent studio files">
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">Area</th>
                    <th scope="col">Scan</th>
                    <th scope="col" className="is-num">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {files.items.slice(0, 5).map(file => {
                    const scan = fileScanStatus(file);
                    return (
                      <tr key={file.key || `${file.source}:${file.id}`}>
                        <td data-label="File">
                          <Link className="ws-row-link ws-file-cell" to="/workspace/files">
                            <FileIcon size={14} aria-hidden="true" />
                            <span>{file.name}</span>
                          </Link>
                        </td>
                        <td data-label="Area">
                          <span className="ws-muted-cell">{fileSourceLabel(file.source)}</span>
                        </td>
                        <td data-label="Scan">
                          <Badge tone={scan.tone}>{scan.label}</Badge>
                        </td>
                        <td data-label="Size" className="is-num">
                          <span className="ws-muted-cell">
                            {typeof file.size === "number" && file.size > 0
                              ? sizeLabel(file.size)
                              : "-"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ws-compact-empty">
              <p className="workspace-overview-meta">
                {workspace.counts.orders > 0
                  ? `${workspace.counts.orders.toLocaleString()} purchased ${workspace.counts.orders === 1 ? "item" : "items"} in your Library. Upload or organize builds and packages in My Files.`
                  : "Purchased products, inspected downloads, and uploaded studio files appear here."}
              </p>
              <div className="actions">
                <Link className="button subtle small" to="/workspace/files">
                  Upload or Manage Files
                </Link>
                <Link className="text-link small" to="/workspace/library">
                  Open Library
                </Link>
              </div>
            </div>
          )}
        </section>

        <GlintStudioCard games={glintGames} />
      </div>

      {secondaryAreas.length > 0 && (
        <section className="ws-secondary-areas" aria-label="Additional active workspace areas">
          {secondaryAreas.map(area => (
            <article className="ws-secondary-tile" key={area.key}>
              <div className="ws-secondary-tile-copy">
                <span className="ws-secondary-icon" aria-hidden="true">
                  {area.key === "recruitment" ? (
                    <UsersThree size={16} />
                  ) : area.key === "learning" ? (
                    <GameController size={16} />
                  ) : (
                    <Folder size={16} />
                  )}
                </span>
                <div>
                  <h3>{area.label}</h3>
                  <p className="workspace-overview-meta">{area.detail}</p>
                </div>
              </div>
              <Link className="text-link small" to={area.to}>
                {area.action}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </section>
      )}

      {startNewDoors.length > 0 && (
        <section className="workspace-quick-start" aria-labelledby="overview-start-new">
          <h2 id="overview-start-new" className="workspace-quick-start-label">
            + Start Something New
          </h2>
          <div className="workspace-quick-start-grid">
            {startNewDoors.slice(0, 4).map(door => (
              <Link className="workspace-quick-start-door" to={door.to} key={door.key}>
                <span className="workspace-quick-start-title">
                  {door.title}
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
                <span className="workspace-overview-meta">{door.body}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function WorkspaceAreas({ activity }: { activity: ActivityFlags }) {
  const { workspace, workspaceLoading } = useWorkspaceSummary();
  const summary = useExpansion("workspace-navigation", () => workspaceServices.summary());
  if (workspace) return <ActiveWork workspace={workspace} activity={activity} />;
  if (summary.error)
    return <ErrorBox error={summary.error} retry={() => void summary.refresh()} />;
  return workspaceLoading || summary.loading ? (
    <SectionLoader label="Loading your Workspace…" />
  ) : null;
}

/** Adaptive Workspace Overview: Day-1 accounts get a balanced 4-goal starter launcher without
 * empty noise; active members see a single-screen Concept 6 studio bento backed by real APIs. */
export function WorkspaceOverview() {
  const { workspace } = useWorkspaceSummary();
  const activity = detectWorkspaceActivity(workspace);
  const isNewcomer = Boolean(workspace && !activity.hasAny);
  return (
    <div className="workspace-overview">
      <PageHead
        variant="operational"
        title="Workspace"
        actions={
          workspace && !isNewcomer ? (
            <div className="actions">
              <Link className="button" to="/projects/new" prefetch="intent">
                + New Project
              </Link>
              <Link className="button subtle" to="/testing/new" prefetch="intent">
                + New Test Request
              </Link>
            </div>
          ) : undefined
        }
      />
      {isNewcomer ? (
        <>
          <QuickStartStrip />
          <NeedsAction workspace={workspace} />
          <StudioApps />
        </>
      ) : (
        <>
          <NeedsAction workspace={workspace} />
          <WorkspaceAreas activity={activity} />
        </>
      )}
    </div>
  );
}
