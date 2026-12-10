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
import { openAmityWidget, useAmityAvailability } from "../amity/amityWidgetStore";
import "./foundry-workspace.css";

const NEEDS_ACTION_LIMIT = 5;

/** Compact 1-row 4-door quick-start strip shown only while the member has no active work. */
function QuickStartStrip() {
  const doors: Array<{
    key: string;
    title: string;
    body: string;
    to?: string;
    href?: string;
  }> = [
    {
      key: "project",
      to: "/projects/new",
      title: "Start or Import a Project",
      body: "Create a project, import from GitHub, or open collaborator roles."
    },
    {
      key: "testing",
      to: "/testing",
      title: "Run or Take a Test",
      body: "Post a build for 0%-fee human testing or take open tests."
    },
    {
      key: "store",
      to: "/workspace/store",
      title: "Publish a Product or Course",
      body: "List tools, assets, or courses with Package X-Ray inspection."
    },
    {
      key: "glint",
      href: glintUrl("/studio"),
      title: "Upload a Glint Build",
      body: "Ship an HTML5 or WebGL ZIP with Brotli-11 browser delivery."
    }
  ];
  return (
    <section className="workspace-quick-start" aria-labelledby="workspace-quick-start-title">
      <h2 id="workspace-quick-start-title" className="workspace-quick-start-label">
        Nothing active yet. Pick a starting point:
      </h2>
      <div className="workspace-quick-start-grid">
        {doors.map(door =>
          door.href ? (
            <a className="workspace-quick-start-door" href={door.href} key={door.key}>
              <span className="workspace-quick-start-title">
                {door.title}
                <ArrowRight size={15} aria-hidden="true" />
              </span>
              <span className="workspace-overview-meta">{door.body}</span>
            </a>
          ) : (
            <Link className="workspace-quick-start-door" to={door.to!} key={door.key}>
              <span className="workspace-quick-start-title">
                {door.title}
                <ArrowRight size={15} aria-hidden="true" />
              </span>
              <span className="workspace-overview-meta">{door.body}</span>
            </Link>
          )
        )}
      </div>
    </section>
  );
}

/** Unread notifications and pending actions, newest first. */
function NeedsAction({ workspace }: { workspace?: WorkspaceSummary }) {
  const read = useNotificationRead();
  const state = useExpansion("notifications:overview:unread", () =>
    notificationServices.list({ page: 1, pageSize: NEEDS_ACTION_LIMIT, unread: true })
  );
  const items = state.data?.items || [];
  const recruitmentAttention = (workspace?.attention || []).filter(item =>
    item.href.startsWith("/workspace/recruitment")
  );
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
      {state.loading && !state.data && <SectionLoader label="Loading notifications…" />}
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
      {items.length ? (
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
      ) : state.data && !state.error && recruitmentAttention.length === 0 ? (
        <div className="workspace-overview-row workspace-overview-clear">
          <p className="workspace-overview-meta">Nothing waiting on you right now.</p>
          <Link className="text-link" to="/workspace/notifications">
            Notifications
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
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

function ActiveWork({ workspace }: { workspace: WorkspaceSummary }) {
  const projects = workspace.counts.projects;
  const store =
    workspace.stores.find(entry => entry.owner) || workspace.stores.find(entry => !entry.invitation);
  return (
    <section className="workspace-overview-section" aria-labelledby="overview-active-work">
      <header className="workspace-overview-section-head">
        <h2 id="overview-active-work">Active Work</h2>
      </header>
      <div className="workspace-overview-stats">
        <OverviewStat
          label="Projects"
          figure={projects}
          line={
            projects
              ? `${projects === 1 ? "Project" : "Projects"} you own or joined`
              : "No projects yet"
          }
          to={projects ? "/workspace/projects" : "/projects/new"}
          action={projects ? "Open Projects" : "New Project"}
        />
        <OverviewStat
          label="Tests"
          line="Active claims, hosted test requests, and tester rank."
          to="/workspace/testing"
          action="Open My Tests"
        />
        <OverviewStat
          label="Store"
          line={
            store
              ? `${store.name} · ${store.published ? "Public" : "Draft"}`
              : workspace.counts.products
                ? "Products and courses in your catalog."
                : "Products, courses, and payouts"
          }
          to="/workspace/store"
          action="Open My Store"
        />
        <OverviewStat
          label="Presence"
          line="Profile hub, portfolio, 3D card, and Link-in-Bio."
          to="/workspace/publishing"
          action="Manage Presence"
        />
      </div>
    </section>
  );
}

function WorkspaceAreas() {
  const { workspace, workspaceLoading } = useWorkspaceSummary();
  const summary = useExpansion("workspace-navigation", () => workspaceServices.summary());
  if (workspace) return <ActiveWork workspace={workspace} />;
  if (summary.error) return <ErrorBox error={summary.error} retry={() => void summary.refresh()} />;
  return workspaceLoading || summary.loading ? (
    <SectionLoader label="Loading your Workspace…" />
  ) : null;
}

function StudioApps() {
  const unread = useAlloyUnread(),
    unreadError = useAlloyUnreadError();
  const amity = useAmityAvailability("foundry");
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
          <Link className="text-link small" to="/workspace/agents">
            Coding Agents (MCP)
          </Link>
          <Link className="text-link small" to="/workspace/settings">
            Resume Export
          </Link>
          {amity.enabled && (
            <button
              type="button"
              className="text-link small"
              onClick={() => openAmityWidget()}
            >
              Amity AI
            </button>
          )}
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

/** Workspace overview: new accounts get one compact 4-door quick-start row that disappears
 * automatically as soon as they have active work; returning builders go straight to Needs Action,
 * Active Work, and Alloy / Glint Studio. */
export function WorkspaceOverview() {
  const { workspace } = useWorkspaceSummary();
  const hasActiveWork = Boolean(
    workspace &&
      (workspace.counts.projects > 0 ||
        workspace.ownedProjectIds.length > 0 ||
        (workspace.counts.products ?? 0) > 0 ||
        workspace.stores.length > 0 ||
        workspace.areas.includes("learning"))
  );
  const isNewcomer = Boolean(workspace && !hasActiveWork);
  return (
    <div className="workspace-overview">
      <PageHead
        variant="operational"
        title="Workspace"
        actions={
          <div className="actions">
            <Link className="button" to="/projects/new" prefetch="intent">
              + New Project
            </Link>
            <Link className="button subtle" to="/testing/new" prefetch="intent">
              + New Test Request
            </Link>
          </div>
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
          <WorkspaceAreas />
        </>
      )}
      <StudioApps />
    </div>
  );
}
