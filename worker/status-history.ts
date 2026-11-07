import { names, states, type Check, type State } from "./status-model";

export type Counts = [number, number, number, number];
type Observation = { at: string; states: Record<string, State>; confirmed?: Record<string, State> };
type Day = { protocol: "foundry-status-day-v1"; date: string; slots: Record<string, Observation> };
export type DaySummary = { slots: number; counts: Record<string, Counts>; confirmedCounts?: Record<string, Counts> };
export type History = { protocol: "foundry-status-history-v1"; startedAt: string; updatedAt: string; throughSlot: number; days: Record<string, DaySummary> };
const prefix = "service-status/v2/", historyKey = prefix + "history.json";
const dateOf = (time: number) => new Date(time).toISOString().slice(0, 10);
const indexes: Record<State, number> = { operational: 0, degraded: 1, unavailable: 2, unknown: 3 };
export async function historyRecord(bucket?: R2Bucket): Promise<History | undefined> {
  const object = bucket && await bucket.get(historyKey);
  if (!object || object.size > 500000) return;
  const row = await object.json<History>();
  if (row.protocol !== "foundry-status-history-v1" || !row.days || !Number.isFinite(Date.parse(row.startedAt)) || Object.keys(row.days).length > 90) return;
  for (const [date, day] of Object.entries(row.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !day || !Number.isInteger(day.slots) || day.slots < 0 || day.slots > 288 || !day.counts) return;
    if (day.confirmedCounts && Object.entries(day.confirmedCounts).some(([id, counts]) => !(id in names) || !Array.isArray(counts) || counts.length !== 4 || counts.some(value => !Number.isInteger(value) || value < 0 || value > 288) || counts.reduce((sum, value) => sum + value, 0) > 288)) return;
    if (Object.entries(day.counts).some(([id, counts]) => !(id in names) || !Array.isArray(counts) || counts.length !== 4 || counts.some(value => !Number.isInteger(value) || value < 0 || value > 288) || counts.reduce((sum, value) => sum + value, 0) > 288)) return;
  }
  return row;
}
/** A day's slot is immutable. CAS merges retain concurrent slots without double
 * counting retries, and the catalog only accepts increasing daily slot counts. */
export async function recordHistory(bucket: R2Bucket, slot: number, at: string, checks: Check[], confirmed: Check[]) {
  const date = dateOf(slot * 300000), key = `${prefix}days/${date}.json`;
  const observation: Observation = { at, states: Object.fromEntries(checks.filter(row => row.id in names && states.has(row.state)).map(row => [row.id, row.state])) };
  observation.confirmed = Object.fromEntries(confirmed.map(row => [row.id, row.state]));
  let saved: Day | undefined;
  for (let attempt = 0; attempt < 4; attempt++) {
    const object = await bucket.get(key);
    if (object && object.size > 200000) throw new Error("STATUS_HISTORY_INVALID");
    const day: Day = object ? await object.json<Day>() : { protocol: "foundry-status-day-v1", date, slots: {} };
    if (day.protocol !== "foundry-status-day-v1" || day.date !== date || !day.slots) throw new Error("STATUS_HISTORY_INVALID");
    if (day.slots[String(slot)]) { saved = day; break; }
    day.slots[String(slot)] = observation;
    if (await bucket.put(key, JSON.stringify(day), { onlyIf: object ? { etagMatches: object.etag } : { etagDoesNotMatch: "*" }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } })) { saved = day; break; }
  }
  if (!saved) throw new Error("STATUS_HISTORY_CONFLICT");
  const summary: DaySummary = { slots: Object.keys(saved.slots).length, counts: {}, confirmedCounts: {} };
  for (const id of Object.keys(names)) {
    const counts: Counts = [0, 0, 0, 0];
    for (const value of Object.values(saved.slots)) counts[indexes[states.has(value.states[id]) ? value.states[id] : "unknown"]]++;
    summary.counts[id] = counts;
    const confirmed: Counts = [0, 0, 0, 0];
    for (const value of Object.values(saved.slots)) confirmed[indexes[value.confirmed && states.has(value.confirmed[id]) ? value.confirmed[id] : "unknown"]]++;
    summary.confirmedCounts![id] = confirmed;
  }
  const earliest = Object.values(saved.slots).map(row => row.at).sort()[0];
  for (let attempt = 0; attempt < 4; attempt++) {
    const object = await bucket.get(historyKey);
    const history: History = object ? await object.json<History>() : { protocol: "foundry-status-history-v1", startedAt: earliest, updatedAt: at, throughSlot: slot, days: {} };
    if (history.protocol !== "foundry-status-history-v1" || !history.days) throw new Error("STATUS_HISTORY_INVALID");
    if (!history.days[date] || history.days[date].slots <= summary.slots) history.days[date] = summary;
    history.startedAt = history.startedAt < earliest ? history.startedAt : earliest;
    history.updatedAt = history.updatedAt > at ? history.updatedAt : at;
    history.throughSlot = Math.max(history.throughSlot, slot);
    const start = dateOf(Date.now() - 89 * 86400000);
    history.days = Object.fromEntries(Object.entries(history.days).filter(([day]) => day >= start).sort(([a], [b]) => a.localeCompare(b)));
    if (await bucket.put(historyKey, JSON.stringify(history), { onlyIf: object ? { etagMatches: object.etag } : { etagDoesNotMatch: "*" }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } })) return;
  }
  throw new Error("STATUS_HISTORY_CONFLICT");
}
