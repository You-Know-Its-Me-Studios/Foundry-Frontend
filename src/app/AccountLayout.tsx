import { useEffect, useRef, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageHead } from "../components/ui/core";
import "./account-layout.css";

/** Core Settings destinations rendered in the permanent in-page Settings bar (never mutating the left rail). */
export const settingsDestinations = [
  ["/workspace/settings", "Profile & Privacy"],
  ["/workspace/account", "Account & Sign-In"],
  ["/workspace/security", "Security"],
  ["/workspace/billing", "Billing & Plans"],
  ["/workspace/notifications/preferences", "Notifications"],
  ["/workspace/agents", "Developers & AI"],
  ["/workspace/agreements", "Agreements"]
] as const;

/** All account/presence destinations sharing the AccountLayout frame. */
export const accountDestinations = [
  ...settingsDestinations,
  ["/workspace/publishing", "Portfolio Publishing"],
  ["/workspace/business-card", "Business Card"],
  ["/workspace/link-hub", "Link-in-Bio"],
  ["/workspace/proposals", "Leads & Proposals"]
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

export function AccountLayout() {
  const { pathname } = useLocation();
  const current = normalizedPath(pathname);
  const showSettingsNav = isSettingsDestination(current);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>(".account-settings-tab.is-active");
    active?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [current]);
  return (
    <div className="account-workspace">
      {showSettingsNav && (
        <nav ref={navRef} className="account-settings-nav" aria-label="Account settings">
          {settingsDestinations.map(([to, label]) => (
            <Link
              key={to}
              to={to}
              prefetch="intent"
              className={`account-settings-tab${current === to ? " is-active" : ""}`}
              aria-current={current === to ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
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
