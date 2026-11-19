import { useEffect, useRef, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { CaretDown } from "@phosphor-icons/react";
import { PageHead } from "../components/ui";
import { shouldDismissOnEscape } from "./keyboardShortcuts";
import "./account-layout.css";

const foundryDestinations = [
  ["/workspace/settings", "Profile & Privacy"],
  ["/workspace/business-card", "Business Card"],
  ["/workspace/account", "Account & Sign-In"],
  ["/workspace/security", "Security"],
  ["/workspace/agreements", "Agreements"],
  ["/workspace/notifications/preferences", "Notification Preferences"],
  ["/workspace/billing", "Billing & Project Bids"],
  ["/workspace/publishing", "Portfolio Publishing"]
] as const;

const normalizedPath = (pathname: string) => pathname.replace(/\/+$/, "");

export function isAccountDestination(pathname: string) {
  if (pathname.startsWith("/workspace/portfolio/")) return true;
  return foundryDestinations.some(([path]) => path === normalizedPath(pathname));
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
  const { pathname } = useLocation();
  const destinations = foundryDestinations;
  const chooser = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (chooser.current) chooser.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (chooser.current?.open && !chooser.current.contains(event.target as Node))
        chooser.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (chooser.current?.open && shouldDismissOnEscape(event, chooser.current)) {
        event.preventDefault();
        chooser.current.open = false;
        chooser.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const current = pathname.startsWith("/workspace/portfolio/")
    ? "/workspace/publishing"
    : normalizedPath(pathname);
  return (
    <section className={`account-page ${className}`}>
      <details className="account-section-chooser" ref={chooser} data-shortcut-boundary>
        <summary>
          Profile & Account
          <CaretDown size={20} aria-hidden="true" />
        </summary>
        <nav aria-label="Account Sections">
          {destinations.map(([href, label]) => (
            <Link
              key={href}
              to={href}
              className={current === href ? "active" : undefined}
              aria-current={current === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
          <Link to="/workspace">Return to Workspace</Link>
        </nav>
      </details>
      <nav className="account-section-navigation" aria-label="Profile and Account">
        {destinations.map(([href, label]) => (
          <Link
            key={href}
            to={href}
            className={current === href ? "active" : undefined}
            aria-current={current === href ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <PageHead title={title} body={body} actions={actions} variant="operational" />
      <div className="account-page-content">{children}</div>
      {footer && <footer className="account-page-footer">{footer}</footer>}
    </section>
  );
}
