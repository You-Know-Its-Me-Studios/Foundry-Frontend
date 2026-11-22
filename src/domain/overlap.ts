import { weeklyOf, type WeeklyCommitment } from "./collaboration";
import type { CompensationKind } from "./models";
import { overlapHours, timezoneOffset, utcWindow, type WorkingWindow } from "./working-time";

/** The hours of one day, in the viewer's time zone, that a working window covers. */
export function coveredHours(window: WorkingWindow, viewerZone: string, date = new Date()) {
  const [start, end] = utcWindow(window, date),
    offset = timezoneOffset(viewerZone, date) / 60;
  const inside = (utc: number) =>
    start < end ? utc >= start && utc < end : utc >= start || utc < end;
  // A local hour counts when its middle falls inside the window.
  return Array.from({ length: 24 }, (_, hour) => inside((((hour + 0.5 - offset) % 24) + 24) % 24));
}

/** How many hours of a day two working windows share; the same answer in any time zone. */
export function sharedHours(a: WorkingWindow, b: WorkingWindow, date = new Date()) {
  return Math.round(overlapHours(utcWindow(a, date), utcWindow(b, date)) * 2) / 2;
}

type Weekly = { weeklyCommitment?: WeeklyCommitment; hours: number };
const stated = (c: WeeklyCommitment) => c.min !== undefined && c.max !== undefined;

/** Whether two weekly hour ranges meet: "match", "differ", or "unknown" when either is not stated. */
export function weeklyFit(a: Weekly, b: Weekly): "match" | "differ" | "unknown" {
  const x = weeklyOf(a),
    y = weeklyOf(b);
  if (!stated(x) || !stated(y) || (x.max === 0 && !x.flexible) || (y.max === 0 && !y.flexible))
    return "unknown";
  if (Math.max(x.min!, y.min!) <= Math.min(x.max!, y.max!)) return "match";
  return x.flexible || y.flexible ? "match" : "differ";
}

/** Compensation kinds one side offers and the other is open to. */
export const sharedCompensation = (offered: CompensationKind[], open: CompensationKind[]) =>
  offered.filter(kind => open.includes(kind));

export function hoursLabel(hours: number) {
  return `${hours % 1 ? hours.toFixed(1) : hours} ${hours === 1 ? "hour" : "hours"}`;
}
