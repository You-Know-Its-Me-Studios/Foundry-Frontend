import type { ProjectPulse } from "./models";

const DAY = 86400000;
/** What a project's Hub activity says, or nothing for a quiet project: no zero counts. */
export function pulseLabel(pulse?: ProjectPulse | null, at = Date.now()) {
  if (!pulse?.lastActiveAt || pulse.activityTier === "quiet") return undefined;
  const closed = pulse.tasksClosedLast7d;
  const week = closed ? ` · ${closed} ${closed === 1 ? "task" : "tasks"} closed this week` : "";
  if (pulse.activityTier === "active_today") return `Active today${week}`;
  if (pulse.activityTier === "active_this_week") return `Active this week${week}`;
  return `Updated ${Math.max(1, Math.floor((at - Date.parse(pulse.lastActiveAt)) / DAY))}d ago`;
}
/** Activity within the week shows as live. */
export const pulseIsLive = (pulse?: ProjectPulse | null) =>
  pulse?.activityTier === "active_today" || pulse?.activityTier === "active_this_week";
