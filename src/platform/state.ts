import { useEffect, useState } from "react";
import { request } from "../services/api";
import { isHolidayTheme, type HolidayTheme } from "./holiday";

export type MaintenanceLevel = "info" | "warning" | "critical";
export type PlatformState = {
  maintenance: { active: boolean; message: string; level: MaintenanceLevel };
  registrationOpen: boolean;
  creatorApplicationsOpen: boolean;
  /** The holiday whose decorations are on; absent from older backends. */
  holiday?: { theme: HolidayTheme } | null;
  /** Feature keys enabled for the current viewer. */
  features: string[];
};

export const PLATFORM_STATE_REFRESH_MS = 5 * 60 * 1000;
/** First retry after a failed read while nothing is known yet; doubles up to the refresh interval. */
export const PLATFORM_STATE_RETRY_MS = 2000;

let current: PlatformState | null = null;
let inflight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let failures = 0;
const listeners = new Set<(state: PlatformState | null) => void>();

/** A read cancelled by an application session change (or any failed read) before the first
 * success would otherwise leave notices and decorations unknown until the regular refresh. */
function scheduleRetry() {
  if (current || retry || !listeners.size) return;
  const delay = Math.min(PLATFORM_STATE_REFRESH_MS, PLATFORM_STATE_RETRY_MS * 2 ** failures++);
  retry = setTimeout(() => {
    retry = null;
    if (listeners.size) void refreshPlatformState();
  }, delay);
}

function valid(value: unknown): value is PlatformState {
  const row = value as PlatformState | null;
  return (
    !!row &&
    typeof row === "object" &&
    !!row.maintenance &&
    typeof row.maintenance.active === "boolean" &&
    typeof row.registrationOpen === "boolean" &&
    Array.isArray(row.features)
  );
}

/** Fetch once for every subscriber. Failures keep the last known state. */
export function refreshPlatformState(): Promise<void> {
  if (inflight) return inflight;
  inflight = request<PlatformState>("/platform/state")
    .then(value => {
      if (!valid(value)) return;
      current = value;
      failures = 0;
      for (const listener of listeners) listener(current);
    })
    .catch(() => undefined)
    .finally(() => {
      inflight = null;
      scheduleRetry();
    });
  return inflight;
}

/** Public platform state (`GET /platform/state`), shared and refreshed every 5 minutes. */
export function usePlatformState(): PlatformState | null {
  const [state, setState] = useState<PlatformState | null>(current);
  useEffect(() => {
    listeners.add(setState);
    if (!current) void refreshPlatformState();
    if (!timer) timer = setInterval(() => void refreshPlatformState(), PLATFORM_STATE_REFRESH_MS);
    return () => {
      listeners.delete(setState);
      if (!listeners.size && timer) {
        clearInterval(timer);
        timer = null;
      }
      if (!listeners.size && retry) {
        clearTimeout(retry);
        retry = null;
      }
    };
  }, []);
  return state;
}

/** The holiday whose decorations are on, if any. */
export function useHoliday(): HolidayTheme | null {
  const theme = usePlatformState()?.holiday?.theme;
  return isHolidayTheme(theme) ? theme : null;
}

/** Partner tools (Learning › Tools) stay off until this flag is turned on in the local Admin app. */
export const PARTNER_TOOLS_FEATURE = "partner-tools";

/** Creator Partnerships stay out of the site until this flag is turned on in the local Admin app. */
export const CREATOR_PARTNERSHIPS_FEATURE = "creator-partnerships";

/** Whether a feature flag is enabled for the current viewer. */
export function useFeature(key: string): boolean {
  return !!usePlatformState()?.features.includes(key);
}
