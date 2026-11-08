import { PUBLIC_CRAWLER_GROUP } from "./crawler-policy";
import { names, states, validDate, type Check, type Component, type State, type Incident, type Snapshot } from "./status-model";
import { historyRecord, recordHistory } from "./status-history";
import { incidentHTML, overviewHTML, statusPage } from "./status-view";
interface StatusEnv { SITEMAPS?: R2Bucket; API_BASE_URL: string; ASSETS: Fetcher; PAYMENT_JOB_SECRET?: string }
const prefix = "service-status/v1/", currentKey = prefix + "current.json";
const monitored = ["foundry", "alloy", "accounts", "learning", "marketplace", "delivery", "payments", "providers", "flux"];
const iso = () => new Date().toISOString();
const safeIncident = (value: any): value is Incident => value && /^incident-[a-f0-9-]{36}$|^auto-[a-z]+-\d+$/.test(value.id) && typeof value.title === "string" && value.title.length <= 140 && Array.isArray(value.components) && value.components.length <= 10 && value.components.every((id: string) => id in names) && ["investigating", "identified", "monitoring", "resolved"].includes(value.state) && validDate(value.createdAt) && validDate(value.updatedAt) && Array.isArray(value.updates) && value.updates.length <= 100 && value.updates.every((update: any) => typeof update.body === "string" && update.body.length <= 1600 && validDate(update.at));
async function jsonResponse(response: Response, limit = 256000): Promise<any> {
  if (response.status >= 300 && response.status < 400) { await response.body?.cancel(); throw new Error("STATUS_SOURCE_REDIRECT"); }
  if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json") || !response.body) { await response.body?.cancel(); throw new Error("Status source is unavailable."); }
  const reader = response.body.getReader(), decoder = new TextDecoder(); let bytes = 0, text = "";
  try { while (true) { const part = await reader.read(); if (part.done) break; bytes += part.value.byteLength; if (bytes > limit) { await reader.cancel(); throw new Error("Status source exceeded its response limit."); } text += decoder.decode(part.value, { stream: true }); } return JSON.parse(text + decoder.decode()); } finally { reader.releaseLock(); }
}
async function snapshotRecord(bucket?: R2Bucket): Promise<{ value: Snapshot; etag: string } | undefined> {
  const object = bucket && await bucket.get(currentKey);
  if (!object || object.size > 1000000) return;
  const value = await object.json<Snapshot>();
  if (value.protocol !== "foundry-status-v1" || !validDate(value.checkedAt) || !Array.isArray(value.components) || !Array.isArray(value.incidents) || !Array.isArray(value.overrides)) return;
  return { value, etag: object.etag };
}
async function snapshot(bucket?: R2Bucket) { return (await snapshotRecord(bucket))?.value; }
async function archive(bucket: R2Bucket, incident: Incident) {
  if (!safeIncident(incident)) throw new Error("Invalid public incident.");
  const chronology = incident.id.startsWith("auto-") ? new Date(Number(incident.id.split("-").at(-1)) * 300000).toISOString() : incident.createdAt;
  for (const key of [`${prefix}incidents/${incident.id}.json`, `${prefix}history/${chronology}__${incident.id}.json`, `${prefix}timeline/${String(9999999999999 - Date.parse(chronology)).padStart(13, "0")}__${incident.id}.json`]) {
    let saved = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = await bucket.head(key), revision = Number(current?.customMetadata?.revision || 0), updatedAt = current?.customMetadata?.updatedAt || "";
      if (revision > incident.revision || revision === incident.revision && updatedAt >= incident.updatedAt) { saved = true; break; }
      const result = await bucket.put(key, JSON.stringify(incident), { onlyIf: current ? { etagMatches: current.etag } : { etagDoesNotMatch: "*" }, customMetadata: { revision: String(incident.revision), updatedAt: incident.updatedAt }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
      if (result) { saved = true; break; }
    }
    if (!saved) throw new Error("A newer public incident archive is being published.");
  }
}
/** One bounded scheduled monitor; no user accounts, charges or AI calls. */
async function collectAndPersist(env: StatusEnv, scheduledTime: number) {
  if (!env.SITEMAPS) throw new Error("The status snapshot storage binding is unavailable.");
  const bucket = env.SITEMAPS;
  let retained: Awaited<ReturnType<typeof snapshotRecord>>;
  try { retained = await snapshotRecord(bucket); } catch { retained = undefined; }
  const currentHead = retained ? undefined : await bucket.head(currentKey);
  const previous = retained?.value, slot = Math.floor(Date.now() / 300000);
  if (previous && previous.slot >= slot) return;
  const at = iso(), checks: Check[] = []; let remote: any, configured = false;
  const source: { url: string; budgetMs: number; status?: number; result: string; readiness?: { url: string; budgetMs: number; status?: number; result: string } } = { url: "https://api.joinfoundry.xyz/api/status/probe", budgetMs: 18000, result: "not-configured" };
  try {
    const base = new URL(env.API_BASE_URL);
    if (base.origin !== "https://api.joinfoundry.xyz" || !env.PAYMENT_JOB_SECRET) throw new Error("Unexpected status source or missing monitoring authorization.");
    configured = true;
    source.result = "request-failed";
    const probe = await fetch(new URL("/api/status/probe", base), { redirect: "manual", signal: AbortSignal.timeout(18000), headers: { Accept: "application/json", "X-Foundry-Monitor-Key": env.PAYMENT_JOB_SECRET, "User-Agent": "Foundry-Service-Monitor/1.0" } });
    source.status = probe.status;
    source.result = probe.status >= 300 && probe.status < 400 ? "unexpected-redirect" : !probe.ok ? "http-error" : "invalid-response";
    remote = await jsonResponse(probe);
    if (remote.protocol !== "foundry-status-v1" || !Array.isArray(remote.checks)) throw new Error("Unrecognized status response.");
    for (const id of monitored) {
      const value = remote.checks.find((row: any) => row.id === id);
      if (!value || !states.has(value.state) || !validDate(value.checkedAt) || Math.abs(Date.now() - Date.parse(value.checkedAt)) > 360000 || typeof value.coverage !== "string" || value.coverage.length > 500 || typeof value.detail !== "string" || value.detail.length > 500) throw new Error("Invalid status check.");
      checks.push({ id, state: value.state, checkedAt: value.checkedAt, detail: value.detail, coverage: value.coverage, sources: Array.isArray(value.sources) ? value.sources.slice(0, 8).filter((row: any) => row && typeof row.name === "string" && row.name.length <= 160 && states.has(row.state) && typeof row.detail === "string" && row.detail.length <= 500 && validDate(row.checkedAt)) : [] });
    }
    source.result = "succeeded";
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") source.result = "timed-out";
    remote = undefined;
    let ready = false;
    if (configured) {
      source.readiness = { url: "https://api.joinfoundry.xyz/api/ready", budgetMs: 3000, result: "request-failed" };
      try { const response = await fetch(source.readiness.url, { redirect: "manual", signal: AbortSignal.timeout(3000) }); source.readiness.status = response.status; source.readiness.result = response.status >= 300 && response.status < 400 ? "unexpected-redirect" : response.ok ? "invalid-response" : "http-error"; const result = await jsonResponse(response, 4000); ready = result.status === "ready"; source.readiness.result = ready ? "ready" : "not-ready"; }
      catch (error) { if (error instanceof Error && error.name === "TimeoutError") source.readiness.result = "timed-out"; }
    }
    checks.splice(0, checks.length, ...monitored.map(id => ({ id, state: "unknown" as const, checkedAt: at, detail: !configured ? "The approved monitoring source or authorization is not configured." : ready ? "The backend is ready, but component evidence could not be retrieved." : "The component source and readiness evidence could not be retrieved. This does not establish an external-provider outage.", coverage: "Monitoring-source failure; no service outage is inferred without component evidence." })));
  }
  try {
    const response = await env.ASSETS.fetch(new Request("https://joinfoundry.xyz/index.html"));
    const html = await response.text(), script = /<script[^>]+src="(\/assets\/[^"?#]+\.js)"/.exec(html)?.[1];
    if (!response.ok || !script || html.length > 200000) throw new Error("Web shell unavailable.");
    const bundle = await env.ASSETS.fetch(new Request(new URL(script, "https://joinfoundry.xyz"), { method: "HEAD" }));
    if (!bundle.ok) throw new Error("Web assets unavailable.");
    checks.push({ id: "assets", state: "operational", checkedAt: at, detail: "The web shell and its main script are available.", coverage: "Static HTML and main JavaScript availability. This does not execute browser interactions." });
  } catch { checks.push({ id: "assets", state: "unavailable", checkedAt: at, detail: "The web shell or main script is unavailable.", coverage: "Static HTML and main JavaScript availability." }); }
  const incidents = [...(previous?.incidents || []).filter(row => row.source === "automated")];
  const archiveQueue: Incident[] = [];
  const components: Component[] = [];
  for (const check of checks) {
    const old = previous?.components.find(row => row.id === check.id);
    const streak = previous?.slot === slot - 1 && old?.candidate === check.state ? Math.min(2, old.streak + 1) : 1;
    const stable: State = check.state === "unknown" ? "unknown" : streak >= 2 ? check.state : old?.state || "unknown";
    const establishedAt = stable === check.state && check.state !== "unknown" ? at : old?.establishedAt;
    components.push({ ...check, state: stable, lastOutcome: check.state, candidate: check.state, streak, establishedAt });
    const open = incidents.find(row => row.source === "automated" && row.components.includes(check.id) && row.state !== "resolved");
    if (streak < 2 || check.state === "unknown") continue;
    if (check.state === "operational" && open) {
      open.state = "resolved"; open.resolvedAt = at; open.updatedAt = at; open.revision++;
      open.updates.push({ id: `recovery-${slot}`, state: "resolved", at, body: "Two consecutive scheduled checks confirmed recovery of the monitored capability." });
    } else if (check.state !== "operational" && !open) {
      const row: Incident = { id: `auto-${check.id}-${slot}`, title: `${names[check.id]}: sustained ${check.state}`, components: [check.id], state: "investigating", createdAt: at, updatedAt: at, source: "automated", revision: 1, updates: [{ id: `detection-${slot}`, state: "investigating", at, body: `Two consecutive scheduled checks reported ${check.state}. ${check.detail}` }] };
      incidents.unshift(row);
    }
  }
  await recordHistory(bucket, slot, at, checks, components.map<Check>(row => ({ ...row, state: row.streak >= 2 && row.candidate ? row.candidate : "unknown" })));
  for (const incident of incidents) if (previous?.archiveRevisions?.[incident.id] !== incident.revision) archiveQueue.push(incident);
  const manual = remote?.incidentDataAvailable === true && Array.isArray(remote.incidents) ? remote.incidents.filter(safeIncident).map((row: Incident) => ({ ...row, source: "administrator" })) : (previous?.incidents || []).filter(row => row.source === "administrator");
  // Archive a bounded number of changed manual incidents per check. Full update
  // history remains canonical in the backend, with public cached copies in R2.
  if (remote?.incidentDataAvailable) {
    let copied = 0;
    for (const incident of manual.slice(0, 10)) {
      if (copied >= 3) break;
      if (previous?.archiveRevisions?.[incident.id] === incident.revision) continue;
      try {
        const detail = await jsonResponse(await fetch(new URL(`/api/status/incidents/${encodeURIComponent(incident.id)}`, env.API_BASE_URL), { redirect: "manual", signal: AbortSignal.timeout(5000) }));
        if (!safeIncident(detail)) throw new Error("Invalid incident history.");
        archiveQueue.push(detail); copied++;
      } catch { console.warn("A public incident archive is awaiting its next refresh."); copied++; }
    }
  }
  const overrides = remote?.incidentDataAvailable && Array.isArray(remote.overrides) ? remote.overrides.filter((row: any) => row && row.component in names && states.has(row.state) && typeof row.reason === "string" && row.reason.length <= 1600 && validDate(row.expiresAt) && validDate(row.updatedAt)) : previous?.overrides || [];
  const value: Snapshot = { protocol: "foundry-status-v1", slot, checkedAt: at, components, incidents: [...incidents, ...manual].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 60), overrides, incidentDataAvailable: !!remote?.incidentDataAvailable };
  const archiveRevisions: Record<string, number> = Object.fromEntries(value.incidents.filter(row => previous?.archiveRevisions?.[row.id] !== undefined).map(row => [row.id, previous!.archiveRevisions![row.id]]));
  value.archiveRevisions = archiveRevisions;
  const claimed = await bucket.put(currentKey, JSON.stringify(value), { onlyIf: retained || currentHead ? { etagMatches: retained?.etag || currentHead!.etag } : { etagDoesNotMatch: "*" }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
  if (!claimed) { console.log("A concurrent status check already published its result."); return; }
  // Archive only after winning the current-snapshot claim. Each archive also
  // refuses an older incident revision, including recovery/administrator updates.
  for (const incident of archiveQueue.slice(0, 6)) {
    try { await archive(bucket, incident); archiveRevisions[incident.id] = incident.revision; }
    catch { console.warn("A public incident archive is awaiting its next refresh."); }
  }
  await bucket.put(currentKey, JSON.stringify(value), { onlyIf: { etagMatches: claimed.etag }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
  return source;
}
type ExecutionReport = { source?: Awaited<ReturnType<typeof collectAndPersist>>; slot: number; scheduledAt: string; startedAt: string; completedAt?: string; phase: string; error?: string; lastFailure?: { at: string; error: string } };
const executionKey = "service-status/v2/execution.json";
async function execution(bucket: R2Bucket, report: ExecutionReport) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const object = await bucket.get(executionKey), previous = object && await object.json<ExecutionReport>();
    if (previous && (previous.slot > report.slot || previous.slot === report.slot && previous.startedAt > report.startedAt || previous.slot === report.slot && previous.completedAt && report.phase === "started")) return;
    if (!report.lastFailure && previous?.lastFailure) report.lastFailure = previous.lastFailure;
    if (await bucket.put(executionKey, JSON.stringify(report), { onlyIf: object ? { etagMatches: object.etag } : { etagDoesNotMatch: "*" }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } })) return;
  }
  throw new Error("STATUS_EXECUTION_CONFLICT");
}
export async function monitorStatus(env: StatusEnv, scheduledTime: number) {
  if (!env.SITEMAPS) throw new Error("STATUS_BINDING_MISSING");
  const report: ExecutionReport = { slot: Math.floor(Date.now() / 300000), scheduledAt: new Date(scheduledTime).toISOString(), startedAt: iso(), phase: "started" };
  try {
    await execution(env.SITEMAPS, report);
    const source = await collectAndPersist(env, scheduledTime);
    await execution(env.SITEMAPS, { ...report, source, completedAt: iso(), phase: "succeeded" });
    console.log("Status scheduled collection completed", { scheduledAt: report.scheduledAt, slot: report.slot });
  } catch (error) {
    const category = error instanceof Error && /^STATUS_[A-Z_]+$/.test(error.message) ? error.message : "STATUS_COLLECTION_FAILED";
    try { await execution(env.SITEMAPS, { ...report, completedAt: iso(), phase: "failed", error: category, lastFailure: { at: iso(), error: category } }); } catch { console.error("Status execution report could not be persisted."); }
    console.error("Status scheduled collection failed", { category });
    throw new Error(category);
  }
}
function authorized(request: Request, expected?: string) {
  const actual = request.headers.get("X-Foundry-Monitor-Key")?.toLowerCase();
  expected = expected?.toLowerCase();
  if (!expected || !actual || !/^[a-f0-9]{64}$/.test(actual) || actual.length !== expected.length) return false;
  let difference = 0; for (let index = 0; index < expected.length; index++) difference |= expected.charCodeAt(index) ^ actual.charCodeAt(index);
  return difference === 0;
}
export async function statusResponse(request: Request, env: StatusEnv): Promise<Response> {
  const url = new URL(request.url), headers = { "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer" };
  const respond = (body: string, status = 200, tab: "status" | "incidents" = "status") => new Response(request.method === "HEAD" ? null : statusPage(body, tab), { status, headers });
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : [...PUBLIC_CRAWLER_GROUP, "Allow: /", ""].join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (/^\/(?:media|assets|fonts)\//.test(url.pathname)) return env.ASSETS.fetch(request);
  if (url.pathname === "/internal/monitor") {
    if (!authorized(request, env.PAYMENT_JOB_SECRET)) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    const object = await env.SITEMAPS?.get(executionKey), history = await historyRecord(env.SITEMAPS);
    const current = await snapshot(env.SITEMAPS);
    return new Response(request.method === "HEAD" ? null : JSON.stringify({ execution: object ? await object.json() : null, snapshot: current ? { checkedAt: current.checkedAt, components: current.components, incidentDataAvailable: current.incidentDataAvailable } : null, history: history ? { startedAt: history.startedAt, updatedAt: history.updatedAt, throughSlot: history.throughSlot, days: Object.keys(history.days).length } : null, configuration: { schedule: "*/5 * * * *", apiOriginValid: env.API_BASE_URL === "https://api.joinfoundry.xyz/api", r2Bound: !!env.SITEMAPS, keyConfigured: !!env.PAYMENT_JOB_SECRET } }), { headers: { ...headers, "Content-Type": "application/json", "X-Robots-Tag": "noindex" } });
  }
  let value: Snapshot | undefined, history: Awaited<ReturnType<typeof historyRecord>>;
  try { [value, history] = await Promise.all([snapshot(env.SITEMAPS), historyRecord(env.SITEMAPS)]); } catch { /* The banner reports unavailable monitoring; no green state is inferred. */ }
  const stale = !value || Date.now() - Date.parse(value.checkedAt) > 15 * 60000;
  if (url.pathname === "/api/status") return new Response(request.method === "HEAD" ? null : JSON.stringify({ protocol: "foundry-status-v1", checkedAt: value?.checkedAt, components: value?.components.map(row => ({ id: row.id, name: names[row.id], state: stale ? "unknown" : row.state, ...(stale ? { lastKnownState: row.state } : {}), checkedAt: row.checkedAt })) || [], incidents: value?.incidents || [], overrides: value?.overrides || [], incidentDataAvailable: !!value?.incidentDataAvailable, stale, monitoringStartedAt: history?.startedAt, history }), { headers: { ...headers, "Content-Type": "application/json" } });
  if (url.pathname === "/history") { const target = new URL("/incidents", url); target.search = url.search; return new Response(null, { status: 308, headers: { ...headers, Location: target.href } }); }
  const detail = /^\/incidents\/((?:incident-[a-f0-9-]{36}|auto-[a-z]+-\d+))$/.exec(url.pathname);
  if (detail) {
    let incident: Incident | undefined;
    try { const object = await env.SITEMAPS?.get(`${prefix}incidents/${detail[1]}.json`); if (object && object.size <= 256000) { const row = await object.json(); if (safeIncident(row)) incident = row; } } catch { /* Use the most recent retained public update below. */ }
    const cached = value?.incidents.find(row => row.id === detail[1]);
    if (cached && (!incident || cached.revision > incident.revision)) incident = { ...cached, updates: [...new Map([...(incident?.updates || []), ...cached.updates].map(row => [row.id, row])).values()].sort((a,b) => a.at.localeCompare(b.at)) };
    return respond(incident ? incidentHTML(incident, true) : '<h1>Incident unavailable</h1><p>This incident has no retained public record. <a href="/incidents">View incidents</a>.</p>', incident ? 200 : 404, "incidents");
  }
  if (url.pathname === "/incidents") {
    let older: Incident[] = [], next: string | undefined;
    const cursor = url.searchParams.get("cursor") || undefined, legacy = url.searchParams.get("legacy") === "1";
    if (cursor && cursor.length > 2048) return respond("<h1>Invalid incident cursor</h1>", 400, "incidents");
    try {
      const listed = await env.SITEMAPS?.list({ prefix: prefix + (legacy ? "history/" : "timeline/"), cursor, limit: 20 });
      if (listed) { next = listed.truncated ? listed.cursor : undefined; older = (await Promise.all(listed.objects.map(async item => { const object = await env.SITEMAPS!.get(item.key); if (object && object.size <= 256000) { const row = await object.json(); if (safeIncident(row)) return row; } return undefined; }))).filter((row): row is Incident => !!row); }
    } catch { return respond('<h1>Incidents</h1><p class="notice">The incident archive is temporarily unavailable.</p>' + (value?.incidents || []).map(row => incidentHTML(row)).join(""), 503, "incidents"); }
    const byId = new Map<string, Incident>();
    for (const row of [...(cursor ? [] : value?.incidents || []), ...older]) {
      const prior = byId.get(row.id);
      if (!prior || row.revision > prior.revision || row.revision === prior.revision && row.updatedAt > prior.updatedAt) byId.set(row.id, row);
    }
    const rows = [...byId.values()].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
    const active = rows.filter(row => row.state !== "resolved"), resolved = rows.filter(row => row.state === "resolved").sort((a,b) => (b.resolvedAt || b.updatedAt).localeCompare(a.resolvedAt || a.updatedAt));
    return respond('<h1>Incidents</h1>' + (active.length ? '<h2>Active incidents</h2>' + active.map(row => incidentHTML(row)).join("") : '<p class="empty">No active incidents recorded.</p>') + '<h2>Resolved incidents</h2>' + (resolved.map(row => incidentHTML(row)).join("") || '<p class="empty">No resolved incidents recorded yet.</p>') + `<nav class="pager">${next ? `<a href="/incidents?${legacy ? "legacy=1&" : ""}cursor=${encodeURIComponent(next)}">Older incidents</a>` : ""}${!legacy ? '<a href="/incidents?legacy=1">Earlier retained archive</a>' : '<a href="/incidents">Latest incidents</a>'}</nav>`, 200, "incidents");
  }
  if (url.pathname !== "/") return respond('<h1>Page not found</h1><a href="/">View service status</a>', 404);
  return respond(overviewHTML(value, history, stale));
}
