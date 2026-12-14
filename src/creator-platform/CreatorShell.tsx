import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useSyncStickyHeight } from "../app/stickyMeasure";
import { AmityWidgetHost } from "../amity/AmityWidget";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/unread";
import { FoundryHeader } from "../app/FoundryHeader";
import { HeaderAccount, HeaderDrawerAccount } from "../app/HeaderAccount";
import { useApp, usePerson, useWorkspaceSummary } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { TheaterModeButton, useShellRail } from "../components/shell";
import { alloyPath } from "../domain/origins";
import { brandedTitle, foundryPageLabel } from "../domain/page-title";
import { BUILD_TOGETHER_ENABLED } from "./featureFlags";
import "./creator-platform.css";

export type CreatorSurfaceKey =
  | "hub"
  | "live"
  | "build-together"
  | "showdowns"
  | "series"
  | "sprints";

export type CreatorRegister = "theater" | "editorial" | "series";

const NAV_ITEMS: { key: CreatorSurfaceKey; label: string; to: string }[] = [
  { key: "hub", label: "Watch", to: "/creator" },
  { key: "live", label: "Code with Me", to: "/live" },
  { key: "showdowns", label: "Showdowns", to: "/showdowns" },
  { key: "build-together", label: "Build Together", to: "/build-together" },
  { key: "series", label: "Weekly episodes", to: "/series" },
  { key: "sprints", label: "Micro-Sprints", to: "/sprints" },
];

const VISIBLE_NAV_ITEMS = NAV_ITEMS.filter(
  (item) => item.key !== "build-together" || BUILD_TOGETHER_ENABLED
);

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
  const { account, mfaChallenge, application } = useApp();
  const me = usePerson();
  const { workspace } = useWorkspaceSummary();
  const alloyUnread = useAlloyUnread();
  const alloyUnreadError = useAlloyUnreadError();
  const location = useLocation();
  const { theater } = useShellRail();
  const mainRef = useRef<HTMLElement>(null);
  const subnavRef = useRef<HTMLDivElement>(null);
  const resolveCpShell = useCallback((el: HTMLElement) => el.closest<HTMLElement>(".cp-shell"), []);
  useSyncStickyHeight(subnavRef, "--cp-subnav-height", resolveCpShell);
  const pageLabel = foundryPageLabel(location.pathname, location.search);

  useLayoutEffect(() => {
    const mainEl = mainRef.current;
    let applied: string | undefined;
    let frame = 0;
    const syncTitle = () => {
      const heading = mainEl?.querySelector("h1")?.textContent?.trim();
      const label = heading || pageLabel;
      if (label === applied) return;
      applied = label;
      (
        window as Window & {
          applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
        }
      ).applyApplicationBranding?.(location.pathname, document, brandedTitle(label));
    };
    syncTitle();
    if (!mainEl) return;
    const observer = new MutationObserver(() => {
      if (document.visibilityState === "hidden") return syncTitle();
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        syncTitle();
      });
    });
    observer.observe(mainEl, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [location.pathname, location.search, pageLabel]);

  const signedIn = Boolean(me) && !mfaChallenge;
  const hasRailSession = (Boolean(account) || Boolean(me)) && !mfaChallenge;

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {application === "foundry" && signedIn && <AmityWidgetHost surface="foundry" />}
      <FoundryHeader
        pathname={location.pathname}
        signedIn={signedIn}
        home={hasRailSession ? "/workspace" : "/"}
        coldLanding={false}
        alloy={alloyPath("/alloy")}
        unread={alloyUnread}
        unreadError={alloyUnreadError}
        account={<HeaderAccount />}
        drawerAccount={<HeaderDrawerAccount />}
        workspace={workspace}
        desktopRail={true}
        phoneNav={true}
      />

      <div className="app-content cp-app-content" data-application="foundry">
        <div
          className={`cp-shell cp-register-${register}`}
          data-theater={theater ? "true" : undefined}
          style={accentColor ? ({ "--cp-series-accent": accentColor } as React.CSSProperties) : undefined}
        >
          <div ref={subnavRef} className="cp-subnav" role="region" aria-label="Live & Play formats">
            <div className="cp-subnav-inner">
              <nav className="cp-subnav-tabs" aria-label="Live & Play format tabs">
                {VISIBLE_NAV_ITEMS.map((item) => (
                  <Link
                    key={item.key}
                    to={item.to}
                    className={`cp-subnav-tab ${surface === item.key ? "is-active" : ""}`}
                    aria-current={surface === item.key ? "page" : undefined}
                  >
                    <span>{item.label}</span>
                  </Link>
                ))}
              </nav>

              <div className="cp-subnav-actions">
                <span className="cp-pill cp-pill-dev">In Development</span>
                {rightSlot}
                <TheaterModeButton className="cp-theater-btn" />
              </div>
            </div>
          </div>

          <main id="main" ref={mainRef} className="cp-main">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
