import { createContext, useContext, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  CloudArrowUp,
  File as FileIcon,
  Flask,
  Folder,
  Plus,
  ShoppingBag,
  Storefront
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

type KpiEntry = {
  key: string;
  label: string;
  figure: ReactNode;
  meta: ReactNode;
  to: string;
  action: string;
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
        typeof (value as { items: Record<string, unknown>[] }).items[0]?.slug === "string")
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
  const learning = workspace.counts.sessions > 0 || workspace.counts.submissions > 0;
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
  if (
    state === "failed" ||
    state === "threat_detected" ||
    state === "quarantined" ||
    state === "blocked"
  ) {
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
      title: "Projects",
      body: "Browse open roles or start a project."
    },
    {
      key: "testing",
      to: "/testing",
      title: "Testing",
      body: "Test builds or collect playtest reports."
    },
    {
      key: "store",
      to: "/workspace/store",
      title: "Store & Games",
      body: "Sell tools, assets, or courses, or publish on Glint."
    },
    {
      key: "my-channel",
      to: "/workspace/channel",
      title: "My Channel",
      body: "Upload videos, get your OBS stream key, and run Code with Me."
    },
    {
      key: "browse-profile",
      to: "/marketplace",
      title: "Marketplace & Profile",
      body: "Browse downloads or update your profile."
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
    <section className="ws-panel ws-needs-action" aria-labelledby="overview-needs-action">
      <header className="ws-panel-head">
        <div className="ws-panel-title">
          <span className="ws-signal-dot" aria-hidden="true" />
          <h2 id="overview-needs-action">Needs Action</h2>
        </div>
        {!!state.data && state.data.unread > items.length && (
          <Link className="ws-head-link" to="/workspace/notifications?filter=unread">
            All {state.data.unread} unread
            <ArrowRight size={13} aria-hidden="true" />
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
                <p className="workspace-overview-meta">Recruiting item waiting for review.</p>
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

function StudioApps({
  hubCount,
  glintCount
}: {
  hubCount?: number;
  glintCount?: number;
}) {
  const unread = useAlloyUnread();
  const unreadError = useAlloyUnreadError();
  const unreadLabel =
    unread > 0 && !unreadError ? `${unread} unread ${unread === 1 ? "message" : "messages"}` : "";
  return (
    <section className="ws-panel" aria-labelledby="overview-continue">
      <header className="ws-panel-head">
        <div className="ws-panel-title">
          <h2 id="overview-continue">Alloy &amp; Glint</h2>
        </div>
        <div className="ws-head-links">
          <Link className="ws-head-link" to="/workspace/profile">
            Profile &amp; Links
          </Link>
          <Link className="ws-head-link" to="/workspace/agents">
            MCP Agents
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
          <ArrowUpRight size={15} aria-hidden="true" />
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
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function ActiveWork({ workspace }: { workspace: WorkspaceSummary }) {
  const app = useContext(AppContext ?? FALLBACK_APP_CONTEXT);
  const profileId = app?.data.session.profileId || workspace.profileId;
  const alloyUnread = useAlloyUnread();
  const alloyUnreadError = useAlloyUnreadError();
  const unreadLabel =
    alloyUnread > 0 && !alloyUnreadError
      ? `${alloyUnread} unread ${alloyUnread === 1 ? "message" : "messages"}`
      : "";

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
  const filesCount = files ? files.total : workspace.counts.orders;

  const alloyHubByName = new Map(alloyHubs.map(hub => [normalizeName(hub.name), hub]));
  const glintGameByName = new Map(glintGames.map(game => [normalizeName(game.title), game]));

  const hasProjects = myProjects.length > 0 || projectCount > 0;
  const hasStore = Boolean(store || publishedProductsCount > 0);
  const hasTests =
    hostedTests.length > 0 || activeClaims.length > 0 || pendingTestReviews > 0 || totalTestsFigure > 0;
  const hasFilesOrLibrary = Boolean((files && files.items.length > 0) || workspace.counts.orders > 0);
  const hasGlint = glintGames.length > 0;
  const hasAlloy = alloyHubs.length > 0;
  const hasLearning = workspace.counts.sessions > 0 || workspace.counts.submissions > 0;

  const recruitingAttentionCount = workspace.attention
    .filter(item => item.href.startsWith("/workspace/recruitment"))
    .reduce((sum, item) => sum + item.count, 0);

  // Build 4-column KPI ledger prioritizing areas with live activity over empty zero counts.
  const activeKpis: KpiEntry[] = [];
  const fallbackKpis: KpiEntry[] = [];

  const projectsKpi: KpiEntry = {
    key: "projects",
    label: "Projects",
    figure: projectCount.toLocaleString(),
    meta:
      projectCount > 0
        ? `${ownedCount} owned${projectCount > ownedCount ? ` · ${projectCount - ownedCount} joined` : ""}`
        : "No active projects",
    to: "/workspace/projects",
    action: "Open Projects"
  };
  const storeKpi: KpiEntry = {
    key: "store",
    label: "Store",
    figure: publishedProductsCount.toLocaleString(),
    meta: store
      ? `${store.name} · ${store.published ? "Public" : "Draft"}`
      : "No storefront opened",
    to: "/workspace/store",
    action: "Open Store"
  };
  const testsKpi: KpiEntry = {
    key: "tests",
    label: "Tests",
    figure: totalTestsFigure.toLocaleString(),
    meta:
      hostedTests.length > 0 || activeClaims.length > 0
        ? `${hostedTests.length} hosted · ${activeClaims.length} active${pendingTestReviews > 0 ? ` · ${pendingTestReviews} to review` : ""}`
        : "No open test runs",
    to: "/workspace/testing",
    action: "Open Tests"
  };
  const viewsKpi: KpiEntry | null =
    totalViews !== undefined
      ? {
          key: "views",
          label: "Views & Plays",
          figure: totalViews.toLocaleString(),
          meta: `${basicSummary!.totals.downloads.toLocaleString()} downloads · ${glintGames.length} Glint ${glintGames.length === 1 ? "build" : "builds"}`,
          to: "/workspace/analytics",
          action: "Open Analytics"
        }
      : null;
  const alloyKpi: KpiEntry | null = hasAlloy
    ? {
        key: "alloy",
        label: "Alloy Hubs",
        figure: alloyHubs.length.toLocaleString(),
        meta: unreadLabel || alloyHubs[0].name,
        to: "/alloy",
        action: "Open Alloy"
      }
    : null;
  const filesKpi: KpiEntry = {
    key: "files",
    label: files && files.total > 0 ? "Files" : "Library",
    figure: filesCount.toLocaleString(),
    meta:
      files && files.total > 0
        ? `${files.total} uploaded ${files.total === 1 ? "file" : "files"}`
        : `${workspace.counts.orders} purchased ${workspace.counts.orders === 1 ? "item" : "items"}`,
    to: files && files.total > 0 ? "/workspace/files" : "/workspace/library",
    action: "Open Library & Files"
  };
  const glintKpi: KpiEntry | null = hasGlint
    ? {
        key: "glint",
        label: "Glint Studio",
        figure: glintGames.length.toLocaleString(),
        meta:
          liveGamesCount > 0
            ? `${liveGamesCount} published on Glint`
            : glintGames[0].title,
        to: "/glint/studio",
        action: "Open Glint Studio"
      }
    : null;

  if (projectCount > 0) activeKpis.push(projectsKpi);
  else fallbackKpis.push(projectsKpi);

  if (hasStore) activeKpis.push(storeKpi);
  else fallbackKpis.push(storeKpi);

  if (hasTests) activeKpis.push(testsKpi);
  else fallbackKpis.push(testsKpi);

  if (viewsKpi) activeKpis.push(viewsKpi);
  if (alloyKpi) activeKpis.push(alloyKpi);
  if (hasFilesOrLibrary) activeKpis.push(filesKpi);
  else fallbackKpis.push(filesKpi);
  if (glintKpi) activeKpis.push(glintKpi);

  const kpis = [...activeKpis, ...fallbackKpis].slice(0, 4);

  const hasLeftSplit = hasStore || hasTests;
  const hasRightSplit = hasGlint || hasAlloy;

  return (
    <div className="ws-layout">
      <nav className="ws-subnav" aria-label="Workspace sections">
        <span className="ws-subnav-tab is-active" aria-current="page">
          Overview
        </span>
        <Link className="ws-subnav-tab" to="/workspace/projects" prefetch="intent">
          Projects
          {projectCount > 0 && <span className="ws-subnav-count">{projectCount}</span>}
        </Link>
        <Link className="ws-subnav-tab" to="/workspace/store" prefetch="intent">
          Store
          {publishedProductsCount > 0 && (
            <span className="ws-subnav-count">{publishedProductsCount}</span>
          )}
        </Link>
        <Link className="ws-subnav-tab" to="/workspace/testing" prefetch="intent">
          Tests
          {totalTestsFigure > 0 && <span className="ws-subnav-count">{totalTestsFigure}</span>}
        </Link>
        <Link className="ws-subnav-tab" to="/workspace/files" prefetch="intent">
          Library &amp; Files
          {filesCount > 0 && <span className="ws-subnav-count">{filesCount}</span>}
        </Link>
        <Link className="ws-subnav-tab" to="/workspace/analytics" prefetch="intent">
          Analytics
        </Link>
      </nav>

      <section className="ws-kpi-ledger" aria-label="Workspace key metrics">
        {kpis.map(item => (
          <Link
            key={item.key}
            className="ws-kpi-cell"
            to={item.to}
            prefetch="intent"
            aria-label={`${item.label}: ${item.action}`}
          >
            <span className="ws-kpi-label">{item.label}</span>
            <strong className="ws-kpi-figure">{item.figure}</strong>
            <span className="ws-kpi-meta">{item.meta}</span>
          </Link>
        ))}
      </section>

      {hasProjects && (
        <section className="ws-panel" aria-labelledby="ws-projects-heading">
          <header className="ws-panel-head">
            <div className="ws-panel-title">
              <Folder size={16} aria-hidden="true" />
              <h2 id="ws-projects-heading">Projects</h2>
              <span className="ws-count-pill">{projectCount}</span>
            </div>
            <div className="ws-head-links">
              <Link className="ws-head-link" to="/workspace/projects" prefetch="intent">
                All projects
                <ArrowRight size={13} aria-hidden="true" />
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
                    <th scope="col" className="is-num">
                      Tests
                    </th>
                    <th scope="col" className="is-num">
                      Updated
                    </th>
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
                              <span>{pulse || "Open hub"}</span>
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
                            <Link
                              className="ws-inline-status-link"
                              to="/glint/studio"
                              prefetch="intent"
                            >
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
            <div className="ws-inline-note-row">
              <span className="workspace-overview-meta">
                {projectCount} {projectCount === 1 ? "project" : "projects"} owned or joined.
              </span>
              <Link className="ws-head-link" to="/workspace/projects">
                Open projects
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      )}

      {(hasLeftSplit || hasRightSplit) && (
        <div
          className={`ws-studio-split${hasLeftSplit && hasRightSplit ? "" : " is-single"}`}
        >
          {hasLeftSplit && (
            <div className="ws-studio-main">
              {hasStore && (
                <section className="ws-panel" aria-labelledby="ws-store-heading">
                  <header className="ws-panel-head">
                    <div className="ws-panel-title">
                      <Storefront size={16} aria-hidden="true" />
                      <h2 id="ws-store-heading">Store</h2>
                      <span className="ws-count-pill">{publishedProductsCount}</span>
                    </div>
                    <div className="ws-head-links">
                      <Link className="ws-head-link" to="/workspace/store" prefetch="intent">
                        Manage listings
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </header>

                  <dl className="ws-ledger">
                    <div className="ws-ledger-row">
                      <dt>Storefront</dt>
                      <dd>
                        <strong>{store ? store.name : "Not opened"}</strong>
                        {store && (
                          <Badge tone={store.published ? "active" : undefined}>
                            {store.published ? "Public" : "Draft"}
                          </Badge>
                        )}
                      </dd>
                    </div>
                    <div className="ws-ledger-row">
                      <dt>Listings</dt>
                      <dd className="ws-tabular">
                        <strong>{publishedProductsCount.toLocaleString()}</strong>
                        {basicSummary && (
                          <span className="ws-muted-cell">
                            {basicSummary.totals.storefrontViews.toLocaleString()} store views
                          </span>
                        )}
                      </dd>
                    </div>
                    {creatorKeepPct !== undefined && platformFeePct !== undefined && (
                      <div className="ws-ledger-row">
                        <dt>Creator share</dt>
                        <dd className="ws-tabular">
                          <strong>{creatorKeepPct}%</strong>
                          <span className="ws-muted-cell">
                            Foundry fee {platformFeePct}% ·{" "}
                            {pricing?.membership?.name || "Current plan"}
                          </span>
                        </dd>
                      </div>
                    )}
                  </dl>

                  <footer className="ws-panel-foot">
                    <Link className="ws-foot-link" to="/workspace/store" prefetch="intent">
                      Open store
                    </Link>
                    <Link
                      className="ws-foot-link"
                      to="/workspace/billing?tab=creator"
                      prefetch="intent"
                    >
                      Creator payouts
                    </Link>
                  </footer>
                </section>
              )}

              {hasTests && (
                <section className="ws-panel" aria-labelledby="ws-tests-heading">
                  <header className="ws-panel-head">
                    <div className="ws-panel-title">
                      <Flask size={16} aria-hidden="true" />
                      <h2 id="ws-tests-heading">Tests</h2>
                      <span className="ws-count-pill">{totalTestsFigure}</span>
                    </div>
                    <div className="ws-head-links">
                      <Link className="ws-head-link" to="/workspace/testing" prefetch="intent">
                        Open my tests
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </header>

                  <dl className="ws-ledger">
                    <div className="ws-ledger-row">
                      <dt>Hosted builds</dt>
                      <dd className="ws-tabular">
                        <strong>{hostedTests.length.toLocaleString()}</strong>
                        {pendingTestReviews > 0 && (
                          <span className="ws-signal-text">
                            {pendingTestReviews} to review
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="ws-ledger-row">
                      <dt>Active claims</dt>
                      <dd className="ws-tabular">
                        <strong>{activeClaims.length.toLocaleString()}</strong>
                        {testing?.reputation && (
                          <Badge>{TESTER_TIER_LABELS[testing.reputation.tier]}</Badge>
                        )}
                      </dd>
                    </div>
                  </dl>

                  {hostedTests.length > 0 && (
                    <ul className="ws-hub-list" aria-label="Hosted playtest requests">
                      {hostedTests.slice(0, 4).map(req => (
                        <li key={req.id}>
                          <Link
                            className="ws-hub-row"
                            to={`/testing/${encodeURIComponent(req.id)}`}
                            prefetch="intent"
                          >
                            <span className="ws-hub-name">{req.title}</span>
                            {(req.pendingSubmissionsCount ?? 0) > 0 ? (
                              <span className="ws-live-pill">
                                {req.pendingSubmissionsCount} pending
                              </span>
                            ) : (
                              <span className="ws-hub-jump">Open</span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  <footer className="ws-panel-foot">
                    <Link className="ws-foot-link" to="/testing/new" prefetch="intent">
                      Post a build
                    </Link>
                    <Link className="ws-foot-link" to="/testing" prefetch="intent">
                      Browse open tests
                    </Link>
                  </footer>
                </section>
              )}
            </div>
          )}

          {hasRightSplit && (
            <div className="ws-studio-rail">
              {hasGlint && (
                <section
                  className="ws-panel ws-glint-panel"
                  aria-labelledby="ws-glint-heading"
                >
                  <header className="ws-panel-head">
                    <div className="ws-panel-title">
                      <GlintMark />
                      <h2 id="ws-glint-heading">Glint Studio</h2>
                      {liveGamesCount > 0 ? (
                        <Badge tone="active">{liveGamesCount} published</Badge>
                      ) : (
                        <span className="ws-count-pill">{glintGames.length}</span>
                      )}
                    </div>
                    <Link className="ws-head-link" to="/glint/studio" prefetch="intent">
                      Open Studio
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </header>

                  <ul className="ws-hub-list" aria-label="Your Glint builds">
                    {glintGames.slice(0, 4).map(game => (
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

                  <footer className="ws-panel-foot">
                    <Link className="ws-foot-link" to="/glint" prefetch="intent">
                      Arcade
                    </Link>
                    <Link className="ws-foot-link" to="/glint/jams" prefetch="intent">
                      Game Jams
                    </Link>
                    <Link className="ws-foot-link" to="/glint/rooms" prefetch="intent">
                      Rooms
                    </Link>
                  </footer>
                </section>
              )}

              {hasAlloy && (
                <section
                  className="ws-panel ws-alloy-panel"
                  aria-labelledby="ws-alloy-heading"
                >
                  <header className="ws-panel-head">
                    <div className="ws-panel-title">
                      <AlloyMark />
                      <h2 id="ws-alloy-heading">Alloy Hubs</h2>
                      {unreadLabel ? (
                        <span className="ws-live-pill">{unreadLabel}</span>
                      ) : (
                        <span className="ws-count-pill">{alloyHubs.length}</span>
                      )}
                    </div>
                    <Link className="ws-head-link" to="/alloy" prefetch="intent">
                      Open Alloy
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </header>

                  <ul className="ws-hub-list" aria-label="Your Alloy hubs">
                    {alloyHubs.slice(0, 4).map(hub => (
                      <li key={hub.id}>
                        <Link
                          className="ws-hub-row"
                          to={`/alloy/communities/${encodeURIComponent(hub.id)}`}
                          prefetch="intent"
                        >
                          <span className="ws-hub-name">{hub.name}</span>
                          <span className="ws-hub-jump">
                            Open hub
                            <ArrowRight size={12} aria-hidden="true" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <footer className="ws-panel-foot">
                    <Link className="ws-foot-link" to="/alloy/pulse" prefetch="intent">
                      Pulse
                    </Link>
                    <Link className="ws-foot-link" to="/alloy/communities" prefetch="intent">
                      Explore hubs
                    </Link>
                  </footer>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {hasFilesOrLibrary && (
        <section className="ws-panel" aria-labelledby="ws-library-files-heading">
          <header className="ws-panel-head">
            <div className="ws-panel-title">
              <ShoppingBag size={16} aria-hidden="true" />
              <h2 id="ws-library-files-heading">Library &amp; Files</h2>
              <span className="ws-count-pill">
                {files ? `${files.total} files` : `${workspace.counts.orders} orders`}
              </span>
            </div>
            <div className="ws-head-links">
              <Link className="ws-head-link" to="/workspace/library" prefetch="intent">
                Open library
              </Link>
              <Link className="ws-head-link" to="/workspace/files" prefetch="intent">
                My files
                <ArrowRight size={13} aria-hidden="true" />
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
                    <th scope="col" className="is-num">
                      Size
                    </th>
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
            <div className="ws-inline-note-row">
              <span className="workspace-overview-meta">
                {workspace.counts.orders.toLocaleString()} purchased{" "}
                {workspace.counts.orders === 1 ? "item" : "items"} in your Library.
              </span>
              <Link className="ws-head-link" to="/workspace/files">
                Upload files
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      )}

      <nav className="ws-utility-strip" aria-label="More workspace tools">
        <span className="ws-utility-label">More</span>
        <div className="ws-utility-links">
          <Link className="ws-utility-link" to="/workspace/channel" prefetch="intent">
            My Channel
          </Link>
          <Link className="ws-utility-link" to="/workspace/recruitment" prefetch="intent">
            Recruiting
            {recruitingAttentionCount > 0 && (
              <span className="ws-count-pill">{recruitingAttentionCount}</span>
            )}
          </Link>
          {hasLearning && (
            <Link className="ws-utility-link" to="/workspace/learning" prefetch="intent">
              Courses &amp; Learning
              <span className="ws-count-pill">
                {workspace.counts.sessions + workspace.counts.submissions}
              </span>
            </Link>
          )}
          <Link className="ws-utility-link" to="/workspace/profile" prefetch="intent">
            Profile &amp; Links
          </Link>
          <Link className="ws-utility-link" to="/workspace/agents" prefetch="intent">
            MCP Agents
          </Link>
          {!hasTests && (
            <Link className="ws-utility-link" to="/testing/new" prefetch="intent">
              Post a Build
            </Link>
          )}
          {!hasGlint && (
            <Link className="ws-utility-link" to="/glint/studio" prefetch="intent">
              Glint Studio
            </Link>
          )}
          {!hasAlloy && (
            <Link className="ws-utility-link" to="/alloy" prefetch="intent">
              Alloy Hubs
            </Link>
          )}
          <Link className="ws-utility-link" to="/workspace/billing" prefetch="intent">
            Billing &amp; Payouts
          </Link>
        </div>
      </nav>
    </div>
  );
}

function WorkspaceAreas() {
  const { workspace, workspaceLoading } = useWorkspaceSummary();
  const summary = useExpansion("workspace-navigation", () => workspaceServices.summary());
  if (workspace) return <ActiveWork workspace={workspace} />;
  if (summary.error)
    return <ErrorBox error={summary.error} retry={() => void summary.refresh()} />;
  return workspaceLoading || summary.loading ? (
    <SectionLoader label="Loading your Workspace…" />
  ) : null;
}

/** Adaptive Workspace Overview: Day-1 accounts get a 4-goal starter launcher;
 * active members see a clean Concept 9 / Concept 7 architectural overview backed by live data. */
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
              <Link className="button subtle small" to="/workspace/files" prefetch="intent">
                <CloudArrowUp size={15} aria-hidden="true" />
                Upload files
              </Link>
              <Link className="button small" to="/projects/new" prefetch="intent">
                <Plus size={15} aria-hidden="true" />
                New project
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
          <WorkspaceAreas />
        </>
      )}
    </div>
  );
}
