import { Outlet, useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { canonicalDestination } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { Suspense } from "react";
import { ContentLoading, ErrorBox } from "../components/ui";
import { PageLoadingScope } from "../components/loading/Loaders";
import "./prelaunch.css";
const sections = [
  ["/administration", "Business Activity"],
  ["/administration?tab=orders", "Orders & Refunds"],
  ["/administration?tab=credits", "Project Bids"],
  ["/administration?tab=inventory", "Inventory"],
  ["/administration?tab=campaigns", "Campaigns"],
  ["/administration?tab=sponsorships", "Sponsorships"],
  ["/administration?tab=reports", "Reports"],
  ["/administration?tab=resources", "Content"],
  ["/administration/marketplace", "Marketplace & Sellers"],
  ["/administration/moderation", "Moderation"],
  ["/administration/status", "Service Status"],
  ["/administration?tab=audit", "Audit History"]
];
export function AdministrationNavigation() {
  const location = useLocation();
  return (
    <nav className="admin-navigation" aria-label="Administration">
      {sections.map(([to, text]) => {
        const target = new URL(canonicalDestination(to), window.location.origin),
          root = ["/", "/administration"].includes(target.pathname),
          selected =
            (location.pathname === target.pathname ||
              (!root && location.pathname.startsWith(target.pathname + "/"))) &&
            (!root ||
              (new URLSearchParams(location.search).get("tab") || "overview") ===
                (target.searchParams.get("tab") || "overview"));
        return (
          <Link key={to} to={to} aria-current={selected ? "page" : undefined}>
            {text}
          </Link>
        );
      })}
    </nav>
  );
}
export function AdminShell() {
  const { account, appLoading, loadError, refresh } = useApp(),
    location = useLocation();
  const next = `/administration${location.pathname === "/" ? "" : location.pathname}${location.search}${location.hash}`;
  return (
    <div className="admin-application">
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/administration" className="wordmark">
            Foundry Administration
          </Link>
          <nav className="actions" aria-label="Applications">
            <a href="https://joinfoundry.xyz">Foundry</a>
            <a href="https://alloy.joinfoundry.xyz">Alloy</a>
            <a href="https://status.joinfoundry.xyz">Public Status</a>
          </nav>
        </div>
      </header>
      <div className="admin-application-layout">
        <AdministrationNavigation />
        <main id="main-content" className="admin-main">
          <PageLoadingScope resetKey={location.pathname} label="Loading Administration…">
            {appLoading ? (
              <ContentLoading variant="page" label="Loading Administration…" />
            ) : loadError ? (
              <ErrorBox error={loadError} retry={() => void refresh()} />
            ) : !account ? (
              <section className="panel">
                <h1>Sign In to Administration</h1>
                <p>Use your administrator account and authenticator.</p>
                <Link className="button" to={authenticationPath("/sign-in", "foundry", next)}>
                  Sign In
                </Link>
              </section>
            ) : !account.administrator ? (
              <section className="panel">
                <h1>Administrator Access Required</h1>
                <p>
                  This area requires an administrator account and current authenticator
                  verification.
                </p>
                <Link className="button subtle" to="https://joinfoundry.xyz/workspace/security">
                  Account Security
                </Link>
                <button className="button subtle" onClick={() => void refresh()}>
                  Refresh Access
                </button>
              </section>
            ) : (
              <Suspense
                fallback={<ContentLoading variant="page" label="Loading Administration…" />}
              >
                <Outlet />
              </Suspense>
            )}
          </PageLoadingScope>
        </main>
      </div>
    </div>
  );
}
export function AdminAuthShell() {
  return (
    <main className="admin-auth">
      <a href="https://admin.joinfoundry.xyz">Foundry Administration</a>
      <Suspense fallback={<ContentLoading variant="page" label="Opening account…" />}>
        <Outlet />
      </Suspense>
    </main>
  );
}
