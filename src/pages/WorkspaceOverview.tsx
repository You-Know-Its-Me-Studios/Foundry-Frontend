import { type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { useWorkspaceSummary } from "../app/state";
import { notificationServices } from "../services/data";
import { workspaceServices, type WorkspaceSummary } from "../services/workspace";
import { alloyDestination } from "../alloy/navigation";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/unread";
import { AlloyMark } from "../alloy/AlloyBrand";
import { GlintMark } from "../glint/brand";
import { alloyPath, glintUrl } from "../domain/origins";
import { useNotificationRead } from "../components/useNotificationRead";
import { notificationAge } from "../components/NotificationMenu";
import { ErrorBox, PageHead } from "../components/ui";
import { SectionLoader } from "../components/loading/Loaders";
import "./foundry-workspace.css";

const NEEDS_ACTION_LIMIT = 5;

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
    <section className="workspace-overview-section" aria-labelledby="overview-needs-action">
      <header className="workspace-overview-section-head">
        <h2 id="overview-needs-action">Needs Action</h2>
        {!!state.data && state.data.unread > items.length && (
          <Link className="text-link" to="/workspace/notifications?filter=unread">
            All {state.data.unread} Unread
            <ArrowRight size={16} aria-hidden="true" />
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
                {external ? (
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
                    to={notice.href}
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

function OverviewStat({
  label,
  figure,
  line,
  to,
  action
}: {
  label: string;
  figure?: number;
  line: ReactNode;
  to: string;
  action: string;
}) {
  return (
    <div className="workspace-overview-stat">
      <p className="eyebrow">{label}</p>
      {figure !== undefined && <p className="workspace-overview-figure">{figure}</p>}
      <p className="workspace-overview-meta">{line}</p>
      <div className="workspace-overview-stat-action">
        <Link className="text-link" to={to} prefetch="intent">
          {action}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function ActiveWork({
  workspace,
  activity
}: {
  workspace: WorkspaceSummary;
  activity: ActivityFlags;
}) {
  const projects = workspace.counts.projects;
  const store =
    workspace.stores.find(entry => entry.owner) || workspace.stores.find(entry => !entry.invitation);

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

  return (
    <>
      <section className="workspace-overview-section" aria-labelledby="overview-active-work">
        <header className="workspace-overview-section-head">
          <h2 id="overview-active-work">Active Work</h2>
        </header>
        <div className="workspace-overview-stats">
          {activity.projects && (
            <OverviewStat
              label="Projects"
              figure={projects}
              line={
                projects
                  ? `${projects === 1 ? "Project" : "Projects"} you own or joined`
                  : "Projects in your workspace"
              }
              to="/workspace/projects"
              action="Open Projects"
            />
          )}
          {activity.testing && (
            <OverviewStat
              label="Tests"
              line="Active claims, hosted test requests, and tester rank."
              to="/workspace/testing"
              action="Open My Tests"
            />
          )}
          {activity.store && (
            <OverviewStat
              label="Store"
              line={
                store
                  ? `${store.name} · ${store.published ? "Public" : "Draft"}`
                  : workspace.counts.products
                    ? "Products and courses in your catalog."
                    : "Products, courses, and payouts."
              }
              to="/workspace/store"
              action="Open My Store"
            />
          )}
          {activity.library && (
            <OverviewStat
              label="Library & Files"
              figure={workspace.counts.orders > 0 ? workspace.counts.orders : undefined}
              line="Purchased products, downloads, and saved items."
              to="/workspace/library"
              action="Open Library"
            />
          )}
          {activity.learning && (
            <OverviewStat
              label="Courses & Learning"
              line="Enrolled courses, sessions, and saved lessons."
              to="/workspace/learning"
              action="Open Learning"
            />
          )}
          {activity.recruitment && (
            <OverviewStat
              label="Recruiting"
              line="Applications, invitations, and role offers."
              to="/workspace/recruitment"
              action="Open Recruiting"
            />
          )}
          {activity.publishing && (
            <OverviewStat
              label="Profile & Links"
              line="Profile, resume, portfolio, 3D card, and Link-in-Bio."
              to="/workspace/profile"
              action="Manage Profile & Links"
            />
          )}
        </div>
      </section>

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
    </>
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

function StudioApps() {
  const unread = useAlloyUnread(),
    unreadError = useAlloyUnreadError();
  const unreadLabel =
    unread > 0 && !unreadError ? `${unread} unread ${unread === 1 ? "message" : "messages"}` : "";
  return (
    <section
      className="workspace-overview-section workspace-overview-continue"
      aria-labelledby="overview-continue"
    >
      <header className="workspace-overview-section-head">
        <h2 id="overview-continue">Open Alloy / Glint Studio</h2>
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
        <a
          className="workspace-overview-app is-alloy"
          href={alloyPath("/alloy")}
          aria-label={unreadLabel ? `Alloy, ${unreadLabel}` : "Alloy"}
        >
          <AlloyMark />
          <span className="workspace-overview-app-name">Alloy</span>
          {unreadLabel && (
            <span className="workspace-overview-app-meta" aria-hidden="true">
              {unreadLabel}
            </span>
          )}
          <ArrowRight size={16} aria-hidden="true" />
        </a>
        <a className="workspace-overview-app is-glint" href={glintUrl("/studio")}>
          <GlintMark />
          <span className="workspace-overview-app-name">Glint Studio</span>
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

/** Adaptive Workspace Overview: Day-1 accounts get a balanced 4-goal starter launcher without
 * empty noise; active members see only their active areas plus a compact + Start Something New row. */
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
        </>
      ) : (
        <>
          <NeedsAction workspace={workspace} />
          <WorkspaceAreas activity={activity} />
        </>
      )}
      <StudioApps />
    </div>
  );
}
