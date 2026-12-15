import { useEffect, useState } from "react";
import type {
  EpisodicEpisode,
  EpisodicSeries,
  EpisodicSeriesDetail,
  EpisodicSeriesSummary,
  EpisodicSeriesTrackItem,
} from "../api";

export type SeriesLifecycle = "airing" | "premiering" | "complete";
export type SeriesStatusFilter = "all" | SeriesLifecycle;
export type VerdictFilter = "all" | "holding" | "confirmed" | "sunk";
export type MobileDetailTab = "episodes" | "theories" | "poll";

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

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CR";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function deriveSeriesStatus(s: EpisodicSeriesSummary): SeriesLifecycle {
  const latestSeason = s.seasons[s.seasons.length - 1];
  if (s.airedEpisodeCount === 0) return "premiering";
  if (
    latestSeason?.status === "completed" ||
    (s.totalEpisodeCount > 0 && s.airedEpisodeCount >= s.totalEpisodeCount && !s.nextEpisode)
  ) {
    return "complete";
  }
  return "airing";
}

export function deriveDetailStatus(detail: EpisodicSeriesDetail): SeriesLifecycle {
  const airedCount = detail.episodes.filter((e) => e.status === "aired").length;
  const latestSeason = detail.series.seasons[detail.series.seasons.length - 1];
  if (airedCount === 0) return "premiering";
  if (
    latestSeason?.status === "completed" ||
    (detail.episodes.length > 0 && airedCount >= detail.episodes.length && !detail.nextEpisode)
  ) {
    return "complete";
  }
  return "airing";
}

export function formatCompactDelta(targetIso: string | null | undefined, nowMs: number): string {
  if (!targetIso) return "";
  const diff = Date.parse(targetIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Soon";
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 10) return `${days}d`;
  if (days >= 1) return `${days}d ${hours}h`;
  if (hours >= 1) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

export function formatDetailedDelta(targetIso: string | null | undefined, nowMs: number): string {
  if (!targetIso) return "";
  const diff = Date.parse(targetIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Soon";
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 7) return `in ${days} days`;
  if (days >= 1) return `${days}d ${hours}h ${mins}m`;
  if (hours >= 1) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

export function formatDropDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatDropDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const datePart = dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timePart = dt.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
}

export function formatShortMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
}

export function formatShortWeekdayMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
}

export function buildFallbackTrack(s: EpisodicSeriesSummary): EpisodicSeriesTrackItem[] {
  if (s.episodeTrack && s.episodeTrack.length > 0) return s.episodeTrack;
  const count = Math.max(s.totalEpisodeCount, s.airedEpisodeCount);
  if (count <= 0) return [];
  const completedCount = s.viewerCompletedCount ?? 0;
  return Array.from({ length: count }, (_, idx) => ({
    id: `${s.id}_ep_${idx + 1}`,
    seasonNumber: 1,
    episodeNumber: idx + 1,
    status: idx < s.airedEpisodeCount ? "aired" : "scheduled",
    airsAt: s.updatedAt,
    completed: idx < completedCount,
  }));
}

export function getViewerProgressCopy(
  airedCount: number,
  completedCount: number,
  highestCompletedEp: number,
  status: SeriesLifecycle,
): { label: string; tone: "done" | "active" | "muted" } {
  if (airedCount === 0) return { label: "Not started", tone: "muted" };
  if (status === "complete" && completedCount >= airedCount) {
    return { label: "Season finished", tone: "done" };
  }
  if (completedCount >= airedCount) {
    return { label: "Caught up", tone: "done" };
  }
  if (highestCompletedEp > 0) {
    return { label: `Through Ep ${highestCompletedEp}`, tone: "active" };
  }
  return { label: "Not started", tone: "muted" };
}

export function resolvePlayHref(ep: EpisodicEpisode, series: EpisodicSeries): string | null {
  if (ep.playUrl) return ep.playUrl;
  if (series.glintGameSlug) return `/play/${encodeURIComponent(series.glintGameSlug)}`;
  return null;
}
