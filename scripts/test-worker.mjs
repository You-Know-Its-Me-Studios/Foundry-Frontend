import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { getPlatformProxy } from "wrangler";
import { JSDOM } from "jsdom";
import { createServer, request as httpRequest } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

// Local workerd + synthetic public metadata. No Cloudflare deployment or live writes.
const calls = [];
let withdrawn = false;
const fixture = createServer((request, response) => {
  calls.push({ path: request.url, cookie: request.headers.cookie, authorization: request.headers.authorization });
  response.setHeader("Content-Type", "application/json");
  const url = new URL(request.url, "http://fixture.local");
  const send = value => response.end(JSON.stringify(value));
  if (url.pathname === "/api/discovery/page") {
    const path = url.searchParams.get("path");
    if (/missing|private|paid-lesson/.test(path) || withdrawn) return response.writeHead(404).end("{}");
    if (/broken/.test(path)) return response.end("not json");
    return send({ path: path === "/stores/public_handle" ? "/stores/public" : path, title: '<Avery & "Studio">', description: 'Actual public work & evidence', sections: [{ heading: "Overview", paragraphs: ['Actual public body <script>bad()</script>'], links: [{ label: "Creator", href: "/people/public" }] }] });
  }
  if (url.pathname.startsWith("/api/policies/")) return send({ title: "Published Policy", status: "published", sections: [{ title: "Actual Published Terms", paragraphs: ["Current public policy text from the policy service."] }] });
  if (url.pathname === "/api/news") return send({ items: [{ title: "Public news", publisher: "Publisher", excerpt: "Public excerpt", url: "https://publisher.example/story" }] });
  if (url.pathname === "/api/commerce/pricing") return send({ pricing: { freeIntroductions: 5, plusIntroductions: 30, plusMonthly: 999, plusAnnual: 9900, packCredits: 10, packPrice: 499 } });
  if (url.pathname.startsWith("/api/portfolio-host/")) return send({ profile: { name: "Avery & Co", bio: "Selected work", avatar: "/media/foundry-mark.webp" }, portfolio: { title: "Independent Practice", description: "Interfaces and research" } });
  if (url.pathname.startsWith("/api/showcase/domain/portfolio-metadata/")) return send({ title: "Demo Portfolio", description: "Isolated showcase" });
  response.writeHead(404).end("{}");
});
fixture.listen(0, "127.0.0.1");
await once(fixture, "listening");
const fixturePort = fixture.address().port;
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve) => portProbe.close(resolve));

