import { useEffect, useState } from "react";
import { request } from "../services/api";

export type MaintenanceLevel = "info" | "warning" | "critical";
export type PlatformState = {
  maintenance: { active: boolean; message: string; level: MaintenanceLevel };
  registrationOpen: boolean;
  /** Feature keys enabled for the current viewer. */
  features: string[];
};

export const PLATFORM_STATE_REFRESH_MS = 5 * 60 * 1000;
/** First retry after a failed read while nothing is known yet; doubles up to the refresh interval. */
export const PLATFORM_STATE_RETRY_MS = 2000;

let current: PlatformState | null = null;
let inflight: Promise<void> | null = null;
let generation = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let failures = 0;
let previewBound = false;
const listeners = new Set<(state: PlatformState | null) => void>();

function onPreviewChanged() {
  if (listeners.size) void refreshPlatformState(true);
}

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
export function refreshPlatformState(force = false): Promise<void> {
  if (inflight && !force) return inflight;
  const run = ++generation;
  const pending = request<PlatformState>("/platform/state")
    .then(value => {
      if (run !== generation || !valid(value)) return;
      current = value;
      failures = 0;
      for (const listener of listeners) listener(current);
    })
    .catch(() => undefined)
    .finally(() => {
      if (inflight === pending) inflight = null;
      scheduleRetry();
    });
  inflight = pending;
  return pending;
}

/** Public platform state (`GET /platform/state`), shared and refreshed every 5 minutes. */
export function usePlatformState(): PlatformState | null {
  const [state, setState] = useState<PlatformState | null>(current);
  useEffect(() => {
    listeners.add(setState);
    if (!previewBound && typeof window !== "undefined") {
      previewBound = true;
      window.addEventListener("foundry:preview-changed", onPreviewChanged);
    }
    if (!current) void refreshPlatformState();
    if (!timer) {
      timer = setInterval(() => {
        if (typeof document === "undefined" || !document.hidden) void refreshPlatformState();
      }, PLATFORM_STATE_REFRESH_MS);
    }
    return () => {
      listeners.delete(setState);
      if (!listeners.size && previewBound && typeof window !== "undefined") {
        previewBound = false;
        window.removeEventListener("foundry:preview-changed", onPreviewChanged);
      }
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

/** Partner tools (Learning › Tools) stay off until this flag is turned on in the local Admin app. */
export const PARTNER_TOOLS_FEATURE = "partner-tools";

/** Creator Partnerships stay out of the site until this flag is turned on in the local Admin app. */
export const CREATOR_PARTNERSHIPS_FEATURE = "creator-partnerships";

/** Whether a feature flag is enabled for the current viewer. */
export function useFeature(key: string): boolean {
  return !!usePlatformState()?.features.includes(key);
}
