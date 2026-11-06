import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Anonymous release inspection only. No personas, account creation or mutations.
const origin = "https://joinfoundry.xyz";
const api = "https://api.joinfoundry.xyz/api";
const output = "artifacts/transformation/live";
await mkdir(output, { recursive: true });
const evidence = { checkedAt: new Date().toISOString(), routes: [], api: [], assets: [], errors: [], blockedWrites: [] };
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    // These existing POST endpoints are read-only catalog searches.
    const query = request.method() === "POST" && url.origin === new URL(api).origin &&
      /^\/api\/(catalog\/(projects|people)|community\/(resources|challenges|sessions)\/search)$/.test(url.pathname);
    if (["GET", "HEAD", "OPTIONS"].includes(request.method()) || query) return route.continue();
    evidence.blockedWrites.push({ method: request.method(), path: url.pathname });
    return route.abort("blockedbyclient");
  });
  const page = await context.newPage();
  page.on("pageerror", error => evidence.errors.push(error.message));
  let publicWork = [];
  for (const path of ["/work?page=1", "/work?view=feedback", "/work/review-availability"]) {
    const response = await context.request.get(api + path);
    assert.equal(response.status(), 200, path);
    const body = await response.json();
    if (path === "/work?page=1") publicWork = body.items.slice(0, 2).map(work => ({ id: work.id, name: work.name }));
    evidence.api.push({ path, status: response.status(), keys: Object.keys(body) });
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of ["/", "/explore", "/feedback", "/learn", "/alloy", "/work-example", ...publicWork.flatMap(work => [`/work/${encodeURIComponent(work.id)}`, `/projects/${encodeURIComponent(work.id)}`])]) {
      const response = await page.goto(origin + path, { waitUntil: "networkidle" });
      assert.equal(response.status(), 200, path);
      await expect(page.locator("h1").first()).toBeVisible();
      const work = publicWork.find(work => path === `/work/${encodeURIComponent(work.id)}` || path === `/projects/${encodeURIComponent(work.id)}`);
      if (work) await expect(page.locator("h1").first()).toHaveText(work.name);
      if (path === "/") await expect(page.locator("h1")).toHaveText(/Build with AI\.\s*Get better together\./);
      if (path === "/work-example") {
        await page.getByRole("button", { name: "Start 5-minute focus", exact: true }).click();
        await expect(page.getByRole("button", { name: "Pause focus timer", exact: true })).toBeVisible();
        await page.getByRole("button", { name: "Reset timer", exact: true }).click();
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${path} ${width}px overflow`);
      const screenshot = `${path === "/" ? "home" : path.slice(1).replaceAll("/", "-")}-${width}.png`;
      await page.screenshot({ path: `${output}/${screenshot}`, fullPage: true });
      evidence.routes.push({ path, width, status: response.status(), heading: await page.locator("h1").first().innerText(), screenshot });
    }
  }
  // A matching content digest establishes the deployed browser artifact, separately
  // from the hosting build's commit/status record and the runtime route checks.
  const html = await readFile("dist/index.html", "utf8");
  for (const path of [...html.matchAll(/(?:src|href)="(\/assets\/[^\"]+\.(?:js|css))"/g)].map(match => match[1])) {
    const response = await context.request.get(origin + path);
    assert.equal(response.status(), 200, path);
    const digest = value => createHash("sha256").update(value).digest("hex");
    const actual = digest(await response.body()), expected = digest(await readFile(`dist${path}`));
    assert.equal(actual, expected, `Deployed asset differs: ${path}`);
    evidence.assets.push({ path, sha256: actual });
  }
  assert.deepEqual(evidence.errors, [], "Browser runtime errors");
  console.log(`Passed ${evidence.routes.length} live route/viewport inspections, ${evidence.api.length} new API reads and ${evidence.assets.length} exact asset comparisons.`);
} finally {
  await writeFile(`${output}/evidence.json`, JSON.stringify(evidence, null, 2));
  await browser.close();
}