// The existing HTTP suite now supplies completed local R2 artifacts instead of
// synthesizing retired request-time sitemap API responses. Never use remote R2.
const platform = await getPlatformProxy({ remoteBindings: false, envFiles: [] });
const bucket = platform.env.SITEMAPS;
const digest = body => createHash("sha256").update(body).digest("hex");
let activeManifest;
async function publishSnapshot(excludePeople = false) {
  const generation = randomUUID(), prefix = `public-discovery/v1/generations/${generation}/`;
  const files = [];
  const store = async (name, body) => {
    const bytes = Buffer.from(body), file = { key: prefix + name, bytes: bytes.length, sha256: digest(bytes) };
    await bucket.put(file.key, bytes, { customMetadata: { sha256: file.sha256 } });
    return file;
  };
  const pages = await store("pages.xml", await readFile("dist/sitemaps/pages.xml"));
  files.push({ ...pages, path: `/sitemaps/${generation}/pages.xml` });
  for (const [kind, path] of [["people", "/people/public"], ["courses", "/learning/courses/public"], ["crews", "/crews/public"]]) {
    if (excludePeople && kind === "people") continue;
    const file = await store(`${kind}-1.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://joinfoundry.xyz${path}</loc><lastmod>2026-10-31T12:00:00.000Z</lastmod></url></urlset>`);
    files.push({ ...file, path: `/sitemaps/${generation}/${kind}-1.xml` });
  }
  const index = await store("index.xml", `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.map(file => `<sitemap><loc>https://joinfoundry.xyz${file.path}</loc></sitemap>`).join("")}</sitemapindex>`);
  const manifest = { version: 1, fence: 1, generation, generatedAt: new Date().toISOString(), index, files };
  await bucket.put(prefix + "manifest.json", JSON.stringify(manifest));
  await bucket.put("public-discovery/v1/current.json", JSON.stringify(manifest));
  activeManifest = manifest;
}
await publishSnapshot();

const worker = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--local",
    "--ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--inspector-port",
    "0",
    "--log-level",
    "error",
    "--show-interactive-dev-session=false",
    "--var",
    `API_BASE_URL:http://127.0.0.1:${fixturePort}/api`,
  ],
  {
    env: { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
let log = "";
worker.stdout.on("data", (chunk) => {
  log += chunk;
});
worker.stderr.on("data", (chunk) => {
  log += chunk;
});

function get(path, host = "joinfoundry.xyz", method = "GET") {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          Host: host,
          Accept: "text/html",
          Cookie: "test=private",
          Authorization: "Bearer synthetic",
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString(),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

function security(response) {
  assert.equal(response.headers["x-content-type-options"], "nosniff");
  assert.equal(response.headers["x-frame-options"], "DENY");
  assert.equal(
    response.headers["referrer-policy"],
    "strict-origin-when-cross-origin",
  );
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (worker.exitCode !== null)
      throw new Error(`Local Worker exited: ${log}`);
    try {
      if ((await get("/")).status === 200) {
        ready = true;
        break;
      }
    } catch {
      /* Wait for local workerd to bind its port. */
    }
    await delay(250);
  }
  assert.ok(ready, `Local Worker did not start: ${log}`);
  calls.length = 0;
  let checks = 0;
  for (const path of ["/", "/about", "/how-it-works", "/guidelines", "/help", "/learning/start/work", "/terms", "/privacy", "/news", "/pricing"]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(response.body, /<h1[ >]/, path);
    assert.doesNotMatch(response.body, /<div id="root"><\/div>/, path);
    assert.match(response.body, /<title>Foundry<\/title>/);
    assert.match(response.body, /rel="canonical" href="https:\/\/joinfoundry.xyz/);
    assert.equal((response.body.match(/name="description"/g) || []).length, 1);
    assert.equal((response.body.match(/rel="canonical"/g) || []).length, 1);
    security(response); checks++;
  }
  // Refresh must paint the actual homepage, not the separate text-document layout.
  const home = await get("/");
  const homeDocument = new JSDOM(home.body).window.document;
  assert.ok(homeDocument.querySelector(".site-header.foundry-home-header .primary-navigation"));
  assert.ok(homeDocument.querySelector("#root > .foundry-home-content > main > .foundry-home-page"));
  assert.equal(homeDocument.querySelectorAll("h1").length, 1);
  assert.ok(homeDocument.querySelector('.foundry-home-hero[data-visual="still"] .foundry-vortex-still[src="/media/foundry-vortex-still.svg"]'));
  assert.equal(homeDocument.querySelectorAll(".foundry-stage-group").length, 4);
  assert.equal(homeDocument.querySelectorAll(".foundry-stage-total").length, 4);
  assert.ok(homeDocument.querySelector('.foundry-home-primary[href="/register?app=foundry&next=%2Fprojects%2Fnew"]'));
  assert.ok(homeDocument.querySelector(".foundry-home-collaboration .foundry-collaboration-example"));
  assert.ok(homeDocument.querySelector('.foundry-home-footer a[href="/privacy"]'));
  assert.ok(homeDocument.querySelector('head link[rel="stylesheet"][href^="/assets/"]'));
  assert.equal(homeDocument.querySelector("main.prose-page"), null);
  assert.equal(calls.some(call => call.path.includes("session") || call.path.includes("metrics")), false);
  const homeHead = await get("/", "joinfoundry.xyz", "HEAD");
  assert.equal(homeHead.status, 200); assert.equal(homeHead.body, ""); checks++;
  const about = await get("/about.md");
  assert.equal(about.status, 200); assert.match(about.headers["content-type"], /text\/markdown/);
  assert.match(about.body, /^# About Foundry/); assert.match(about.body, /People Remain Responsible/); assert.doesNotMatch(about.body, /<!doctype/i);
  assert.match(about.headers.link, /rel="canonical"/); checks++;
  const terms = await get("/terms.md"); assert.match(terms.body, /Current public policy text/); checks++;
  for (const path of ["/projects", "/people/public", "/projects/afterlight", "/learning", "/learning/resources", "/learning/courses/public", "/marketplace/products/public", "/stores/public", "/crews/public", "/portfolio/public"]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(response.body, /Actual public body &lt;script&gt;bad\(\)&lt;\/script&gt;/);
    assert.doesNotMatch(response.body, /<script>bad/);
    assert.match(response.body, /&lt;Avery &amp; &quot;Studio&quot;&gt;/);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.match(response.body, /<title>Foundry<\/title>/); checks++;
  }
  for (const path of ["/workspace/account", "/workspace/courses/public/preview", "/administration", "/learning/courses/public/tests/test", "/demo/checkout/example", "/learning/reviews"]) {
    const response = await get(path); assert.equal(response.status, 200, path); assert.match(response.headers["x-robots-tag"], /noindex/); assert.match(response.body, /<div id="root"><\/div>/); checks++;
  }
  const protectedLesson = await get("/learning/courses/public/lessons/paid-lesson");
  assert.equal(protectedLesson.status, 404); assert.match(protectedLesson.body, /<div id="root"><\/div>/); assert.match(protectedLesson.headers["x-robots-tag"], /noindex/); checks++;
  const publicLesson = await get("/learning/courses/public/lessons/first");
  assert.match(publicLesson.body, /Actual public body/); assert.match(publicLesson.headers["x-robots-tag"], /noindex/); checks++;
  for (const path of ["/people/private", "/projects/missing", "/portfolio/missing", "/this-route-does-not-exist"]) {
    const response = await get(path); assert.equal(response.status, 404, path); assert.match(response.headers["x-robots-tag"], /noindex/); assert.doesNotMatch(response.body, /Actual public body/); checks++;
  }
  const broken = await get("/people/broken"); assert.equal(broken.status, 503); assert.equal(broken.headers["cache-control"], "no-store"); checks++;
  const query = await get("/people/public?ignored=1"); assert.match(query.headers["x-robots-tag"], /noindex/); assert.match(query.body, /rel="canonical" href="https:\/\/joinfoundry.xyz\/people\/public"/); checks++;
  for (const path of ["/alloy", "/alloy/messages/a?messageId=b&thread=c#d", "/alloy/spaces/hub/rooms"]) {
    const response = await get(path); assert.equal(response.status, 200); assert.match(response.body, /<title>Alloy<\/title>/); assert.match(response.body, /href="\/media\/alloy-emblem.svg\?v=amber"/); assert.match(response.headers["x-robots-tag"], /noindex/); checks++;
  }
  const dom = new JSDOM("");
  const xml = body => { const document = new dom.window.DOMParser().parseFromString(body, "application/xml"); assert.equal(document.querySelector("parsererror"), null); assert.equal(document.documentElement.namespaceURI, "http://www.sitemaps.org/schemas/sitemap/0.9"); return document; };
  const sitemapCallBoundary = calls.length;
  const index = await get("/sitemap.xml"); assert.equal(index.status, 200); assert.match(index.headers["content-type"], /application\/xml/);
  const children = [...xml(index.body).querySelectorAll("loc")].map(node => node.textContent);
  assert.equal(new Set(children).size, children.length); assert.equal(children.length, 4);
  const urls = [];
  for (const child of children) {
    assert.ok(child.startsWith("https://joinfoundry.xyz/sitemaps/"));
    const response = await get(new URL(child).pathname); assert.equal(response.status, 200);
    const values = [...xml(response.body).querySelectorAll("loc")].map(node => node.textContent);
    urls.push(...values); assert.ok(values.length <= 1000);
    for (const value of values) { assert.equal(new URL(value).origin, "https://joinfoundry.xyz"); assert.equal(new URL(value).search, ""); assert.equal(new URL(value).hash, ""); }
    checks++;
  }
  assert.equal(new Set(urls).size, urls.length); assert.ok(!urls.some(url => /workspace|alloy|lessons|tests|sign-in/.test(url)));
  const validManifest = structuredClone(activeManifest);
  for (const manifest of [
    { ...validManifest, index: { ...validManifest.index, key: "private/asset.xml" } },
    { ...validManifest, files: [...validManifest.files, validManifest.files[0]] },
    { ...validManifest, files: validManifest.files.map(file => ({ ...file, bytes: 0 })) },
    { ...validManifest, index: { ...validManifest.index, sha256: "0".repeat(64) } },
  ]) {
    await bucket.put("public-discovery/v1/current.json", JSON.stringify(manifest));
    assert.equal((await get("/sitemap.xml")).status, 503); checks++;
  }
  await bucket.put("public-discovery/v1/current.json", JSON.stringify(validManifest));
  for (const path of ["/sitemaps/people-2.xml", "/sitemaps/invalid-1.xml", "/sitemaps/people-0.xml"]) assert.equal((await get(path)).status, 404);
  // The pre-generated snapshot is independent of application availability and
  // changes only when the separate publisher activates a new complete snapshot.
  withdrawn = true;
  assert.equal((await get("/sitemap.xml")).status, 200);
  assert.equal(xml((await get("/sitemaps/people-1.xml")).body).querySelectorAll("url").length, 1);
  assert.equal(calls.length, sitemapCallBoundary, "Sitemap delivery called the application backend");
  await publishSnapshot(true);
  assert.equal((await get("/sitemaps/people-1.xml")).status, 404);
  assert.equal((await get(`/sitemaps/${validManifest.generation}/people-1.xml`)).status, 200);
  assert.equal(calls.length, sitemapCallBoundary, "Snapshot delivery called the application backend");
  assert.equal((await get("/people/public")).status, 404); withdrawn = false; checks++;
  const robots = await get("/robots.txt"); assert.match(robots.headers["content-type"], /text\/plain/); assert.match(robots.body, /Content-Signal: search=yes, ai-input=yes, ai-train=yes/); assert.doesNotMatch(robots.body, /ai-train=no|ai-input=no|search=no/);
  assert.match(robots.body, /Sitemap: https:\/\/joinfoundry.xyz\/sitemap.xml/);
  const groups = []; let group = { agents: [], rules: [] };
  for (const line of robots.body.split("\n")) {
    const match = /^(User-agent|Allow|Disallow):\s*(.*)$/i.exec(line); if (!match) continue;
    if (match[1].toLowerCase() === "user-agent") { if (group.rules.length) { groups.push(group); group = { agents: [], rules: [] }; } group.agents.push(match[2]); }
    else group.rules.push({ allow: match[1].toLowerCase() === "allow", value: match[2] });
  }
  groups.push(group);
  for (const agent of ["Googlebot", "Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "PerplexityBot", "Applebot-Extended", "UnknownBot"]) {
    const candidates = groups.filter(group => group.agents.some(value => value === "*" || agent.toLowerCase().includes(value.toLowerCase())));
    const specific = candidates.filter(group => group.agents.some(value => value !== "*" && agent.toLowerCase().includes(value.toLowerCase())));
    const rules = (specific.length ? specific : candidates).flatMap(group => group.rules);
    const allowed = path => rules.filter(rule => new RegExp("^" + rule.value.split("*").map(value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")).test(path)).sort((a, b) => b.value.length - a.value.length || Number(b.allow) - Number(a.allow))[0]?.allow !== false;
    assert.equal(allowed("/people/public"), true, agent); assert.equal(allowed("/alloy/messages/private"), false, agent); assert.equal(allowed("/workspace/account"), false, agent); assert.equal(allowed("/projects?q=private"), false, agent);
  }
  checks++;
  for (const [path, expression] of [["/llms.txt", /^# Foundry/], ["/agents.txt", /v1.0 draft/]]) { const response = await get(path); assert.equal(response.status, 200); assert.match(response.headers["content-type"], /text\/plain/); assert.match(response.body, expression); assert.doesNotMatch(response.body, /<!doctype/i); checks++; }
  assert.doesNotMatch((await get("/agents.txt")).body, /^(Protocols|Authorization|MCP|Skills|A2A):/m);
  const build = await readFile("dist/index.html", "utf8"); const script = build.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
  const count = calls.length;
  for (const [path, type] of [[script, "javascript"], ["/media/foundry-mark.webp", "image/webp"]]) { const response = await get(path); assert.equal(response.status, 200); assert.ok(response.headers["content-type"].includes(type)); security(response); checks++; }
  assert.equal(calls.length, count);
  for (const path of ["/sitemap.xml", "/robots.txt", "/people/public", "/about.md", "/alloy/messages/example"]) { const response = await get(path, "joinfoundry.xyz", "HEAD"); assert.equal(response.status, 200); assert.equal(response.body, ""); checks++; }
  for (const [path, target] of [["/products/public", "https://joinfoundry.xyz/marketplace/products/public"], ["/community/products/public", "https://joinfoundry.xyz/marketplace/products/public"], ["/learning/tools", "https://joinfoundry.xyz/marketplace?categories=tools-utilities"]]) { const response = await get(path); assert.equal(response.status, 301); assert.equal(new URL(response.headers.location).host, new URL(target).host); assert.equal(new URL(response.headers.location).pathname + new URL(response.headers.location).search, new URL(target).pathname + new URL(target).search); checks++; }
  const canonical = await get("/projects?category=games", "www.joinfoundry.xyz"); assert.equal(canonical.status, 301); assert.equal(canonical.headers.location, "https://joinfoundry.xyz/projects?category=games"); checks++;
  const alias = await get("/stores/public_handle"); assert.equal(alias.status, 301); assert.equal(new URL(alias.headers.location).pathname, "/stores/public"); assert.equal(new URL(alias.headers.location).hostname, "joinfoundry.xyz"); checks++;
  const custom = await get("/", "avery.example.test"); assert.match(custom.body, /Independent Practice/); assert.equal(calls.at(-1).path, "/api/portfolio-host/avery.example.test"); checks++;
  const demo = await get("/portfolio/test", "demo.joinfoundry.xyz"); assert.match(demo.body, /Demo Portfolio/); assert.match(demo.headers["x-robots-tag"], /noindex/); assert.equal(calls.at(-1).path, "/api/showcase/domain/portfolio-metadata/test"); assert.match((await get("/robots.txt", "demo.joinfoundry.xyz")).body, /Disallow: \//); checks++;
  assert.ok(calls.every(call => !call.cookie && !call.authorization), "Visitor credentials leaked to the anonymous discovery API");
  console.log(`Passed ${checks} local workerd HTTP cases: initial readable public documents, protected shells, XML and robots policies, withdrawal, Markdown/discovery, branding, credentials, legacy redirects and assets. Synthetic backend responses; not a production crawl or provider verification.`);
} catch (error) {
  await delay(100);
  console.error(log);
  console.error("Synthetic API calls:", JSON.stringify(calls));
  throw error;
} finally {
  if (process.platform === "win32" && worker.exitCode === null) {
    const stop = spawn("taskkill", ["/pid", String(worker.pid), "/t", "/f"], {
      stdio: "ignore",
      windowsHide: true,
    });
    await once(stop, "exit");
  } else {
    worker.kill("SIGTERM");
    if (worker.exitCode === null) await once(worker, "exit");
  }
  await platform.dispose();
  await new Promise((resolve) => fixture.close(resolve));
}
