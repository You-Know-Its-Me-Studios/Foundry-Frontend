import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { authClient } from "../services/api";
import { ErrorBox } from "../components/ui/errors";
import "./onboarding.css";
import { safeAuthenticationDestination } from "../domain/authentication";
import { authenticationPath, onboardingPath, setupReturnDestination } from "../domain/application";
import { currentApplication } from "../services/application";
import { alloyPath } from "../domain/origins";
import { AlloyMark, AlloyWordmarkText } from "../alloy/AlloyBrand";
import { RootFlag } from "../app/rootFlags";

const permitted = new Set([
  "/onboarding",
  "/alloy/onboarding",
  "/sign-in",
  "/sign-in/mfa",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/terms",
  "/privacy",
  "/guidelines",
  "/commercial-access-agreement",
  "/marketplace-seller-agreement",
  "/marketplace/seller-agreement"
]);

const permittedPrefixes = [
  "/projects",
  "/people",
  "/marketplace",
  "/learning",
  "/blog",
  "/help",
  "/pricing",
  "/about"
];

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { account, application } = useApp(),
    location = useLocation();
  const path = location.pathname.replace(/\/+$/, "") || "/";
  // Layout and AlloyContent keep their frames mounted while guarding private
  // outlets during bootstrap. Never block first-180s starter lanes (browsing
  // roles/projects or drafting a private project) behind the multi-step wizard.
  const isStarterLane =
    application === "foundry" &&
    (path === "/" || permittedPrefixes.some(prefix => path === prefix || path.startsWith(`${prefix}/`)));
  if (
    account?.onboardingRequired &&
    !isStarterLane &&
    !permitted.has(path)
  )
    return (
      <Navigate
        replace
        to={onboardingPath(
          application,
          safeAuthenticationDestination(
            location.pathname + location.search + location.hash,
            application
          )
        )}
      />
    );
  return children;
}

export function OnboardingShell({ children }: { children: ReactNode }) {
  const { refresh, data } = useApp(),
    navigate = useNavigate(),
    location = useLocation();
  const [pending, setPending] = useState(false),
    [error, setError] = useState<Error>();
  const application = currentApplication(),
    setupPath = application === "alloy" ? alloyPath("/alloy/onboarding") : "/onboarding";
  const setupReturn =
    setupReturnDestination(location.state, application, data.session.profileId) || setupPath;
  const logout = async () => {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      await authClient.logout();
      await refresh();
      navigate(authenticationPath("/sign-in", application), { replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("Sign out could not be completed. Try again.")
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="setup-shell alloy-setup-shell">
      <RootFlag name="alloySurface" />
      <a className="skip-link" href="#main">
        Skip to Content
      </a>
      <header className="setup-shell-header">
        <span className="brand" aria-label="Alloy">
          <AlloyMark decorative />
          <span>
            <AlloyWordmarkText decorative />
          </span>
        </span>
        <div className="actions">
          <button className="button subtle" disabled={pending} onClick={() => void logout()}>
            {pending ? "Signing Out…" : "Sign Out"}
          </button>
        </div>
      </header>
      <main id="main">
        <ErrorBox error={error} />
        {location.pathname !== setupPath && (
          <div className="container">
            <Link className="text-link" to={setupReturn}>
              Back to Account Setup
            </Link>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
