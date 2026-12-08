import { useState, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Sparkle, X } from "@/components/icons";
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
import { NextSteps } from "../onboarding/NextSteps";
import { openAmityWidget } from "../amity/amityWidgetStore";
import "./foundry-workspace.css";

const startHereKey = (profileId: string) => `foundry:start-here-dismissed:${profileId}`;
function startHereDismissed(profileId: string) {
  try {
    return localStorage.getItem(startHereKey(profileId)) === "1";
  } catch {
    return false;
  }
}
/** First steps for a new member (no projects and no products), including connecting a coding
 * agent with Alloy Hubs, until the member dismisses them on this device. */
export function StartHere() {
  const { workspace } = useWorkspaceSummary();
  const [dismissed, setDismissed] = useState(() =>
    workspace ? startHereDismissed(workspace.profileId) : false
  );
  if (
    !workspace ||
    dismissed ||
    startHereDismissed(workspace.profileId) ||
    workspace.counts.projects > 0 ||
    workspace.ownedProjectIds.length > 0 ||
    (workspace.counts.products ?? 0) > 0
  )
    return null;
  const steps: Array<{
    key: string;
    title: string;
    body: string;
    to?: string;
    href?: string;
    onClick?: () => void;
  }> = [
    {
      key: "business-card",
      to: "/workspace/business-card",
      title: "Business Card",
      body: "Design a 3D digital business card with a live QR link and 300-DPI print PDF."
    },
    {
      key: "project",
      to: "/projects/new",
      title: "Projects",
      body: "Post what you are building, import from GitHub, or open collaborator roles."
    },
    {
      key: "resume",
      to: "/workspace/settings?tab=profile",
      title: "Resume Export",
      body: "Export your Foundry profile to PDF or Word (.docx)."
    },
    {
      key: "amity",
      onClick: () => openAmityWidget(),
      title: "Amity AI",
      body: "25 monthly credits for drafting bios, pitches, and workspace search."
    },
    {
      key: "alloy",
      href: alloyPath("/alloy/pulse"),
      title: "Alloy Pulse & Hubs",
      body: "Post updates on Pulse, compare builds in Workbench, and track tasks on Kanban boards."
    },
    {
      key: "glint",
      href: glintUrl("/studio"),
      title: "Glint",
      body: "Publish playable web builds or play browser games (5 hours/month free)."
    },
    {
      key: "store",
      to: "/workspace/marketplace/products/new",
      title: "Storefront",
      body: "List tools or assets with Package X-Ray inspection. Free listings need no payout setup."
    },
    {
      key: "agents",
      to: "/workspace/agents",
      title: "Coding Agents (MCP)",
      body: "Connect Claude Code, Codex, Cursor, or ChatGPT to your Alloy Hubs."
    }
  ];
  return (
    <section className="start-here" aria-labelledby="start-here-title">
      <div className="start-here-heading">
        <div>
          <h2 id="start-here-title">Get Started</h2>
        </div>
        <div className="actions">
          <Link className="text-link small" to="/welcome">
            <Sparkle size={15} aria-hidden="true" />
            Choose Goals
          </Link>
          <button
            type="button"
            className="start-here-dismiss"
            onClick={() => {
              try {
                localStorage.setItem(startHereKey(workspace.profileId), "1");
              } catch {
                // Without storage the launchpad still hides for this visit.
              }
              setDismissed(true);
            }}
          >
            <X size={18} aria-hidden="true" />
            Dismiss
          </button>
        </div>
      </div>
      <div className="start-here-steps">
        {steps.map(step => (
          <div className="start-here-step" key={step.key}>
            {step.onClick ? (
              <button
                type="button"
                className="text-link"
                style={{ justifyContent: "flex-start", padding: 0, textAlign: "left" }}
                onClick={step.onClick}
              >
                {step.title}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : step.href ? (
              <a className="text-link" href={step.href}>
                {step.title}
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            ) : (
              <Link className="text-link" to={step.to!}>
                {step.title}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
            <p className="workspace-overview-meta">{step.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const NEEDS_YOU_LIMIT = 5;

/** Unread notifications, newest first; each one opens where it happened. */
function NeedsYou() {
  const read = useNotificationRead();
  const state = useExpansion("notifications:overview:unread", () =>
    notificationServices.list({ page: 1, pageSize: NEEDS_YOU_LIMIT, unread: true })
  );
  const items = state.data?.items || [];
  const now = Date.now();
  return (
    <section className="workspace-overview-section" aria-labelledby="overview-needs-you">
      <header className="workspace-overview-section-head">
        <h2 id="overview-needs-you">Needs you</h2>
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
      ) : state.data && !state.error ? (
        <div className="workspace-overview-row workspace-overview-clear">
          <p className="workspace-overview-meta">Nothing needs you right now.</p>
          <Link className="text-link" to="/workspace/notifications">
            Open Notifications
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

/** The summary counts only what it can count: items waiting on the member in Recruitment and the
 * projects they own or have joined. My Store and Learning Activity have no count in it, so those
 * cards say what is true instead of showing a number. */
function WorkspaceStats({ workspace }: { workspace: WorkspaceSummary }) {
  const recruitment = workspace.attention.filter(item =>
    item.href.startsWith("/workspace/recruitment")
  );
  const toReview = recruitment.reduce((sum, item) => sum + item.count, 0);
  const projects = workspace.counts.projects;
  const store =
    workspace.stores.find(entry => entry.owner) || workspace.stores.find(entry => !entry.invitation);
  return (
    <div className="workspace-overview-stats">
      <OverviewStat
        label="Recruitment"
        figure={toReview}
        line={
          toReview
            ? recruitment.map(item => `${item.label}: ${item.count}`).join(" · ")
            : "Nothing waiting for your review."
        }
        to="/workspace/recruitment"
        action="Open Recruitment"
      />
      <OverviewStat
        label="Projects"
        figure={projects}
        line={
          projects
            ? `${projects === 1 ? "Project" : "Projects"} you own or have joined`
            : "No Projects Yet"
        }
        to={projects ? "/workspace/projects" : "/projects/new"}
        action={projects ? "Open Projects" : "Create Project"}
      />
      <OverviewStat
        label="My Store"
        line={
          store
            ? `${store.name} · ${store.published ? "Public" : "Private"}`
            : workspace.counts.products
              ? "You have products in the Marketplace."
              : "No Products Yet"
        }
        to="/workspace/store"
        action="Open My Store"
      />
      <OverviewStat
        label="Learning Activity"
        line={
          workspace.areas.includes("learning")
            ? "Your courses, sessions and challenges."
            : "No Learning Activity Yet"
        }
        to="/workspace/learning"
        action="Open Learning Activity"
      />
      <OverviewStat
        label="Presence"
        line="3D Business Card, Portfolio, Link-in-Bio & client proposals."
        to="/workspace/business-card"
        action="Open Business Card Studio"
      />
    </div>
  );
}

function WorkspaceAreas() {
  const { workspace, workspaceLoading } = useWorkspaceSummary();
  // The summary context carries no error, so the same cached read supplies one and a retry.
  const summary = useExpansion("workspace-navigation", () => workspaceServices.summary());
  if (workspace) return <WorkspaceStats workspace={workspace} />;
  if (summary.error) return <ErrorBox error={summary.error} retry={() => void summary.refresh()} />;
  return workspaceLoading || summary.loading ? (
    <SectionLoader label="Loading your Workspace…" />
  ) : null;
}

function ContinueIn() {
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
        <h2 id="overview-continue">Continue in</h2>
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

function FreeToolsSection() {
  return (
    <section className="workspace-overview-section" aria-labelledby="overview-free-tools">
      <header className="workspace-overview-section-head">
        <h2 id="overview-free-tools">Included Tools</h2>
        <Link className="text-link" to="/welcome">
          Customize Goals
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>
      <div className="start-here-steps">
        <div className="start-here-step">
          <Link className="text-link" to="/workspace/business-card">
            Business Card Studio
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <p className="workspace-overview-meta">
            3D digital business card, live QR link, and 300-DPI print PDF.
          </p>
        </div>
        <div className="start-here-step">
          <Link className="text-link" to="/workspace/settings?tab=profile">
            PDF / Word Resume
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <p className="workspace-overview-meta">
            Export your Foundry profile to PDF or .docx directly on your device.
          </p>
        </div>
        <div className="start-here-step">
          <button
            type="button"
            className="text-link"
            style={{ justifyContent: "flex-start", padding: 0, textAlign: "left" }}
            onClick={() => openAmityWidget()}
          >
            Amity AI
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <p className="workspace-overview-meta">
            25 monthly credits for bios, pitches, and workspace search.
          </p>
        </div>
      </div>
    </section>
  );
}

/** The Workspace landing: newcomers see their Launchpad and Next Steps checklist above empty
 * zero-count cards; returning members see what needs attention, areas at a glance, free tools,
 * and the way into Alloy and Glint Studio. */
export function WorkspaceOverview() {
  const { workspace } = useWorkspaceSummary();
  const isNewcomer = Boolean(
    workspace &&
      workspace.counts.projects === 0 &&
      workspace.ownedProjectIds.length === 0 &&
      (workspace.counts.products ?? 0) === 0
  );
  return (
    <div className="workspace-overview">
      <PageHead
        variant="operational"
        title="Overview"
        actions={
          <div className="actions">
            <Link className="button subtle" to="/workspace/business-card" prefetch="intent">
              Business Card Studio
            </Link>
            <Link className="button" to="/projects/new" prefetch="intent">
              + Start a Project
            </Link>
          </div>
        }
      />
      {isNewcomer ? (
        <>
          <StartHere />
          <NextSteps dismissible mobileCollapsible />
          <NeedsYou />
          <WorkspaceAreas />
        </>
      ) : (
        <>
          <NeedsYou />
          <WorkspaceAreas />
          <NextSteps dismissible mobileCollapsible />
          <FreeToolsSection />
        </>
      )}
      <ContinueIn />
    </div>
  );
}
