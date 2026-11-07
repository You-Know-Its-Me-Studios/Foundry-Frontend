import { PUBLIC_CRAWLER_GROUP } from "./crawler-policy";
interface StatusEnv { SITEMAPS?: R2Bucket; API_BASE_URL: string; ASSETS: Fetcher }
type State = "operational" | "degraded" | "unavailable" | "unknown";
type Check = { id: string; state: State; checkedAt: string; detail: string; coverage: string };
type Component = Check & { establishedAt?: string; lastOutcome?: State; candidate?: State; streak: number };
type Incident = { id: string; title: string; components: string[]; state: string; createdAt: string; updatedAt: string; resolvedAt?: string; source: string; revision: number; updates: { id: string; body: string; state: string; at: string }[] };
type Override = { component: string; state: State; reason: string; updatedAt: string; expiresAt: string };
type Snapshot = { protocol: "foundry-status-v1"; slot: number; checkedAt: string; components: Component[]; incidents: Incident[]; overrides: Override[]; incidentDataAvailable: boolean; archiveRevisions?: Record<string, number> };
const prefix = "service-status/v1/", currentKey = prefix + "current.json";
const names: Record<string, string> = { foundry: "Foundry discovery", alloy: "Alloy workspace data", accounts: "Account API", learning: "Learning catalog", marketplace: "Marketplace catalog", delivery: "File authorization data", assets: "Foundry and Alloy web assets", payments: "Payment processing", providers: "Google and GitHub sign-in", flux: "Flux providers" };
const states = new Set<State>(["operational", "degraded", "unavailable", "unknown"]);
const monitored = ["foundry", "alloy", "accounts", "learning", "marketplace", "delivery"];
const iso = () => new Date().toISOString();
const validDate = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const safeIncident = (value: any): value is Incident => value && /^incident-[a-f0-9-]{36}$|^auto-[a-z]+-\d+$/.test(value.id) && typeof value.title === "string" && value.title.length <= 140 && Array.isArray(value.components) && value.components.length <= 10 && value.components.every((id: string) => id in names) && ["investigating", "identified", "monitoring", "resolved"].includes(value.state) && validDate(value.createdAt) && validDate(value.updatedAt) && Array.isArray(value.updates) && value.updates.length <= 100 && value.updates.every((update: any) => typeof update.body === "string" && update.body.length <= 1600 && validDate(update.at));
async function jsonResponse(response: Response, limit = 256000): Promise<any> {
  if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json") || !response.body) throw new Error("Status source is unavailable.");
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
  for (const key of [`${prefix}incidents/${incident.id}.json`, `${prefix}history/${chronology}__${incident.id}.json`]) {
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
export async function monitorStatus(env: StatusEnv, scheduledTime: number) {
  if (!env.SITEMAPS) throw new Error("The status snapshot storage binding is unavailable.");
  const bucket = env.SITEMAPS, retained = await snapshotRecord(bucket), previous = retained?.value, slot = Math.floor(scheduledTime / 300000);
  if (previous && previous.slot >= slot) return;
  const at = iso(), checks: Check[] = []; let remote: any, configured = false;
  try {
    const base = new URL(env.API_BASE_URL);
    if (base.origin !== "https://api.joinfoundry.xyz") throw new Error("Unexpected status source.");
    configured = true;
    remote = await jsonResponse(await fetch(new URL("/api/status/probe", base), { redirect: "error", signal: AbortSignal.timeout(12000), headers: { Accept: "application/json" } }));
    if (remote.protocol !== "foundry-status-v1" || !Array.isArray(remote.checks)) throw new Error("Unrecognized status response.");
    for (const id of monitored) {
      const value = remote.checks.find((row: any) => row.id === id);
      if (!value || !states.has(value.state) || !validDate(value.checkedAt) || Math.abs(Date.now() - Date.parse(value.checkedAt)) > 120000 || typeof value.coverage !== "string" || value.coverage.length > 500 || typeof value.detail !== "string" || value.detail.length > 500) throw new Error("Invalid status check.");
      checks.push({ id, state: value.state, checkedAt: value.checkedAt, detail: value.detail, coverage: value.coverage });
    }
  } catch {
    remote = undefined;
    let ready = false;
    if (configured) try { const result = await jsonResponse(await fetch("https://api.joinfoundry.xyz/api/ready", { redirect: "error", signal: AbortSignal.timeout(3000) }), 4000); ready = result.status === "ready"; } catch { /* The failed readiness check establishes unavailable backend monitoring. */ }
    checks.splice(0, checks.length, ...monitored.map(id => ({ id, state: !configured || ready ? "unknown" as const : "unavailable" as const, checkedAt: at, detail: !configured ? "The status source is not configured for the approved backend." : ready ? "The backend is ready, but component monitoring could not be established." : "The backend readiness check did not succeed.", coverage: "Backend read-only availability checks; authenticated workflows are not continuously tested." })));
  }
  try {
    const response = await env.ASSETS.fetch(new Request("https://joinfoundry.xyz/index.html"));
    const html = await response.text(), script = /<script[^>]+src="(\/assets\/[^"?#]+\.js)"/.exec(html)?.[1];
    if (!response.ok || !script || html.length > 200000) throw new Error("Web shell unavailable.");
    const bundle = await env.ASSETS.fetch(new Request(new URL(script, "https://joinfoundry.xyz"), { method: "HEAD" }));
    if (!bundle.ok) throw new Error("Web assets unavailable.");
    checks.push({ id: "assets", state: "operational", checkedAt: at, detail: "The web shell and its main script are available.", coverage: "Static HTML and main JavaScript availability. This does not execute browser interactions." });
  } catch { checks.push({ id: "assets", state: "unavailable", checkedAt: at, detail: "The web shell or main script is unavailable.", coverage: "Static HTML and main JavaScript availability." }); }
  for (const id of ["payments", "providers", "flux"]) checks.push({ id, state: "unknown", checkedAt: at, detail: "Continuous end-to-end monitoring has not been established.", coverage: "No purchases, provider sign-ins or paid AI requests are performed by monitoring." });
  const incidents = [...(previous?.incidents || []).filter(row => row.source === "automated")];
  const archiveQueue: Incident[] = [];
  const components: Component[] = [];
  for (const check of checks) {
    const old = previous?.components.find(row => row.id === check.id);
    const streak = old?.candidate === check.state ? Math.min(2, old.streak + 1) : 1;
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
        const detail = await jsonResponse(await fetch(new URL(`/api/status/incidents/${encodeURIComponent(incident.id)}`, env.API_BASE_URL), { redirect: "error", signal: AbortSignal.timeout(5000) }));
        if (!safeIncident(detail)) throw new Error("Invalid incident history.");
        archiveQueue.push(detail); copied++;
      } catch { console.warn("A public incident archive is awaiting its next refresh."); copied++; }
    }
  }
  const overrides = remote?.incidentDataAvailable && Array.isArray(remote.overrides) ? remote.overrides.filter((row: any) => row && row.component in names && states.has(row.state) && typeof row.reason === "string" && row.reason.length <= 1600 && validDate(row.expiresAt) && validDate(row.updatedAt)) : previous?.overrides || [];
  const value: Snapshot = { protocol: "foundry-status-v1", slot, checkedAt: at, components, incidents: [...incidents, ...manual].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 60), overrides, incidentDataAvailable: !!remote?.incidentDataAvailable };
  const archiveRevisions: Record<string, number> = Object.fromEntries(value.incidents.filter(row => previous?.archiveRevisions?.[row.id] !== undefined).map(row => [row.id, previous!.archiveRevisions![row.id]]));
  value.archiveRevisions = archiveRevisions;
  const claimed = await bucket.put(currentKey, JSON.stringify(value), { onlyIf: retained ? { etagMatches: retained.etag } : { etagDoesNotMatch: "*" }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
  if (!claimed) { console.log("A concurrent status check already published its result."); return; }
  // Archive only after winning the current-snapshot claim. Each archive also
  // refuses an older incident revision, including recovery/administrator updates.
  for (const incident of archiveQueue.slice(0, 6)) {
    try { await archive(bucket, incident); archiveRevisions[incident.id] = incident.revision; }
    catch { console.warn("A public incident archive is awaiting its next refresh."); }
  }
  await bucket.put(currentKey, JSON.stringify(value), { onlyIf: { etagMatches: claimed.etag }, httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
}
const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const page = (body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Foundry and Alloy Service Status</title><meta name="description" content="Current service checks, monitoring coverage and incident updates for Foundry and Alloy."><link rel="icon" href="/media/foundry-favicon.png?v=blue"><style>body{margin:0;background:#101416;color:#edf4f6;font:16px/1.55 Inter,system-ui,sans-serif}main,header,footer{max-width:1200px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;border-bottom:1px solid #35464d}a{color:#8ec9d6}a:focus-visible{outline:3px solid #8ec9d6;outline-offset:4px}h1{font-size:clamp(28px,5vw,44px);line-height:1.15}h2{font-size:23px}.components{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px}article{padding:20px;border:1px solid #35464d;border-radius:4px;overflow-wrap:anywhere}small{color:#c1d2d9}time{white-space:normal}.incident{margin-block:20px}.notice{padding:16px;border-left:3px solid #8ec9d6}summary{cursor:pointer;padding-block:8px}nav{display:flex;gap:20px}p{max-width:80ch}@media(prefers-color-scheme:light){body{background:#f2f6f5;color:#17272d}a{color:#235b70}small{color:#3c535e}article,header{border-color:#a9bec5}}</style></head><body><header><strong>Foundry + Alloy · Service status</strong><nav><a href="https://joinfoundry.xyz">Foundry</a><a href="https://alloy.joinfoundry.xyz">Alloy</a><a href="/">Latest status</a></nav></header><main>${body}</main><footer><p>Scheduled checks normally run every five minutes. Two consecutive failures establish an incident; two successful checks confirm recovery. No historical uptime percentage is inferred. <a href="https://admin.joinfoundry.xyz/status">Administrator sign-in</a></p></footer></body></html>`;
function incidentHtml(row: Incident, full = false) {
  const updates = full ? row.updates : row.updates.slice(-1);
  return `<article class="incident"><h2>${escape(row.title)}</h2><p>${escape(row.state)} · ${row.source === "automated" ? "Automated checks" : "Administrator update"} · ${row.components.map(id => escape(names[id])).join(", ")}</p><p>Opened <time>${escape(row.createdAt)}</time>${row.resolvedAt ? ` · Resolved <time>${escape(row.resolvedAt)}</time>` : ""}</p>${updates.map(update => `<p><time>${escape(update.at)}</time> · ${escape(update.state)}</p><p>${escape(update.body)}</p>`).join("")}${!full ? `<a href="/incidents/${encodeURIComponent(row.id)}">Read incident updates</a>` : ""}</article>`;
}
export async function statusResponse(request: Request, env: StatusEnv): Promise<Response> {
  const url = new URL(request.url), headers = { "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer" };
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : [...PUBLIC_CRAWLER_GROUP, "Allow: /", ""].join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (/^\/(?:media|assets)\//.test(url.pathname)) return env.ASSETS.fetch(request);
  let value: Snapshot | undefined;
  try { value = await snapshot(env.SITEMAPS); } catch { /* The public page explicitly reports unavailable monitoring below. */ }
  const stale = !value || Date.now() - Date.parse(value.checkedAt) > 15 * 60000;
  if (url.pathname === "/api/status") return new Response(JSON.stringify({ protocol: "foundry-status-v1", checkedAt: value?.checkedAt, components: value?.components || [], incidents: value?.incidents || [], overrides: value?.overrides || [], incidentDataAvailable: !!value?.incidentDataAvailable, stale, coverage: names }), { headers: { ...headers, "Content-Type": "application/json" } });
  const detail = /^\/incidents\/((?:incident-[a-f0-9-]{36}|auto-[a-z]+-\d+))$/.exec(url.pathname);
  if (detail) {
    let incident: Incident | undefined;
    try { const object = await env.SITEMAPS?.get(`${prefix}incidents/${detail[1]}.json`); if (object && object.size <= 256000) { const row = await object.json(); if (safeIncident(row)) incident = row; } } catch { /* Retained snapshot fallback remains explicit. */ }
    const cached = value?.incidents.find(row => row.id === detail[1]);
    if (incident && cached && cached.revision > incident.revision) { const updates = [...new Map([...incident.updates, ...cached.updates].map(row => [row.id, row])).values()].sort((a,b) => a.at.localeCompare(b.at)); incident = { ...cached, updates }; }
    const body = incident ? `${cached && (await env.SITEMAPS?.head(`${prefix}incidents/${detail[1]}.json`))?.customMetadata?.revision !== String(cached.revision) ? "<p class=\"notice\">The latest retained update is shown; the complete history cache is awaiting a refresh.</p>" : ""}${incidentHtml(incident, true)}` : cached ? `<p class="notice">The complete update history is awaiting its next cache refresh. The latest retained update is shown below.</p>${incidentHtml(cached, true)}` : "<h1>Incident unavailable</h1><p>No cached public incident is available at this address. <a href=\"/\">Return to service status</a>.</p>";
    return new Response(request.method === "HEAD" ? null : page(body), { status: incident || cached ? 200 : 404, headers });
  }
  let older: Incident[] = [], next: string | undefined;
  if (url.pathname === "/history" && env.SITEMAPS) {
    const cursor = url.searchParams.get("cursor") || undefined;
    if (cursor && cursor.length > 2048) return new Response("Invalid history cursor.", { status: 400, headers });
    try { const listed = await env.SITEMAPS.list({ prefix: prefix + "history/", cursor, limit: 20 }); next = listed.truncated ? listed.cursor : undefined; for (const item of listed.objects) { const object = await env.SITEMAPS.get(item.key); if (object && object.size <= 256000) { const incident = await object.json(); if (safeIncident(incident)) older.push(incident); } } } catch { return new Response(page("<h1>Incident history is temporarily unavailable</h1><p>The latest retained status is available from the status home page.</p>"), { headers, status: 503 }); }
  } else if (url.pathname !== "/") return new Response(page("<h1>Page not found</h1><a href=\"/\">View service status</a>"), { headers, status: 404 });
  const body = `<h1>${url.pathname === "/history" ? "Incident history" : "Current service status"}</h1>${stale ? `<p class="notice">${value ? "Monitoring is stale. The last known results below are not current availability claims." : "Monitoring has not established current service status. No operational state is assumed."}</p>` : ""}<p>Last scheduled check: ${value ? `<time>${escape(value.checkedAt)}</time>` : "Not yet established"}. <a href="/">Refresh status</a></p>${!value?.incidentDataAvailable ? "<p class=\"notice\">Administrative incident updates could not be refreshed. Previously retained updates remain available.</p>" : ""}${url.pathname !== "/history" ? `<div class="components">${Object.entries(names).map(([id, name]) => { const row = value?.components.find(item => item.id === id), override = value?.overrides.find(item => item.component === id && Date.parse(item.expiresAt) > Date.now()); const state = stale ? "Stale monitoring" : override ? override.state : row?.state || "unknown"; return `<article><h2>${escape(name)}</h2><p><strong>${escape(state)}</strong>${override ? " · Administrative override" : ""}</p><p>${escape(override?.reason || row?.detail || "Monitoring has not been established.")}</p>${override ? `<p>Override updated <time>${escape(override.updatedAt)}</time>; expires <time>${escape(override.expiresAt)}</time>. Monitored result: ${escape(row?.state || "unknown")}.</p>` : ""}<small>Last established: ${escape(row?.establishedAt || "Not established")}. Latest check: ${escape(row?.checkedAt || "Not established")}${row?.lastOutcome && row.lastOutcome !== row.state ? `. Latest outcome: ${escape(row.lastOutcome)}; awaiting confirmation.` : ""}</small><details><summary>Monitoring coverage</summary><p>${escape(row?.coverage || "No continuous check has been configured.")}</p></details></article>`; }).join("")}</div><h2>Recent incidents</h2>` : ""}${(url.pathname === "/history" ? older : value?.incidents || []).map(row => incidentHtml(row)).join("") || "<p>No incidents have been recorded in this retained history. This is not a historical uptime claim.</p>"}${next ? `<a href="/history?cursor=${encodeURIComponent(next)}">More incident history</a>` : ""}<p><a href="/history">Browse retained incident history</a></p>`;
  return new Response(request.method === "HEAD" ? null : page(body), { headers });
}
