import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { getPlatformProxy } from "wrangler";
import { JSDOM } from "jsdom";
import { createServer } from "node:http";
import { request as httpRequest } from "node:https";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

// Local workerd + synthetic public metadata. No Cloudflare deployment or live writes.
const calls = [];
let withdrawn = false;
const fixtureAt = "2026-10-30T12:00:00.000Z";
const publicBody = 'Actual public body <script>bad()</script>';
const profile = { id: "public", name: '<Avery & "Studio">', handle: "avery", headline: "Builds tools", bio: publicBody, avatarMediaId: "public-avatar", disciplines: [], skills: [], tools: [], interests: [], projectInterests: [], technologyExperience: [], professionalExperience: [], shippedWork: [], education: [], openness: [], availability: "open", hours: 5, timezone: "UTC", workingHours: "", overlapStart: 9, overlapEnd: 17, compensationPreferences: [], aiWorkflow: [], portfolio: [], visibility: "public", showTimezone: false, notifications: {}, blockedIds: [], onboardingComplete: true, intent: "explore" };
const terms = { ownership: "Author retains ownership", credit: "Named credit", portfolio: "Public work may be shown", payment: "Agreed separately", exit: "Discuss handover", access: "Shared access", departure: "Give notice", review: "Regular review", deliverables: "Working example", hours: 5, duration: "A month" };
const project = { id: "afterlight", ownerId: "public", name: profile.name, tagline: "Public project", overview: publicBody, category: "software", categories: ["web-apps"], stage: "prototype", recruitment: "active", funding: "self-funded", status: "published", visibility: "public", hidden: false, stack: [], platforms: "Web", cover: "", preview: "image", completed: "", nextMilestone: "", aiTools: "", aiResponsibilities: "", humanReview: "", expectations: "", evidence: [], terms, termsHistory: [], createdAt: fixtureAt, updatedAt: fixtureAt };
const role = { id: "sound-designer", projectId: project.id, title: "Sound Designer", discipline: "audio", skills: ["Sound design"], description: "Shape the atmosphere of this public project.", responsibilities: "Create and review the soundscape.", relationship: "ongoing collaborator", status: "open", compensation: { kinds: ["unpaid"], negotiable: false, currency: "USD" }, terms, seats: 1, opportunities: [] };
const publicData = () => ({ schemaVersion: 6, revision: 1, profiles: [profile], projects: [project], roles: [role], applications: [], expressionsOfInterest: [], savedSearches: [], invitations: [], offers: [], memberships: [], updates: [], milestones: [], saved: [], follows: [], notifications: [], media: [], reports: [], blockedPeople: [], session: { profileId: null } });
function representation(path, query) {
  const params = new URLSearchParams(query), resources = [];
  const add = (key, data) => resources.push({ key, data });
  if (path === "/") {
    add('data:home:{"pageSize":1}', publicData());
    add("catalog:true:home", { items: [profile], total: 1, page: 1, pageSize: 3, related: publicData() });
  }
  if (path === "/projects" || path === "/people") add(`catalog:${path === "/people"}:${params}`, { items: path === "/people" ? [profile] : [project], total: 1, page: Number(params.get("page") || 1), pageSize: 6, related: publicData() });
  if (path === "/learning" || path === "/learning/courses") add(`courses:false:${params.get("page") || 1}`, { items: [], total: 0, page: Number(params.get("page") || 1), pageSize: 12 });
  if (path === "/learning/resources") add(`learning:resources:false:${params}`, { items: [], total: 0, page: 1, pageSize: 9 });
  if (path.startsWith("/learning/courses/public")) {
    const first = { id: "first", title: "Public Teaching Lesson", objective: "Learn the public example", format: "written" };
    const overview = { course: { id: "public", ownerId: "public", title: "Published Course", publishedVersion: 1, state: "published", pricingMode: "free" }, details: { title: "Published Course", summary: "Public course summary", description: publicBody + "\n\n## Working Example\n\nActual Markdown content.", outcomes: ["Build the example"], tools: [], prerequisites: "", additionalCosts: "", aiUses: [], buildOriented: false, sections: [], categories: [], disciplines: [], teachesAiWorkflow: false, rightsAttested: true, testedAttested: true, outcomeCompleteAttested: true, reuse: "code-commercial", attribution: "", finishedResult: "", pricing: { mode: "free", amount: 0 }, thumbnailId: "public-course-thumbnail" }, lessons: [first], assessments: [], exercises: [], license: { title: "Public use", text: "Retain credit" }, version: 1, preview: false, entitled: false, enrolled: false };
    add(`${path.includes("/lessons/") ? "course-read-overview" : "course-overview"}:public:undefined:false`, overview);
    if (path.includes("/lessons/")) add("course-lesson:public:1:first:false:true", { lesson: { ...first, body: { type: "doc", content:[{type:"paragraph",content:[{type:"text",text:publicBody}]}] }, transcript: "", referenceIds: [], takeaway: "" }, version: 1, exercises: [], quizzes: [], preview: false });
  }
  if (path.startsWith("/portfolio/")) add("portfolio:public:false", { profile, portfolio: { id: "site", title: "Portfolio", description: publicBody, summary: "Selected work", theme: "editorial", selectedWorkIds: [], contactUrl: "", publishingActive: true } });
  if (path.startsWith("/stores/")) add(`market-store:${path.split("/").at(-1)}:undefined:1`, { id: "public", name: profile.name, ownerId: "public", owner: profile, description: publicBody, products: { items: [], total: 0, page: 1, pageSize: 12 }, alsoOnGlint: [], brandingMediaId: "public-store-branding", supportEmail: "support@example.test", supportText: "Creator support", website: "", sellerDisclosure: "" });
  if (path.startsWith("/marketplace/products/")) add("market-product:public:undefined:false:undefined:1", { product: { id: "public", title: profile.name, summary: "Public product", description: publicBody, category: "tools-utilities", pricing: "free", licenses: [], previews: [{ kind: "image", url: "https://public-assets.example/preview.webp", alt: "Public product preview" }], dependencies: [], platforms: [], deliverables: "Example", compatibility: "Web", state: "published", releaseState: "finished", ownerId: "public", storefrontId: "public", bundleProductIds: [], aiDisclosure: "", documentationUrl: "", updatePolicy: { kind: "all-updates" } }, store: { id: "public", name: "Public Store" }, releases: [], reviews: [], playables: [], policies: { licenses: [], refunds: [] }, licenses: [], refunds: [], pricing: { plans: {} }, pages: {}, rating: { count: 0 }, configuration: {}, purchased: false });
  return { page: { path: path === "/stores/public_handle" ? "/stores/public" : path, ...(path === "/projects/demo-sample" ? { demo: true } : {}), title: path.includes("/roles/") ? role.title : profile.name, description: "Actual public work & evidence", ...(path === "/portfolio/external" ? { redirect: "https://portfolio.example/work#examples" } : path === "/portfolio/profile-fallback" ? { redirect: "/people/public" } : {}), sections: [{ heading: "Overview", paragraphs: [publicBody], links: [{ label: "Creator", href: "/people/public" }] }] }, snapshot: { version: 1, location: path + (query ? `?${query}` : ""), data: publicData(), resources } };
}
// Synthetic public pricing contract for SSR checks; never imported by application code.
const membershipFixture = {
  free: { id: "free", name: "Free", purpose: "Isolated free pricing fixture", monthly: 0, annual: 0, introductions: 15, amityCredits: 25, amityActions: null, storageBytes: 5e9, paidProducts: null, productCommissionBps: 1000, premium: false },
  complete: { id: "complete", name: "Foundry Complete", purpose: "Isolated complete pricing fixture", monthly: 3900, annual: 39000, introductions: 200, amityCredits: 1000, amityActions: null, storageBytes: 250e9, paidProducts: null, productCommissionBps: 300, premium: true }
};
const suiteFixture = {
  "suite-creator": { id: "suite-creator", name: "Creator Suite", category: "suite", summary: "5% Commerce fee and storefront tools.", monthly: 1500, annual: 15000, stackable: false, storageBytes: 100e9, commerceCommissionBps: 500 },
  "suite-alloy": { id: "suite-alloy", name: "Alloy Suite", category: "suite", summary: "400 Amity credits, 75 apps, +100 GB, Team Radar, and Client Review Portals.", monthly: 1500, annual: 15000, stackable: false, storageBytes: 100e9 },
  "suite-live": { id: "suite-live", name: "Live Suite", category: "suite", summary: "5% Live fee and 1,200 min video limits.", monthly: 1500, annual: 15000, stackable: false, liveCommissionBps: 500 }
};
const fixture = createServer((request, response) => {
  calls.push({ path: request.url, cookie: request.headers.cookie, authorization: request.headers.authorization });
  response.setHeader("Content-Type", "application/json");
  const url = new URL(request.url, "http://fixture.local");
  const send = value => response.end(JSON.stringify(value));
  if (url.pathname === "/api/discovery/representation") {
    const path = url.searchParams.get("path"), query = url.searchParams.get("query") || "";
    if (/missing|private|paid-lesson|closed-role/.test(path) || withdrawn || query === "page=99") return response.writeHead(404).end("{}");
    if (/broken/.test(path)) return response.end("not json");
    return send(representation(path, query));
  }
  if (url.pathname === "/api/discovery/page") {
    const path = url.searchParams.get("path");
    if (/missing|private|paid-lesson/.test(path) || withdrawn) return response.writeHead(404).end("{}");
    if (/broken/.test(path)) return response.end("not json");
    return send({ path: path === "/stores/public_handle" ? "/stores/public" : path, ...(path === "/projects/demo-sample" ? { demo: true } : {}), title: '<Avery & "Studio">', description: 'Actual public work & evidence', sections: [{ heading: "Overview", paragraphs: ['Actual public body <script>bad()</script>'], links: [{ label: "Creator", href: "/people/public" }] }] });
  }
  if (url.pathname.startsWith("/api/policies/")) return send({ title: "Published Policy", status: "published", effectiveAt: fixtureAt, version: "1", operator: { contact: "support@example.test" }, sections: [{ id: "published", title: "Actual Published Terms", paragraphs: ["Current public policy text from the policy service."] }] });
  if (url.pathname === "/api/news") return send({ items: [{ id: "story", sourceId: "fixture", title: "Public news", publisher: "Publisher", excerpt: "Public excerpt", author: "Original Author", publishedAt: fixtureAt, topics: [], url: "https://publisher.example/story", license: { attribution: "Original credit", attributionUrl: "https://publisher.example/story", label: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/", modified: true, notice: "Original notice" } }], total: 1, page: 1, pageSize: 20 });
  if (["/api/commerce/pricing", "/api/discovery/pricing"].includes(url.pathname)) return send({ pricing: { activeTiers: ["free", "complete"], memberships: membershipFixture, suites: suiteFixture, recurringAddons: { ...suiteFixture, "addon-storage-250": { id: "addon-storage-250", name: "+250 GB R2 Storage", category: "storage", summary: "Stackable 250 GB R2 storage.", monthly: 1000, annual: 10000, stackable: true, storageBytes: 250e9 } }, freeIntroductions: 15, plusIntroductions: 200, plusMonthly: 3900, plusAnnual: 39000, marketplaceFeeBps: 1000, supportFeeBps: 500 } });
  if (url.pathname === "/api/marketplace/configuration") return send({ pricing: { plans: { standard: { name: "Standard", monthly: 0, allowance: 2, commissionBps: 1000 } } } });
  if (url.pathname === "/api/portfolio-host/external.example.test") return send({ destination: { mode: "external", url: "https://portfolio.example/work" }, profile: { name: "Avery & Co" } });
  if (url.pathname === "/api/portfolio-host/previous.example.test") return send({ destination: { mode: "foundry", url: "/portfolio/public" }, profile: { name: "Avery & Co" } });
  if (url.pathname === "/api/media/public-file/url") return send({url:`http://127.0.0.1:${fixturePort}/api/media/public-file/content`});
  if (url.pathname === "/api/media/public-file/content") { response.setHeader("Content-Type","text/html");return response.end("attachment fixture"); }
  if (url.pathname.startsWith("/api/portfolio-host/")) return send({ profile: { name: "Avery & Co", bio: "Selected work", avatar: "/media/foundry-f.png", portfolio:[{id:"work",mediaId:"public-file"}] }, portfolio: { title: "Independent Practice", description: "Interfaces and research",selectedWorkIds:["work"] } });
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
  for (const [kind, path] of [["people", "/people/public"], ["courses", "/learning/courses/public"], ["roles", "/projects/afterlight/roles/sound-designer"]]) {
    if (excludePeople && kind === "people") continue;
    const file = await store(`${kind}-1.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://joinfoundry.xyz${path}</loc><lastmod>2026-10-31T12:00:00.000Z</lastmod></url></urlset>`);
    files.push({ ...file, path: `/sitemaps/${generation}/${kind}-1.xml` });
  }
  const index = await store("index.xml", `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.map(file => `<sitemap><loc>https://joinfoundry.xyz/sitemaps/${file.path.split("/").at(-1)}</loc></sitemap>`).join("")}</sitemapindex>`);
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
    "--local-protocol",
    "https",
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

function get(path, host = "joinfoundry.xyz", method = "GET", extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        rejectUnauthorized: false,
        headers: {
          Host: host,
          Accept: "text/html",
          Cookie: "test=private",
          Authorization: "Bearer synthetic",
          ...extraHeaders,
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
  assert.equal(response.headers["strict-transport-security"], "max-age=31536000; includeSubDomains");
  const policy = response.headers["content-security-policy"];
  assert.match(policy, /script-src 'self'/);
  // JavaScript eval and inline scripts stay blocked; only WebAssembly compilation is allowed.
  assert.doesNotMatch(policy, /script-src(?:-elem|-attr)?[^;]*'(?:unsafe-inline|unsafe-eval)'/);
  assert.match(policy, /script-src [^;]*'wasm-unsafe-eval'/);
  assert.match(policy, /connect-src 'self' https:\/\/cloudflareinsights\.com https:\/\/www\.clarity\.ms https:\/\/\*\.clarity\.ms https:\/\/api\.joinfoundry\.xyz wss:\/\/api\.joinfoundry\.xyz https:\/\/\*\.r2\.cloudflarestorage\.com https:\/\/\*\.mux\.com https:\/\/storage\.googleapis\.com https:\/\/api\.stripe\.com https:\/\/js\.stripe\.com/);
  assert.match(policy, /script-src [^;]*https:\/\/www\.clarity\.ms https:\/\/\*\.clarity\.ms/);
  assert.match(policy, /frame-src 'self' https:\/\/verify\.didit\.me https:\/\/api\.joinfoundry\.xyz https:\/\/downloads\.joinfoundry\.xyz https:\/\/games\.joinfoundry\.xyz https:\/\/challenges\.cloudflare\.com https:\/\/js\.stripe\.com https:\/\/hooks\.stripe\.com(?:;|$)/);
  assert.doesNotMatch(policy, /foundry-delivery-dev\.youknowitsmestudios\.workers\.dev/);
  assert.match(policy, /script-src [^;]*https:\/\/challenges\.cloudflare\.com https:\/\/js\.stripe\.com/);
  for (const directive of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'"])
    assert.ok(policy.split(";").map(value => value.trim()).includes(directive));
  if (!response.headers["content-type"]?.includes("text/html")) return;
  for (const script of new JSDOM(response.body).window.document.querySelectorAll("script:not([src]):not([type='application/json']):not([type='application/ld+json'])")) {
    const hash = createHash("sha256").update(script.textContent).digest("base64");
    assert.ok(policy.includes(`'sha256-${hash}'`), "The emitted initial script must match the enforced CSP hash");
  }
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
  for (const path of ["/", "/about", "/testing", "/help/foundry/how-it-works", "/guidelines", "/help", "/learning/start/work", "/terms", "/privacy", "/pricing", "/roadmap", "/help/developers/mcp", "/biometric-data-policy"]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(response.body, /<h1[ >]/, path);
    assert.doesNotMatch(response.body, /<div id="root"><\/div>/, path);
    const documentTitle = new JSDOM(response.body).window.document.title;
    if (path === "/") assert.equal(documentTitle, "Foundry | Build, Test, Ship & Play Software and Games");
    else assert.match(documentTitle, /.+ \| Foundry$/, path);
    assert.notEqual(documentTitle, "Foundry", path);
    assert.match(response.body, /rel="canonical" href="https:\/\/joinfoundry.xyz/);
    assert.equal((response.body.match(/name="description"/g) || []).length, 1);
    assert.equal((response.body.match(/rel="canonical"/g) || []).length, 1);
    security(response); checks++;
  }
  // Refresh must paint the actual homepage, not the separate text-document layout.
  const home = await get("/");
  const homeDocument = new JSDOM(home.body).window.document;
  const peopleRegion = homeDocument.querySelector('.front-people');
  assert.ok(peopleRegion, "Homepage SSR includes the public people section");
  assert.equal(peopleRegion.querySelector('[role="status"]'), null, "SSR seeds the actual public people response");
  assert.equal(peopleRegion.querySelectorAll('.browse-person-card').length, 1, "SSR includes the single public fixture profile");
  checks++;
  const styles = [...homeDocument.querySelectorAll('link[rel="stylesheet"]')].map(link => link.getAttribute("href"));
  const css = (await Promise.all(styles.map(path => get(path)))).map(response => response.body).join("\n");
  const faces = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(match => match[1]);
  for (const weight of [400, 500, 600, 700]) {
    const matches = faces.filter(face => !/font-style:\s*italic/.test(face) && /font-family:\s*["']?IBM Plex Sans["']?\s*;/.test(face) && new RegExp(`font-weight:\\s*${weight}\\s*;`).test(face));
    assert.equal(matches.length, 1, `One authoritative IBM Plex Sans ${weight} face is required`);
    // Fonts ship as separate hashed assets (not inlined) to keep the initial CSS small.
    const source = matches[0].match(/url\(["']?(\/assets\/[^"')]+\.woff2)["']?\)/)?.[1];
    assert.ok(source, `IBM Plex Sans ${weight} must be a built font asset`);
    assert.equal((await get(source)).status, 200, `IBM Plex Sans ${weight} asset must be served`);
    assert.deepEqual(await readFile(`dist${source}`), await readFile(`node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-${weight}-normal.woff2`), `Use the approved IBM Plex Sans ${weight} font`);
    checks++;
  }
  // Text-first font preload policy: preload body/UI weights (IBM Plex Sans 400 and 600)
  // ahead of display headings (IBM Plex Sans Condensed 600), reusing the exact hashed
  // Vite assets from CSS with font-display: swap.
  const fontPreloads = [...homeDocument.querySelectorAll('link[rel="preload"][as="font"]')];
  assert.equal(fontPreloads.length, 3, "Preload only the primary body, label and heading fonts");
  for (const [slug, label] of [
    ["ibm-plex-sans-latin-400-normal-", "IBM Plex Sans 400 body"],
    ["ibm-plex-sans-latin-600-normal-", "IBM Plex Sans 600 label"],
    ["ibm-plex-sans-condensed-latin-600-normal-", "IBM Plex Sans Condensed 600 display"],
  ]) {
    const preload = fontPreloads.find(link => link.href.includes(slug));
    assert.ok(preload, `Preload ${label}`);
    assert.match(preload.getAttribute("href"), /^\/assets\/.+\.woff2$/);
    assert.equal(preload.getAttribute("type"), "font/woff2");
    assert.ok(preload.hasAttribute("crossorigin"));
    assert.ok(css.includes(preload.getAttribute("href")), "Preload and CSS use the same font URL");
  }
  assert.ok(
    faces
      .filter(face => !/Fallback/.test(face) && /IBM Plex (?:Sans|Mono)/.test(face))
      .every(face => /font-display:\s*swap/.test(face)),
    "Foundry, Alloy, and Glint text must remain visible while fonts download",
  );
  checks++;
  assert.equal(homeDocument.querySelector("#root > nav.app-rail.foundry-rail"), null);
  assert.equal(homeDocument.querySelector(".phone-tabs"), null);
  assert.equal(homeDocument.querySelector(".foundry-home-header"), null);
  assert.ok(homeDocument.querySelector('#root > header.family-bar.family-bar-marketing a.family-app-is-foundry[href="/"]'));
  assert.ok(homeDocument.querySelector('#root > header.family-bar.family-bar-marketing a[href="/pricing"]'));
  assert.ok(homeDocument.querySelector("#root > .foundry-home-content > main > .foundry-home-page"));
  assert.equal(homeDocument.querySelectorAll("h1").length, 1);
  assert.ok(homeDocument.querySelector('.front-lead .front-lead-copy h1'));
  assert.equal(homeDocument.querySelectorAll('.foundry-vortex,canvas').length,0);
  assert.ok(homeDocument.querySelector('.front-hero-actions a[href="/register?app=foundry"]'));
  assert.equal(homeDocument.querySelectorAll(".front-lead .front-doorway-card").length, 0);
  assert.equal(homeDocument.querySelector(".front-aurora"), null);
  assert.equal(homeDocument.querySelector(".foundry-home-page .alloy-showcase"), null);
  assert.equal(homeDocument.querySelectorAll('.front-pillars [role="tab"]').length, 4);
  assert.ok(homeDocument.querySelector('.foundry-footer a[href="/privacy"]'));
  assert.ok(homeDocument.querySelector('head link[rel="stylesheet"][href^="/assets/"]'));
  assert.equal(homeDocument.querySelector("main.prose-page"), null);
  assert.equal(calls.some(call => call.path.includes("session") || call.path.includes("metrics")), false);
  const homeHead = await get("/", "joinfoundry.xyz", "HEAD");
  assert.equal(homeHead.status, 200); assert.equal(homeHead.body, ""); checks++;
  const about = await get("/about.md");
  assert.equal(about.status, 200); assert.match(about.headers["content-type"], /text\/markdown/);
  assert.match(about.body, /^# About Foundry/); assert.match(about.body, /Who Foundry Is NOT For/); assert.doesNotMatch(about.body, /<!doctype/i);
  assert.match(about.headers.link, /rel="canonical"/); checks++;
  const terms = await get("/terms.md"); assert.match(terms.body, /Current public policy text/); checks++;
  for (const path of ["/people/public", "/projects/afterlight", "/learning/courses/public", "/marketplace/products/public", "/stores/public", "/portfolio/public"]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    const publicDocument = new JSDOM(response.body).window.document;
    const snapshot = JSON.parse(publicDocument.querySelector("#foundry-public-snapshot").textContent);
    assert.equal(snapshot.data.profiles[0].bio, publicBody, path);
    assert.doesNotMatch(response.body, /<script>bad/);
    assert.match(response.body, /&lt;Avery &amp; &quot;Studio&quot;&gt;/);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(publicDocument.title, `${profile.name} | Foundry`, path); checks++;
  }
  for (const [path, location] of [
    ["/learning", "https://joinfoundry.xyz/learning/courses"],
    ["/learning?kind=guide", "https://joinfoundry.xyz/marketplace?kind=guide"],
    ["/learning/resources", "https://joinfoundry.xyz/marketplace"],
    ["/learning/sessions", "https://joinfoundry.xyz/learning/courses"],
    ["/learning/challenges", "https://joinfoundry.xyz/learning/courses"],
    ["/learning/sprints", "https://glint.joinfoundry.xyz/jams"],
    ["/jams", "https://glint.joinfoundry.xyz/jams"],
    ["/glint/studio/playtests", "https://joinfoundry.xyz/testing"],
    ["/glint/library?tab=playtests", "https://joinfoundry.xyz/workspace/testing"],
    ["/news", "https://joinfoundry.xyz/blog"],
    ["/learning/hive-coding", "https://joinfoundry.xyz/help/foundry/hive-coding"],
    ["/learning/hive-coding.md", "https://joinfoundry.xyz/help/foundry/hive-coding.md"],
    ["/workspace/shortlists", "https://joinfoundry.xyz/workspace/saved"],
    ["/workspace/compare", "https://joinfoundry.xyz/workspace/saved"],
    ["/workspace/proposals", "https://joinfoundry.xyz/workspace/publishing"],
    ["/projects?page=1", "https://joinfoundry.xyz/projects"]
  ]) {
    const response = await get(path); assert.equal(response.status, 301, path); assert.equal(response.headers.location, location, path); checks++;
  }
  for (const [path, location] of [
    ["/studio/playtests", "https://joinfoundry.xyz/testing"],
    ["/library?tab=playtests", "https://joinfoundry.xyz/workspace/testing"]
  ]) {
    const response = await get(path, "glint.joinfoundry.xyz"); assert.equal(response.status, 301, path); assert.equal(response.headers.location, location, path); checks++;
  }
  const second = await get("/projects?page=2"), secondDocument = new JSDOM(second.body).window.document;
  assert.equal(second.status, 200); assert.equal(second.headers["x-robots-tag"], undefined);
  assert.equal(secondDocument.querySelector('meta[name="robots"]').content, "index, follow");
  assert.equal(secondDocument.querySelector('link[rel="canonical"]').href, "https://joinfoundry.xyz/projects?page=2");
  assert.match(secondDocument.title, / – Page 2 \| Foundry$/); checks++;
  // A page past the end of a listing is a plain 404, titled without a page number.
  const pastEnd = await get("/projects?page=99");
  assert.equal(pastEnd.status, 404); assert.equal(new JSDOM(pastEnd.body).window.document.title, "Page Not Found | Foundry"); checks++;
  const filtered = await get("/projects?q=godot");
  assert.equal(filtered.headers["x-robots-tag"], "noindex, follow"); assert.match(filtered.body, /<meta name="robots" content="noindex, follow">/); checks++;
  const demo = await get("/projects/demo-sample"), demoDocument = new JSDOM(demo.body).window.document;
  assert.equal(demo.status, 200); assert.equal(demo.headers["x-robots-tag"], "noindex, follow");
  assert.equal(demoDocument.querySelector('meta[name="robots"]').content, "noindex, follow");
  assert.equal(demoDocument.querySelector('script[type="application/ld+json"]'), null); checks++;
  const product = new JSDOM((await get("/marketplace/products/public")).body).window.document;
  assert.equal(product.querySelector('meta[property="og:site_name"]').content, "Foundry");
  assert.ok(product.querySelector('meta[name="twitter:title"]')); assert.ok(product.querySelector('meta[name="twitter:description"]')); checks++;
  const how = new JSDOM((await get("/help/foundry/how-it-works")).body).window.document;
  const roleResponse = await get("/projects/afterlight/roles/sound-designer");
  const roleDocument = new JSDOM(roleResponse.body).window.document;
  assert.equal(roleResponse.status, 200);
  assert.equal(roleDocument.title, "Sound Designer | Foundry");
  assert.equal(roleDocument.querySelector("h1").textContent, role.title);
  assert.match(roleDocument.querySelector("main").textContent, /Shape the atmosphere/);
  assert.ok(roleDocument.querySelector('a[href="/projects/afterlight#roles"]'));
  assert.equal(roleDocument.querySelector('link[rel="canonical"]').href, "https://joinfoundry.xyz/projects/afterlight/roles/sound-designer");
  assert.equal(roleDocument.querySelector('meta[name="robots"]').content, "index, follow");
  assert.equal(roleDocument.querySelector('script[type="application/ld+json"]'), null);
  const closedRole = await get("/projects/afterlight/roles/closed-role");
  assert.equal(closedRole.status, 404); assert.match(closedRole.headers["x-robots-tag"], /noindex/);
  assert.doesNotMatch(closedRole.body, /Shape the atmosphere/);
  checks += 2;
  assert.match(how.querySelector("h1")?.textContent || "", /How/i);
  assert.equal(how.querySelector("main.prose-page"), null);
  for (const path of ["/projects", "/testing", "/learning/courses", "/pricing"]) {
    const response = await get(path);
    const document = new JSDOM(response.body).window.document;
    assert.equal(response.status, 200, path);
    assert.equal(document.querySelectorAll("main .page-frame").length, 1, path);
    assert.equal(document.querySelectorAll("main h1").length, 1, path);
    assert.ok(document.querySelector('head link[rel="stylesheet"][href^="/assets/"]'), path);
    assert.equal(document.querySelector(".container.news-directory, .how-it-works-panel, .container.pricing-page"), null, path);
    checks++;
  }
  const projectsDocument = new JSDOM((await get("/projects?search=Actual&page=2")).body).window.document;
  assert.ok(projectsDocument.querySelector(".browse-page .browse-layout .project-listing"));
  assert.equal(projectsDocument.querySelector('input[aria-label="Search Projects"]').value, "Actual");
  const initialSnapshot = JSON.parse(projectsDocument.querySelector("#foundry-public-snapshot").textContent);
  assert.equal(initialSnapshot.location, "/projects?search=Actual&page=2");
  assert.ok(initialSnapshot.resources.some(entry => entry.key === "catalog:false:search=Actual&page=2"));
  const courseDocument = new JSDOM((await get("/learning/courses/public")).body).window.document;
  assert.ok(courseDocument.querySelector(".course-overview-main .course-instruction h3"));
  assert.match(courseDocument.querySelector(".course-instruction").textContent, /Working Example/);
  assert.doesNotMatch(courseDocument.querySelector(".course-instruction").textContent, /## Working/);
  const publicThumbnail = new URL(courseDocument.querySelector(".course-thumbnail img").getAttribute("src"));
  assert.equal(publicThumbnail.origin, `http://127.0.0.1:${fixturePort}`);
  assert.equal(publicThumbnail.pathname, "/api/courses/public/files/public-course-thumbnail/content");
  assert.equal(publicThumbnail.searchParams.get("app"), "foundry");
  const productMedia = new JSDOM((await get("/marketplace/products/public")).body).window.document;
  assert.ok(productMedia.querySelector('img[src="https://public-assets.example/preview.webp"]'));
  const mediaIdProfile = await get("/people/public"), mediaIdStore = await get("/stores/public");
  for (const response of [mediaIdProfile, mediaIdStore, await get("/learning/courses/public"), await get("/marketplace/products/public")]) assert.doesNotMatch(response.body, /http:\/\/localhost:3000\/api|https:\/\/api\.joinfoundry\.xyz\/api/, "Initial public media used a static API origin instead of the configured request environment");
  // Current media delivery is an authorization-enforcing API endpoint, not a signed storage URL.
  const avatarSource = new URL(new JSDOM(mediaIdProfile.body).window.document.querySelector(".profile-header img.avatar").getAttribute("src"));
  assert.equal(avatarSource.origin, `http://127.0.0.1:${fixturePort}`);
  assert.equal(avatarSource.pathname, "/api/media/public-avatar/image/128");
  assert.equal(avatarSource.searchParams.get("app"), "foundry");
  const pricingText = new JSDOM((await get("/pricing")).body).window.document.querySelector("main").textContent;
  assert.match(pricingText, /75 project applications per month/);
  assert.match(pricingText, /\+250 GB R2 Storage/);
  checks += 4;
  // Business cards open by unguessable link: served as the application, never indexed.
  for (const path of ["/workspace/account", "/workspace/courses/public/preview", "/learning/courses/public/tests/test", "/card/AbCdEfGhIjKlMnOpQrStUv", "/testing/test-demo-1", "/testing/manage/test-demo-1", "/testing/claims/claim-demo-1"]) {
    const response = await get(path); assert.equal(response.status, 200, path); assert.match(response.headers["x-robots-tag"], /noindex/); assert.match(response.body, /<div id="root">(?:<\/div>|<header class="family-bar family-bar-static")/); assert.doesNotMatch(response.body, /id="foundry-public-snapshot"/); checks++;
  }
  const protectedLesson = await get("/learning/courses/public/lessons/paid-lesson");
  assert.equal(protectedLesson.status, 404); assert.match(protectedLesson.body, /<h1>Page Not Found<\/h1>/); assert.match(protectedLesson.headers["x-robots-tag"], /noindex/); checks++;
  const publicLesson = await get("/learning/courses/public/lessons/first");
  assert.match(publicLesson.body, /Actual public body/); assert.match(publicLesson.headers["x-robots-tag"], /noindex/); checks++;
  for (const path of ["/people/private", "/projects/missing", "/portfolio/missing", "/this-route-does-not-exist"]) {
    const response = await get(path); assert.equal(response.status, 404, path); assert.match(response.headers["x-robots-tag"], /noindex/); assert.doesNotMatch(response.body, /Actual public body/); checks++;
  }
  assert.equal((await get("/alloy")).status, 301); checks++;
  assert.equal((await get("/alloy.md")).status, 404); checks++;
  const broken = await get("/people/broken"); assert.equal(broken.status, 503); assert.equal(broken.headers["cache-control"], "no-store"); checks++;
  const query = await get("/people/public?ignored=1"); assert.match(query.headers["x-robots-tag"], /noindex/); assert.match(query.body, /rel="canonical" href="https:\/\/joinfoundry.xyz\/people\/public"/); checks++;
  for (const path of ["/alloy/messages/a?messageId=b&thread=c#d", "/alloy/spaces/hub/rooms"]) {
    const redirect=await get(path);assert.equal(redirect.status,301);const target=new URL(redirect.headers.location);assert.equal(target.hostname,"alloy.joinfoundry.xyz");
    const response=await get(target.pathname+target.search,target.hostname);assert.equal(response.status,200);assert.equal(new JSDOM(response.body).window.document.title,"Alloy | Foundry");assert.match(response.body,/href="\/media\/foundry-mark\.svg\?v=[a-z0-9-]+"/);if(target.pathname!=="/")assert.match(response.headers["x-robots-tag"],/noindex/);checks++;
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
  assert.equal(new Set(urls).size, urls.length); assert.ok(!urls.some(url => /^\/(?:workspace|alloy|sign-in)(?:\/|$)|\/(?:lessons|tests)(?:\/|$)/.test(new URL(url).pathname)));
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
  const retired = await get(`/sitemaps/${validManifest.generation}/people-1.xml`);
  assert.equal(retired.status, 301); assert.equal(retired.headers.location, "https://joinfoundry.xyz/sitemaps/people-1.xml");
  assert.equal(calls.length, sitemapCallBoundary, "Snapshot delivery called the application backend");
  assert.equal((await get("/people/public")).status, 404); withdrawn = false; checks++;
  const robots = await get("/robots.txt"); assert.match(robots.headers["content-type"], /text\/plain/); assert.doesNotMatch(robots.body, /Content-Signal/); assert.doesNotMatch(robots.body, /ai-train=no|ai-input=no|search=no/);
  assert.match(robots.body, /Sitemap: https:\/\/joinfoundry.xyz\/sitemap.xml/);
  // IndexNow key file: served directly with its exact contents, and not excluded by robots.txt.
  const keyPath = "/fee4b80b6a7d4fbfac0459f20ff95ea3.txt", indexNowKey = await get(keyPath);
  assert.equal(indexNowKey.status, 200); assert.equal(indexNowKey.headers.location, undefined);
  assert.match(indexNowKey.headers["content-type"], /text\/plain/); assert.equal(indexNowKey.body, "fee4b80b6a7d4fbfac0459f20ff95ea3");
  for (const rule of robots.body.split("\n").filter(line => line.startsWith("Disallow: ")).map(line => line.slice(10).replace(/[*$].*$/, "")))
    assert.ok(!rule || !keyPath.startsWith(rule), `robots.txt excludes the IndexNow key with ${rule}`);
  checks++;
  // The same key file on Glint's and Alloy's hosts, and Alloy's robots.txt allows it and its public pages only.
  for (const host of ["glint.joinfoundry.xyz", "alloy.joinfoundry.xyz"]) {
    const response = await get(keyPath, host); assert.equal(response.status, 200, host); assert.match(response.headers["content-type"], /text\/plain/); assert.equal(response.body, "fee4b80b6a7d4fbfac0459f20ff95ea3", host); checks++;
  }
  const alloyRobots = (await get("/robots.txt", "alloy.joinfoundry.xyz")).body;
  for (const rule of ["Allow: /pulse", "Allow: /posts/", "Allow: /people/", `Allow: ${keyPath}`, "Disallow: /"]) assert.ok(alloyRobots.split(/\r?\n/).includes(rule), rule);
  checks++;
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
    assert.equal(allowed("/people/public"), true, agent); assert.equal(allowed("/alloy/messages/private"), false, agent); assert.equal(allowed("/workspace/account"), false, agent);
    // Public query variants must be crawlable to expose their canonical/noindex response.
    assert.equal(allowed("/projects?q=private"), true, agent);
  }
  checks++;
  for (const [path, expression] of [["/llms.txt", /^# Foundry/], ["/agents.txt", /v1.0 draft/]]) { const response = await get(path); assert.equal(response.status, 200); assert.match(response.headers["content-type"], /text\/plain/); assert.match(response.body, expression); assert.doesNotMatch(response.body, /<!doctype/i); checks++; }
  assert.doesNotMatch((await get("/agents.txt")).body, /^(Protocols|Authorization|MCP|Skills|A2A):/m);
  // llms-full.txt is built from the Help Center and guides, and llms.txt links to it.
  assert.match((await get("/llms.txt")).body, /\(https:\/\/joinfoundry\.xyz\/llms-full\.txt\)/);
  const llmsFull = await get("/llms-full.txt"); assert.equal(llmsFull.status, 200); assert.match(llmsFull.headers["content-type"], /text\/plain/);
  assert.match(llmsFull.body, /^# Foundry Help Center and Guides/); assert.match(llmsFull.body, /Source: https:\/\/joinfoundry\.xyz\/help\/glint\/create-a-game\n/); assert.match(llmsFull.body, /Source: https:\/\/joinfoundry\.xyz\/help\/foundry\/hive-coding\n/); checks++;
  const build = await readFile("dist/index.html", "utf8"); const script = build.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
  const count = calls.length;
  for (const [path, type] of [[script, "javascript"], ["/media/foundry-f.png", "image/png"]]) { const response = await get(path); assert.equal(response.status, 200); assert.ok(response.headers["content-type"].includes(type)); security(response); checks++; }
  assert.equal(calls.length, count);
  for (const path of ["/sitemap.xml", "/robots.txt", "/people/public", "/about.md"]) { const response = await get(path, "joinfoundry.xyz", "HEAD"); assert.equal(response.status, 200); assert.equal(response.body, ""); checks++; }
  for (const [path, target] of [["/products/public", "https://joinfoundry.xyz/marketplace/products/public"], ["/community/products/public", "https://joinfoundry.xyz/marketplace/products/public"]]) { const response = await get(path); assert.equal(response.status, 301); assert.equal(new URL(response.headers.location).host, new URL(target).host); assert.equal(new URL(response.headers.location).pathname + new URL(response.headers.location).search, new URL(target).pathname + new URL(target).search); checks++; }
  const tools = await get("/learning/tools"); assert.equal(tools.status, 301); assert.equal(tools.headers.location, "https://joinfoundry.xyz/learning/courses"); checks++;
  const alloyRedirect=await get("/alloy/messages/example");assert.equal(alloyRedirect.status,301);assert.equal(alloyRedirect.headers.location,"https://alloy.joinfoundry.xyz/messages/example");checks++;
  const canonical = await get("/projects?category=games", "www.joinfoundry.xyz"); assert.equal(canonical.status, 301); assert.equal(canonical.headers.location, "https://joinfoundry.xyz/projects?category=games"); checks++;
  const alias = await get("/stores/public_handle"); assert.equal(alias.status, 301); assert.equal(new URL(alias.headers.location).pathname, "/stores/public"); assert.equal(new URL(alias.headers.location).hostname, "joinfoundry.xyz"); checks++;
  const attachment = await get("/portfolio-media/public-file/attachment", "avery.example.test");
  assert.equal(attachment.status,200);assert.match(attachment.headers["content-security-policy"],/sandbox; default-src 'none'/);assert.equal(attachment.headers["content-disposition"],"attachment");assert.equal(attachment.headers["content-type"],"application/octet-stream");checks++;
  const custom = await get("/", "avery.example.test"); assert.match(custom.body, /Independent Practice/); assert.equal(calls.at(-1).path, "/api/portfolio-host/avery.example.test"); checks++;
  for (const [path, host, target] of [["/portfolio/external", "joinfoundry.xyz", "https://portfolio.example/work#examples"], ["/portfolio/external.md", "joinfoundry.xyz", "https://portfolio.example/work#examples"], ["/portfolio/profile-fallback", "joinfoundry.xyz", "https://joinfoundry.xyz/people/public"], ["/", "external.example.test", "https://portfolio.example/work"], ["/", "previous.example.test", "https://joinfoundry.xyz/portfolio/public"]]) {
    for (const method of ["GET", "HEAD"]) { const response = await get(path, host, method); assert.equal(response.status, 302); const actual = new URL(response.headers.location), expected = new URL(target); assert.equal(actual.host, expected.host); assert.equal(actual.pathname + actual.search + actual.hash, expected.pathname + expected.search + expected.hash); if (actual.host !== host) assert.equal(actual.protocol, expected.protocol); assert.equal(response.body, ""); assert.match(response.headers["cache-control"], /private, no-store/); checks++; }
  }
  assert.ok(calls.every(call => !call.cookie && !call.authorization), "Visitor credentials leaked to the anonymous discovery API");
  // A User-Agent alone never selects the agent presentation: this claimed crawler connects from
  // a local address that is in no operator's published list, so it gets the standard page.
  for (const path of ["/about", "/people/public"]) {
    const claimed = await get(path, "joinfoundry.xyz", "GET", { "User-Agent": "Mozilla/5.0; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot" });
    assert.equal(claimed.status, 200, path);
    assert.equal(claimed.headers["x-foundry-representation"], undefined, path);
    assert.match(claimed.body, /id="foundry-public-snapshot"/, path);
    checks++;
  }
  for (const method of ["GET", "HEAD"]) {
    const adsTxt = await get("/ads.txt", "joinfoundry.xyz", method);
    assert.equal(adsTxt.status, 200, `joinfoundry.xyz/ads.txt ${method}`);
    assert.match(adsTxt.headers["content-type"] || "", /^text\/plain;\s*charset=utf-8$/i, `joinfoundry.xyz/ads.txt ${method} content-type`);
    assert.equal(adsTxt.headers["x-content-type-options"], "nosniff");
    assert.equal(adsTxt.headers["strict-transport-security"], "max-age=31536000; includeSubDomains");
    if (method === "GET") {
      assert.match(adsTxt.body, /google\.com,\s*pub-2273116991881774,\s*DIRECT,\s*f08c47fec0942fa0/, "joinfoundry.xyz/ads.txt line");
    } else {
      assert.equal(adsTxt.body, "");
    }
    checks++;
  }
  if (process.env.HEADER_BROWSER_CHECK === "1") {
    const { checkHeaderBrowser } = await import("./test-header-browser.mjs");
    await checkHeaderBrowser({ port, fixturePort, publicData });
  }
  if (process.env.PAGE_FRAME_BROWSER_CHECK === "1") {
    const { checkPageFrameBrowser } = await import("./test-page-frame-browser.mjs");
    await checkPageFrameBrowser({ port, fixturePort, publicData });
  }
  if (process.env.ACCOUNT_MENU_BROWSER_CHECK === "1") {
    const { checkAccountMenuBrowser } = await import("./test-account-menu-browser.mjs");
    await checkAccountMenuBrowser({ port, fixturePort, publicData });
  }
  if (process.env.CSP_BROWSER_CHECK === "1") {
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch({ channel: "chrome", headless: true });
    try {
      const context = await browser.newContext({ ignoreHTTPSErrors: true });
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (!["https://joinfoundry.xyz", "https://alloy.joinfoundry.xyz"].includes(url.origin)) return route.abort();
        const response = await context.request.get(`https://127.0.0.1:${port}${url.pathname}${url.search}`, { headers: { Host: url.hostname } });
        await route.fulfill({ response });
      });
      for (const width of [1280, 390]) {
        const page = await context.newPage();
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(() => {
          window.__enforcedCspViolations = [];
          document.addEventListener("securitypolicyviolation", event => {
            if (event.disposition === "enforce") window.__enforcedCspViolations.push(event.violatedDirective);
          });
        });
        for (const path of ["/", "/help/foundry/how-it-works", "/projects"]) {
          await page.goto(`https://joinfoundry.xyz${path}`, { waitUntil: "networkidle" });
          assert.deepEqual(await page.evaluate(() => window.__enforcedCspViolations), [], `${path} blocked an application script`);
        }
        await page.evaluate(() => { const script = document.createElement("script"); script.textContent = "window.__cspProbe = true"; document.head.appendChild(script); });
        assert.equal(await page.evaluate(() => window.__cspProbe), undefined, "Unapproved inline script executed");
        await page.close();
      }
      console.log("Passed rendered Chrome CSP/startup checks at desktop and narrow widths; unapproved inline execution blocked.");
    } finally { await browser.close(); }
  }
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
