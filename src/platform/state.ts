import { useEffect, useState } from "react";
import { isLocalMockMode, request } from "../services/api";

export type MaintenanceLevel = "info" | "warning" | "critical";
export type PlatformState = {
  maintenance: { active: boolean; message: string; level: MaintenanceLevel };
  registrationOpen: boolean;
  creatorApplicationsOpen: boolean;
  /** Feature keys enabled for the current viewer. */
  features: string[];
};

export const PLATFORM_STATE_REFRESH_MS = 5 * 60 * 1000;

let current: PlatformState | null = null;
let inflight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<(state: PlatformState | null) => void>();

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
  if (isLocalMockMode) return Promise.resolve();
  if (inflight) return inflight;
  inflight = request<PlatformState>("/platform/state")
    .then(value => {
      if (!valid(value)) return;
      current = value;
      for (const listener of listeners) listener(current);
    })
    .catch(() => undefined)
    .finally(() => {
      inflight = null;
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
    };
  }, []);
  return state;
}

/** Whether a feature flag is enabled for the current viewer. */
export function useFeature(key: string): boolean {
  return !!usePlatformState()?.features.includes(key);
}
