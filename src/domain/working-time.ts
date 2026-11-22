export interface WorkingWindow {
  start: string;
  end: string;
  timeZone: string;
}
export function timezoneOffset(timeZone: string, date = new Date()): number {
  const fixed = /^(?:UTC|GMT)(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/i.exec(timeZone.trim());
  if (fixed) {
    const hours = Number(fixed[2] || 0),
      minutes = Number(fixed[3] || 0);
    if (hours > 14 || minutes > 59 || (hours === 14 && minutes > 0))
      throw new Error("Choose a valid timezone.");
    return (fixed[1] === "-" ? -1 : 1) * (hours * 60 + minutes);
  }
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    }).formatToParts(date);
    const get = (key: string) => Number(parts.find(p => p.type === key)?.value);
    return (
      (Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) -
        Math.floor(date.getTime() / 60000) * 60000) /
      60000
    );
  } catch {
    throw new Error("Choose a timezone such as America/New_York or UTC+01:00.");
  }
}
export function clockHour(clock: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw new Error("Use a valid start and end time.");
  return Number(clock.slice(0, 2)) + Number(clock.slice(3)) / 60;
}
export function utcWindow(window: WorkingWindow, date = new Date()): [number, number] {
  const start = clockHour(window.start),
    end = clockHour(window.end);
  if (start === end) throw new Error("Choose different start and end times.");
  const offset = timezoneOffset(window.timeZone, date) / 60;
  const wrap = (n: number) => ((n % 24) + 24) % 24;
  return [wrap(start - offset), wrap(end - offset)];
}
export function localClock(hour: number, timeZone: string, date = new Date()): string {
  const minutes = (((Math.round(hour * 60) + timezoneOffset(timeZone, date)) % 1440) + 1440) % 1440;
  return (
    String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0")
  );
}
export function overlapHours(a: [number, number], b: [number, number]): number {
  const split = ([start, end]: [number, number]): [number, number][] =>
    start < end
      ? [[start, end]]
      : start > end
        ? [
            [start, 24],
            [0, end]
          ]
        : [];
  return split(a).reduce(
    (sum, [a0, a1]) =>
      sum +
      split(b).reduce((n, [b0, b1]) => n + Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)), 0),
    0
  );
}
/** The last moment of a calendar day (YYYY-MM-DD) in this browser's timezone, as one instant. A
 * target date picked here then shows as the same deadline, in local time, to every collaborator. */
export function endOfLocalDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const end = new Date(2000, month - 1, day, 23, 59, 59, 999);
  // The Date constructor reads years 0-99 as 1900-1999; setFullYear keeps the year typed.
  end.setFullYear(year, month - 1, day);
  return end.toISOString();
}
