import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { PageHead } from "../components/ui/core";
import "./account-layout.css";

/** Account sections, listed on the workspace desk line under Profile & Account. */
export const accountDestinations = [
  ["/workspace/settings", "Profile & Privacy"],
  ["/workspace/business-card", "Business Card"],
  ["/workspace/account", "Account & Sign-In"],
  ["/workspace/security", "Security"],
  ["/workspace/agreements", "Agreements"],
  ["/workspace/notifications/preferences", "Notification Preferences"],
  ["/workspace/billing", "Billing & Usage"],
  ["/workspace/toolkit", "Creator & Studio Toolkit"],
  ["/workspace/agents", "AI Agents"],
  ["/workspace/publishing", "Portfolio Publishing"]
] as const;

const normalizedPath = (pathname: string) => pathname.replace(/\/+$/, "");

export function isAccountDestination(pathname: string) {
  if (pathname.startsWith("/workspace/portfolio/")) return true;
  return accountDestinations.some(([path]) => path === normalizedPath(pathname));
}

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
