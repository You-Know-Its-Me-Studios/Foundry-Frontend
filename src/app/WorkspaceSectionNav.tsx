import { useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { isSettingsDestination } from "./AccountLayout";
import { useWorkspaceSummary } from "./state";
import "./workspace-subnav.css";

type WorkspaceTabKey =
  | "overview"
  | "projects"
  | "store"
  | "channel"
  | "testing"
  | "files"
  | "analytics";

function isFullscreenWorkspaceEditor(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return (
    /^\/workspace\/courses\/[^/]+\/(?:edit|preview)(?:\/|$)/.test(path) ||
    /^\/workspace\/marketplace\/products\/[^/]+(?:\/|$)/.test(path) ||
    /^\/workspace\/portfolio\/[^/]+(?:\/|$)/.test(path) ||
    /^\/workspace\/editor\/[^/]+(?:\/|$)/.test(path) ||
    path === "/workspace/commercial-onboarding"
  );
}

function activeWorkspaceTab(pathname: string): WorkspaceTabKey | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/workspace") return "overview";
  if (
    /^\/workspace\/(?:projects|recruitment|applications|invitations|offers|collaboration-history)(?:\/|$)/.test(
      path
    )
  ) {
    return "projects";
  }
  if (
    /^\/workspace\/(?:store|storefront|marketplace-support|courses)(?:\/|$)/.test(path)
  ) {
    return "store";
  }
  if (/^\/workspace\/channel(?:\/|$)/.test(path)) return "channel";
  if (/^\/workspace\/testing(?:\/|$)/.test(path)) return "testing";
  if (/^\/workspace\/(?:files|library)(?:\/|$)/.test(path)) return "files";
  if (/^\/workspace\/analytics(?:\/|$)/.test(path)) return "analytics";
  return null;
}

/** Persistent primary navigation across all Workspace sections so switching tabs never drops nav. */
export function WorkspaceSectionNav() {
  const { pathname } = useLocation();
  const { workspace } = useWorkspaceSummary();

  if (isSettingsDestination(pathname) || isFullscreenWorkspaceEditor(pathname)) {
    return null;
  }

  const normalized = pathname.replace(/\/+$/, "") || "/";
  const active = activeWorkspaceTab(normalized);
  const projectCount = workspace?.counts.projects ?? 0;
  const storeCount = workspace?.counts.products ?? 0;

  const tabs: Array<{
    key: WorkspaceTabKey;
    to: string;
    label: string;
    count?: number;
  }> = [
    { key: "overview", to: "/workspace", label: "Overview" },
    { key: "projects", to: "/workspace/projects", label: "Projects", count: projectCount },
    { key: "store", to: "/workspace/store", label: "Store", count: storeCount },
    { key: "channel", to: "/workspace/channel", label: "Channel" },
    { key: "testing", to: "/workspace/testing", label: "UX Testing" },
    { key: "files", to: "/workspace/files", label: "Library & Files" },
    { key: "analytics", to: "/workspace/analytics", label: "Analytics" }
  ];

  return (
    <nav className="ws-subnav" aria-label="Workspace sections">
      {tabs.map(tab => {
        const isActive = active === tab.key;
        const isExact = normalized === tab.to;
        return (
          <Link
            key={tab.key}
            className={`ws-subnav-tab${isActive ? " is-active" : ""}`}
            to={tab.to}
            prefetch="intent"
            aria-current={isExact ? "page" : isActive ? "true" : undefined}
          >
            {tab.label}
            {typeof tab.count === "number" && tab.count > 0 && (
              <span className="ws-subnav-count">{tab.count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
