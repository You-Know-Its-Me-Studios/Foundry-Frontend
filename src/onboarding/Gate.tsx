import { useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../app/state";
import { authClient, isLocalMockMode } from "../services/api";
import { ErrorBox, Pending } from "../components/ui";
import { safeAuthenticationDestination } from "../domain/authentication";

const permitted = new Set(["/onboarding", "/sign-in", "/sign-in/mfa", "/register", "/verify-email", "/forgot-password", "/reset-password", "/terms", "/privacy", "/guidelines", "/marketplace/seller-agreement"]);

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { account, appLoading, loadError, refresh } = useApp(), location = useLocation();
  const path = location.pathname.replace(/\/+$/, "") || "/";
  if (!isLocalMockMode && appLoading && (/^\/(?:workspace|manage|moderation|administration|alloy)(?:\/|$)/.test(path) || path === "/projects/new" || /^\/projects\/[^/]+\/edit$/.test(path))) return <main className="container section"><Pending label="Loading Account…" /><ErrorBox error={loadError} />{loadError && <button className="button" onClick={() => void refresh()}>Retry</button>}</main>;
  if (account?.onboardingRequired && !permitted.has(path)) return <Navigate replace to={`/onboarding?next=${encodeURIComponent(safeAuthenticationDestination(location.pathname + location.search + location.hash))}`} />;
  return children;
}

export function OnboardingShell({ children }: { children: ReactNode }) {
  const { refresh } = useApp(), navigate = useNavigate(), location = useLocation();
  const [pending, setPending] = useState(false), [error, setError] = useState<Error>();
  const logout = async () => {
    if (pending) return;
    setPending(true); setError(undefined);
    try { await authClient.logout(); await refresh(); navigate("/sign-in", { replace: true }); }
    catch (cause) { setError(cause instanceof Error ? cause : new Error("Sign out could not be completed. Try again.")); }
    finally { setPending(false); }
  };
  return <div className="setup-shell">
    <a className="skip-link" href="#main">Skip to Content</a>
    <header className="setup-shell-header"><span className="brand"><img src="/media/foundry-mark.webp?v=amber" alt="" /><span>foundry</span></span><button className="button subtle" disabled={pending} onClick={() => void logout()}>{pending ? "Signing Out…" : "Sign Out"}</button></header>
    <main id="main"><ErrorBox error={error} />{location.pathname !== "/onboarding" && <div className="container"><Link className="text-link" to="/onboarding">Back to Account Setup</Link></div>}{children}</main>
  </div>;
}
