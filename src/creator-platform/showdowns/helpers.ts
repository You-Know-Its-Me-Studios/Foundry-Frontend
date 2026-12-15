import { useEffect, useState } from "react";
import type { CreatorShowdown, ShowdownBuilder } from "../api";

export const ALL_STATION_SLOTS: readonly (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
export const STATION_ACCENTS = ["#fcc800", "#fc5810", "#22c55e", "#38bdf8"] as const;
export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

export type DirectoryFilter = "all" | "live" | "voting" | "scheduled" | "completed";
export type ArenaRailTab = "chat" | "vote" | "lineup";

export interface StationSlotEntry {
  slot: 1 | 2 | 3 | 4;
  builder: ShowdownBuilder | null;
}

export interface HmsClock {
  expired: boolean;
  hms: string;
  compact: string;
  mmss: string;
}

export interface ElapsedMatch {
  elapsedLabel: string;
  remainingLabel: string;
  totalLabel: string;
  progressPct: number;
  overtime: boolean;
}

export interface BuilderDraft {
  name: string;
  handle: string;
  engine: string;
  engineOther: string;
  ai: string;
  aiOther: string;
}

export const emptyBuilderDraft = (): BuilderDraft => ({
  name: "",
  handle: "",
  engine: "",
  engineOther: "",
  ai: "",
  aiOther: "",
});

export function useConditionalClockTick(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [active, intervalMs]);
  return now;
}

export function handleFromName(name: string, fallback: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return clean.length >= 2 ? clean : fallback;
}

export function builderInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function formatHmsClock(targetIso: string | null, nowMs: number): HmsClock {
  if (!targetIso) {
    return { expired: true, hms: "00:00:00", compact: "00:00", mmss: "00:00" };
  }
  const diff = Math.max(0, Date.parse(targetIso) - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const totalMinutes = Math.floor(totalSec / 60);
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return {
    expired: diff <= 0,
    hms: `${hh}:${mm}:${ss}`,
    compact: hours > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`,
    mmss: `${String(totalMinutes).padStart(2, "0")}:${ss}`,
  };
}

export function formatElapsedMatch(
  startedAt: string | null,
  endsAt: string | null,
  durationMinutes: number,
  nowMs: number,
): ElapsedMatch {
  const totalSec = Math.max(60, durationMinutes * 60);
  const totalLabel = `${String(durationMinutes).padStart(2, "0")}:00`;
  let elapsedSec = 0;
  let remainingSec = totalSec;

  if (endsAt && Number.isFinite(Date.parse(endsAt))) {
    remainingSec = Math.max(0, Math.floor((Date.parse(endsAt) - nowMs) / 1000));
    elapsedSec = Math.max(0, Math.min(totalSec, totalSec - remainingSec));
  } else if (startedAt && Number.isFinite(Date.parse(startedAt))) {
    const rawElapsed = Math.floor((nowMs - Date.parse(startedAt)) / 1000);
    elapsedSec = Math.max(0, Math.min(totalSec, rawElapsed));
    remainingSec = Math.max(0, totalSec - elapsedSec);
  }

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const remMins = Math.floor(remainingSec / 60);
  const remSecs = remainingSec % 60;
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));
  return {
    elapsedLabel: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    remainingLabel: `${String(remMins).padStart(2, "0")}:${String(remSecs).padStart(2, "0")}`,
    totalLabel,
    progressPct,
    overtime: Boolean(endsAt) && remainingSec === 0,
  };
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
}

export function formatScheduledBadge(iso: string | null) {
  if (!iso) {
    return { weekday: "SOON", day: "TBD", month: "", timeUtc: "TIME TBD" };
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { weekday: "SOON", day: "TBD", month: "", timeUtc: "TIME TBD" };
  }
  const weekday = date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toUpperCase();
  const day = String(date.getUTCDate());
  const month = date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return { weekday, day, month, timeUtc: `${hh}:${mm} UTC` };
}

export function activeBuildersFor(sd: CreatorShowdown): ShowdownBuilder[] {
  return sd.builders.filter((b) => b.inviteStatus !== "declined").sort((a, b) => a.slot - b.slot);
}

export function openSlotsFor(sd: CreatorShowdown): (1 | 2 | 3 | 4)[] {
  if (sd.status !== "scheduled") return [];
  if (Array.isArray(sd.openSlots)) return sd.openSlots;
  const occupied = new Set(activeBuildersFor(sd).map((b) => b.slot));
  return ALL_STATION_SLOTS.filter((slot) => !occupied.has(slot));
}

export function stationSlotsFor(sd: CreatorShowdown): StationSlotEntry[] {
  const active = activeBuildersFor(sd);
  if (sd.status !== "scheduled") {
    return active.map((builder) => ({ slot: builder.slot, builder }));
  }
  const bySlot = new Map(active.map((b) => [b.slot, b]));
  return ALL_STATION_SLOTS.map((slot) => ({ slot, builder: bySlot.get(slot) ?? null }));
}

export function playheadAlignClass(progressPct: number): string {
  if (progressPct <= 10) return "is-align-left";
  if (progressPct >= 90) return "is-align-right";
  return "";
}

export function beatPositionPct(minuteMark: number, durationMinutes: number): number {
  if (durationMinutes <= 0) return 50;
  const elapsedAtMark = Math.max(0, Math.min(durationMinutes, durationMinutes - minuteMark));
  return Math.round((elapsedAtMark / durationMinutes) * 100);
}

export function stationPlaybackSrc(b: ShowdownBuilder): string | null {
  if (b.liveStatus === "live" && b.livePlaybackUrl) return b.livePlaybackUrl;
  if (b.replayPlaybackUrl) return b.replayPlaybackUrl;
  return null;
}

export function stationStatusLabel(b: ShowdownBuilder, sd: CreatorShowdown | null): string {
  if (sd?.winnerSlot === b.slot && sd.status === "completed") return "WINNER";
  if (b.inviteStatus === "invited") return "INVITED";
  if (b.inviteStatus === "declined") return "DECLINED";
  if (b.liveStatus === "live") return "LIVE";
  if (b.liveStatus === "reconnecting") return "RECONNECTING";
  if (b.replayPlaybackUrl) return "REPLAY";
  return "OFFLINE";
}
