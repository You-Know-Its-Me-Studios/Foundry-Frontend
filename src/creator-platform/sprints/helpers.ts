import { useEffect, useState } from "react";

export type SprintStatusFilter = "all" | "active" | "shipped";
export type VoteRailTab = "today" | "past";
export type MobileSprintTab = "logs" | "vote" | "milestones";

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

export function computeCurrentDay(startsAt: string, durationDays: number, fallbackDay?: number): number {
  if (typeof fallbackDay === "number" && Number.isFinite(fallbackDay)) {
    return Math.max(1, Math.min(durationDays, fallbackDay));
  }
  const elapsed = Math.floor((Date.now() - Date.parse(startsAt)) / 86_400_000) + 1;
  return Math.max(1, Math.min(durationDays, Number.isFinite(elapsed) ? elapsed : 1));
}

export function formatShortShipDelta(targetIso: string | null | undefined, nowMs: number): {
  text: string;
  urgent: boolean;
} {
  if (!targetIso) return { text: "", urgent: false };
  const diff = Date.parse(targetIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return { text: "TODAY", urgent: true };
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 1) return { text: `${days}D ${hours}H`, urgent: false };
  return { text: `${hours}H ${String(mins).padStart(2, "0")}M`, urgent: true };
}

export function formatShortMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
}

export function formatWeekdayMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
}

export function formatLogStamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const datePart = dt
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
  const timePart = dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${datePart} · ${timePart}`;
}

export function formatDayDateShort(startsAt: string, dayNumber: number): string {
  const base = Date.parse(startsAt);
  if (!Number.isFinite(base)) return "";
  const dt = new Date(base + (dayNumber - 1) * 86_400_000);
  return dt
    .toLocaleDateString("en-US", { weekday: "short", day: "numeric" })
    .toUpperCase();
}

export function formatTwoDigit(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}
