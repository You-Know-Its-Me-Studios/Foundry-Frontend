import { useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../app/state";
import { authClient, isLocalMockMode } from "../services/api";
import { ErrorBox, Pending } from "../components/ui";
import { safeAuthenticationDestination } from "../domain/authentication";
import { authenticationPath, onboardingPath } from "../domain/application";
import { currentApplication } from "../services/application";

const permitted = new Set(["/onboarding", "/alloy/onboarding", "/sign-in", "/sign-in/mfa", "/register", "/verify-email", "/forgot-password", "/reset-password", "/terms", "/privacy", "/guidelines", "/marketplace/seller-agreement"]);

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { account, application, appLoading, loadError, refresh } = useApp(), location = useLocation();
  const path = location.pathname.replace(/\/+$/, "") || "/";
  if (!isLocalMockMode && appLoading && (/^\/(?:workspace|manage|moderation|administration|alloy)(?:\/|$)/.test(path) || path === "/projects/new" || /^\/projects\/[^/]+\/edit$/.test(path))) return <main className="container section"><Pending label="Loading Account…" /><ErrorBox error={loadError} />{loadError && <button className="button" onClick={() => void refresh()}>Retry</button>}</main>;
  if (account?.onboardingRequired && !permitted.has(path)) return <Navigate replace to={onboardingPath(application, safeAuthenticationDestination(location.pathname + location.search + location.hash, application))} />;
  return children;
}

export function OnboardingShell({ children }: { children: ReactNode }) {
  const { refresh } = useApp(), navigate = useNavigate(), location = useLocation();
  const [pending, setPending] = useState(false), [error, setError] = useState<Error>();
  const application = currentApplication(), setupPath = application === "alloy" ? "/alloy/onboarding" : "/onboarding";
  const logout = async (both = false) => {
    if (pending) return;
    setPending(true); setError(undefined);
    try { await (both ? authClient.logoutAll() : authClient.logout()); await refresh(); navigate(authenticationPath("/sign-in", application), { replace: true }); }
    catch (cause) { setError(cause instanceof Error ? cause : new Error("Sign out could not be completed. Try again.")); }
    finally { setPending(false); }
  };
  return <div className="setup-shell">
    <a className="skip-link" href="#main">Skip to Content</a>
    <header className="setup-shell-header"><span className="brand"><img src={application === "alloy" ? "/media/alloy-emblem.svg?v=amber" : "/media/foundry-mark.webp?v=amber"} alt="" /><span>{application === "alloy" ? "Alloy" : "foundry"}</span></span><div className="actions"><button className="button subtle" disabled={pending} onClick={() => void logout()}>{pending ? "Signing Out…" : "Sign Out"}</button><button className="text-link" disabled={pending} onClick={() => void logout(true)}>Sign Out of Both Apps</button></div></header>
    <main id="main"><ErrorBox error={error} />{location.pathname !== setupPath && <div className="container"><Link className="text-link" to={setupPath}>Back to Account Setup</Link></div>}{children}</main>
  </div>;
}
