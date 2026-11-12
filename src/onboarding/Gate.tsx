import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  Link,
  Navigate,
  useNavigate,
} from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { authClient } from "../services/api";
import { ErrorBox } from "../components/ui";
import { safeAuthenticationDestination } from "../domain/authentication";
import {
  authenticationPath,
  onboardingPath,
  setupReturnDestination,
} from "../domain/application";
import { currentApplication } from "../services/application";
import { alloyPath } from "../domain/origins";
import { InlineLoader, PageLoader } from "../components/loading/Loaders";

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
  "/marketplace/seller-agreement",
]);

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { account, application, appLoading } = useApp(),
    location = useLocation();
  const path = location.pathname.replace(/\/+$/, "") || "/";
  if (appLoading && !permitted.has(path) && /^\/(?:alloy|workspace|manage|moderation|administration)(?:\/|$)/.test(path))
    return <PageLoader label="Loading Account…" />;
  if (
    account?.onboardingRequired &&
    !(application === "foundry" && path === "/") &&
    !permitted.has(path)
  )
    return (
      <Navigate
        replace
        to={onboardingPath(
          application,
          safeAuthenticationDestination(
            location.pathname + location.search + location.hash,
            application,
          ),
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
    setupPath =
      application === "alloy" ? alloyPath("/alloy/onboarding") : "/onboarding";
  const setupReturn =
    setupReturnDestination(
      location.state,
      application,
      data.session.profileId,
    ) || setupPath;
  const logout = async (both = false) => {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      await (both ? authClient.logoutAll() : authClient.logout());
      await refresh();
      navigate(authenticationPath("/sign-in", application), { replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause
          : new Error("Sign out could not be completed. Try again."),
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="setup-shell alloy-setup-shell">
      <a className="skip-link" href="#main">
        Skip to Content
      </a>
      <header className="setup-shell-header">
        <span className="brand">
          <img src="/media/alloy-mark.svg?v=copper" alt="" />
          <span>Alloy</span>
        </span>
        <div className="actions">
          <button
            className="button subtle"
            disabled={pending}
            onClick={() => void logout()}
          >
            {pending ? <InlineLoader label="Signing Out…" /> : "Sign Out"}
          </button>
          <button
            className="text-link"
            disabled={pending}
            onClick={() => void logout(true)}
          >
            Sign Out of Both Apps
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
