import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { setThemePreference, useTheme } from "../app/theme";
import { Link } from "../components/ApplicationNavigation";
import { PageNotFound } from "../components/PageNotFound";
import { ContentLoading } from "../components/ui";
import { getCreatorPlatformStatus, type CreatorPlatformStatus } from "./api";
import "./creator-platform.css";

export const STEALTH_HUB_PATH = "/_foundry-forge-7x9k";

export type CreatorSurfaceKey =
  | "hub"
  | "live"
  | "build-together"
  | "showdowns"
  | "series"
  | "sprints"
  | "kits";

export type CreatorRegister = "theater" | "editorial" | "series";

const NAV_ITEMS: { key: CreatorSurfaceKey; label: string; to: string }[] = [
  { key: "live", label: "Live", to: "/live" },
  { key: "showdowns", label: "Showdowns", to: "/showdowns" },
  { key: "build-together", label: "Build Together", to: "/build-together" },
  { key: "series", label: "Series", to: "/series" },
  { key: "sprints", label: "Sprints", to: "/sprints" },
  { key: "kits", label: "Kits", to: "/kits" },
];

export function formatMoneyCents(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars.toLocaleString("en-US")}` : `$${dollars.toFixed(2)}`;
}

export function formatCountdownParts(targetIso: string | null, nowMs: number) {
  if (!targetIso) return { expired: true, days: "00", hours: "00", minutes: "00", seconds: "00", mmss: "00:00" };
  const diff = Math.max(0, Date.parse(targetIso) - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const totalMinutes = Math.floor(totalSec / 60);
  return {
    expired: diff <= 0,
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
    mmss: `${String(totalMinutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
  };
}

export function useClockTick(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function CreatorShell({
  surface,
  register = "theater",
  accentColor,
  rightSlot,
  children,
}: {
  surface: CreatorSurfaceKey;
  register?: CreatorRegister;
  accentColor?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { data } = useApp();
  const me = usePerson();
  const theme = useTheme();
  const location = useLocation();
  const [status, setStatus] = useState<CreatorPlatformStatus | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    setChecking(true);
    getCreatorPlatformStatus()
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        if (active) setStatus({ enabled: false, previewAccess: false, accessible: false, surfaces: [] });
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [data.session.profileId]);

  if (checking) {
    return (
      <div className={`cp-shell cp-register-${register}`}>
        <div className="cp-container cp-loading-wrap">
          <ContentLoading variant="page" label="Loading Foundry…" />
        </div>
      </div>
    );
  }

  if (!status?.accessible) {
    return <PageNotFound />;
  }

  const profileHandle = me?.handle;
  const initials = (me?.name || profileHandle || "ME")
    .split(/\s+/)
    .map((part: string) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`cp-shell cp-register-${register}`}
      style={accentColor ? ({ "--cp-series-accent": accentColor } as React.CSSProperties) : undefined}
    >
      {status.previewAccess && !status.enabled && (
        <div className="cp-preview-banner" role="status">
          <span className="cp-preview-dot" aria-hidden="true" />
          <span>
            Preview mode: hidden from public visitors until <code>CREATOR_PLATFORM_ENABLED=true</code>.
          </span>
          <Link to={STEALTH_HUB_PATH} className="cp-preview-link">
            Preview Hub
          </Link>
        </div>
      )}

      <header className="cp-topbar">
        <div className="cp-topbar-inner">
          <div className="cp-brand-group">
            <Link to={status.enabled ? "/live" : STEALTH_HUB_PATH} className="cp-brand">
              <span className="cp-brand-mark" aria-hidden="true">
                F
              </span>
              <span className="cp-brand-name">FOUNDRY</span>
            </Link>
            <nav className="cp-nav" aria-label="Foundry Creator Platform">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  className={`cp-nav-link ${surface === item.key ? "is-active" : ""}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="cp-topbar-actions">
            {rightSlot}
            <button
              type="button"
              className="cp-btn cp-btn-ghost cp-btn-sm"
              onClick={() => setThemePreference(theme.value === 1 ? "light" : "dark")}
              aria-label={`Switch to ${theme.value === 1 ? "light" : "dark"} theme`}
            >
              {theme.value === 1 ? "Light" : "Dark"}
            </button>
            <Link to="/workspace" className="cp-btn cp-btn-ghost cp-btn-sm">
              Workspace
            </Link>
            {data.session.profileId ? (
              <Link to="/workspace/settings" className="cp-avatar-pill" title={profileHandle ? `@${profileHandle}` : "Account"}>
                {initials}
              </Link>
            ) : (
              <Link
                to={`/sign-in?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`}
                className="cp-btn cp-btn-primary cp-btn-sm"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="cp-main">{children}</main>
    </div>
  );
}
