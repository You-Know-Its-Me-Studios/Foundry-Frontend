import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { PageHead } from "../components/ui/core";
import "./account-layout.css";

/** Core Account Administration destinations consolidated inside UnifiedSettingsPage. */
export const settingsDestinations = [
  ["/workspace/account", "Account & Sign-In"],
  ["/workspace/settings", "Settings"],
  ["/workspace/privacy", "Privacy & Agreements"],
  ["/workspace/security", "Security"],
  ["/workspace/billing", "Billing & Plans"],
  ["/workspace/notifications/preferences", "Notifications"],
  ["/workspace/agents", "AI Agents & MCP"],
  ["/workspace/agreements", "Agreements"]
] as const;

/** All account and Profile & Links destinations sharing the AccountLayout frame. */
export const accountDestinations = [
  ...settingsDestinations,
  ["/workspace/profile", "Profile & Resume"],
  ["/workspace/publishing", "Portfolio"],
  ["/business-card", "Business Card"],
  ["/workspace/link-hub", "Link-in-Bio"]
] as const;

const normalizedPath = (pathname: string) => pathname.replace(/\/+$/, "");

export function isSettingsDestination(pathname: string) {
  const path = normalizedPath(pathname);
  return settingsDestinations.some(([target]) => target === path);
}

export function isAccountDestination(pathname: string) {
  if (pathname.startsWith("/workspace/portfolio/")) return true;
  return accountDestinations.some(([path]) => path === normalizedPath(pathname));
}

/** Clean account frame without any horizontal tab bar; UnifiedSettingsPage owns its sticky
 * inner left anchor rail for single-scroll section navigation. */
export function AccountLayout() {
  return (
    <div className="account-workspace">
      <Outlet />
    </div>
  );
}

export function AccountPage({
  title,
  body,
  actions,
  children,
  footer,
  className = ""
}: {
  title: string;
  body?: string;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`account-page ${className}`}>
      <PageHead title={title} body={body} actions={actions} variant="operational" />
      <div className="account-page-content">{children}</div>
      {footer && <footer className="account-page-footer">{footer}</footer>}
    </section>
  );
}
