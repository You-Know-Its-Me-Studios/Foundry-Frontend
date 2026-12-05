import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

// Production-built assets and real Worker documents, with isolated API fixtures.
// No account, purchase or provider mutations are sent to production.
export async function checkPageFrameBrowser({ port, fixturePort, publicData }) {
  const artifacts = "artifacts/page-frames/after";
  await mkdir(artifacts, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const paths = ["/projects", "/learning", "/news", "/pricing", "/how-it-works", "/people", "/marketplace"];
  const measurements = [];
  const staticPages = new WeakSet();
  async function setup(width, { signedIn = false, fullAccess = false, javaScriptEnabled = true } = {}) {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, javaScriptEnabled, viewport: { width, height: 900 } });
    const state = { news: "populated", release: undefined, closing: false };
    await context.route("**/*", async route => {
      try {
        const request = route.request(), url = new URL(request.url());
        if (url.pathname.startsWith("/api/")) {
          const path = url.pathname.slice(4), actor = signedIn ? "public" : null;
          const data = { ...publicData(), session: { profileId: actor } };
          const send = (json, status = 200) => route.fulfill({ json, status, headers: { "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true" } });
          if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true", "access-control-allow-headers": "*" } });
          if (path === "/placements" && request.method() === "POST") return send([]);
          if (path === "/auth/session") return send({ application: "foundry", providers: [], profileId: actor, account: actor ? { id: "fixture", emailVerified: true, onboardingRequired: false } : null, csrfToken: "isolated-page-frame-fixture" });
          if (path === "/view") return send(data);
          if (path.startsWith("/data/")) return send({ ...data, pages: {}, counts: {} });
          if (path.startsWith("/catalog/")) return send({ items: path.endsWith("people") ? data.profiles : data.projects, total: 1, page: 1, pageSize: 6, related: data });
          if (path === "/courses") return send({ items: [] });
          if (path === "/marketplace/products/search") return send({ items: [], total: 0, page: 1, pageSize: 12 });
          if (path === "/alloy/summary") return send({ profileId: actor, unread: 0, directUnread: 0, communities: [], conversations: [] });
          if (path.startsWith("/notifications")) return send({ profileId: actor, unread: 0, total: 0, items: [], page: 1, pageSize: 6 });
          if (path === "/auth/policy-notices") return send([]);
          if (path === "/ready") return send({ status: "ready" });
          if (path === "/news") {
            const mode = state.news;
            if (mode === "pending") await new Promise(resolve => { state.release = resolve; });
            if (mode === "error") return send({ error: "Isolated news failure" }, 400);
            const response = await context.request.get(`http://127.0.0.1:${fixturePort}/api/news`);
            const news = await response.json();
            return send({ ...news, items: mode === "empty" ? [] : news.items, total: mode === "empty" ? 0 : 41, page: Number(url.searchParams.get("page") || 1) });
          }
          if (path === "/commerce/pricing") {
            const response = await context.request.get(`http://127.0.0.1:${fixturePort}/api/commerce/pricing`);
            return send({ ...await response.json(), fullAccess });
          }
          assert.equal(request.method(), "GET", `Unexpected mutation: ${request.method()} ${path}`);
          const response = await context.request.get(`http://127.0.0.1:${fixturePort}/api${path}${url.search}`);
          return await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true" } });
        }
        if (url.origin !== "https://joinfoundry.xyz") return route.abort();
        const response = await context.request.get(`https://127.0.0.1:${port}${url.pathname}${url.search}`, { headers: { Host: "joinfoundry.xyz" } });
        await route.fulfill({ response });
      } catch (error) {
        if (/Route is already handled/.test(error.message)) return;
        if (state.closing && /disposed|closed/.test(error.message)) return;
        if (route.request().failure() && /Fetch response has been disposed/.test(error.message)) return;
        throw error;
      }
    });
    const page = await context.newPage();
    if (!javaScriptEnabled) staticPages.add(page);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    return { context, page, state, errors, close: async () => { state.closing = true; await context.close(); } };
  }
  async function measure(page) {
    await page.locator("main .page-frame").waitFor();
    if (new URL(page.url()).pathname === "/pricing") await page.locator("#marketplace-plans .bento-pricing-card").waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (!staticPages.has(page)) await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.waitForFunction(() => document.querySelector("main .page-frame")?.getBoundingClientRect().width > 0);
    return page.evaluate(() => {
      const node = document.querySelector("main .page-frame");
      const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
      // The header element makes no box of its own; its section line is the last row it draws.
      const header = document.querySelector(".site-header > .site-section-line").getBoundingClientRect();
      return { x: rect.x, width: rect.width, topOffset: rect.top - header.bottom, padding: style.padding, radius: style.borderRadius, border: `${style.borderWidth} ${style.borderColor}`, surface: style.backgroundColor };
    });
  }
  async function navigate(page, path) {
    if (await page.locator(".site-navigation-toggle").isVisible()) await page.locator(".site-navigation-toggle").click();
    await page.locator(`.site-navigation a[href="${path}"]`).click();
    await page.waitForURL(`https://joinfoundry.xyz${path}`);
    await page.waitForLoadState("networkidle");
  }
  async function keyboardFocus(page, control) {
    await control.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await control.evaluate(node => node === document.activeElement && getComputedStyle(node).outlineStyle !== "none"), true, "Control focus is invisible");
  }
  try {
    // Both sides of every shared frame breakpoint, plus desktop and mobile.
    for (const width of [1920, 1280, 1151, 1150, 801, 800, 761, 760, 521, 520, 390, 320]) {
      const check = await setup(width), { page } = check;
      await page.goto("https://joinfoundry.xyz/projects", { waitUntil: "networkidle" });
      await page.evaluate(() => { window.__frameHeader = document.querySelector(".site-header"); window.__frameDocument = true; });
      const baseline = await measure(page);
      for (const path of paths) {
        if (new URL(page.url()).pathname !== path) await navigate(page, path);
        const frame = await measure(page);
        assert.deepEqual(frame, baseline, `Frame differs: ${width}px ${path}`);
        assert.equal(await page.locator("main .page-frame").count(), 1, `Double frame at ${path}`);
        assert.equal(await page.locator("main h1").count(), 1, `Duplicate heading at ${path}`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Horizontal overflow: ${width}px ${path}`);
        assert.equal(await page.evaluate(() => window.__frameDocument && window.__frameHeader === document.querySelector(".site-header")), true, `Shell reloaded at ${path}`);
        if ([1920, 800, 390].includes(width) && paths.indexOf(path) < 5) await page.screenshot({ path: `${artifacts}/${width}-${path.slice(1)}.png`, fullPage: true });
        measurements.push({ viewportWidth: width, path, ...frame });
      }
      await page.goBack(); await page.waitForLoadState("networkidle");
      assert.deepEqual(await measure(page), baseline, "Back changed the frame");
      await page.goForward(); await page.waitForLoadState("networkidle");
      assert.deepEqual(await measure(page), baseline, "Forward changed the frame");
      assert.deepEqual(check.errors, [], `Client errors at ${width}`);
      await check.close();
    }
    for (const width of [1920, 800, 390]) {
      for (const javaScriptEnabled of [false, true]) {
        const check = await setup(width, { javaScriptEnabled }), { page } = check;
        let baseline;
        for (const path of paths.slice(0, 5)) {
          await page.goto(`https://joinfoundry.xyz${path}`, { waitUntil: "networkidle" });
          const frame = await measure(page);
          baseline ||= frame;
          assert.deepEqual(frame, baseline, `Direct ${javaScriptEnabled ? "interactive" : "initial HTML"} frame differs at ${path}`);
          const { viewportWidth, path: measuredPath, ...navigatedFrame } = measurements.find(item => item.viewportWidth === width && item.path === path);
          assert.deepEqual(frame, navigatedFrame, "Initial/direct geometry differs from client navigation");
          await page.reload({ waitUntil: "networkidle" });
          assert.deepEqual(await measure(page), frame, `Refresh changed ${path}`);
          if (!javaScriptEnabled) await page.screenshot({ path: `${artifacts}/${width}-initial-${path.slice(1)}.png`, fullPage: true });
        }
        assert.deepEqual(check.errors, []);
        await check.close();
      }
      for (const fullAccess of [false, true]) {
        const check = await setup(width, { signedIn: true, fullAccess }), { page } = check;
        await page.goto("https://joinfoundry.xyz/pricing", { waitUntil: "networkidle" });
        const frame = await measure(page);
        await page.getByRole("button", { name: "Annual", exact: true }).click();
        assert.equal(await page.getByRole("button", { name: "Annual", exact: true }).getAttribute("aria-pressed"), "true");
        assert.match(await page.locator(".bento-pricing-card").first().innerText(), /\$99.*\/year/s);
        await page.getByRole("button", { name: "Monthly", exact: true }).click();
        assert.match(await page.locator(".bento-pricing-card").first().innerText(), /\$9\.99.*\/month/s);
        assert.equal(await page.getByRole("heading", { name: "Full Access", exact: true }).count(), fullAccess ? 1 : 0);
        assert.equal(await page.locator('.pricing-page a[href="/workspace/billing"]').count(), fullAccess ? 2 : 0);
        await keyboardFocus(page, page.getByRole("button", { name: "Annual", exact: true }));
        assert.deepEqual(await measure(page), frame);
        await navigate(page, "/how-it-works");
        assert.equal(await page.locator(".how-it-works-start").getAttribute("href"), "/projects/new");
        assert.equal(await page.locator(".how-it-works-steps > li").count(), 4);
        const columns = await page.locator(".how-it-works-layout").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length);
        assert.equal(columns, width <= 760 ? 1 : 2);
        for (const id of ["choose", "prepare", "define", "find", "profile", "apply", "agreement", "progress", "creators", "contributors", "collaboration"]) assert.equal(await page.locator(`[id="${id}"]`).count(), 1);
        await keyboardFocus(page, page.locator(".how-it-works-start"));
        await page.screenshot({ path: `${artifacts}/${width}-member-${fullAccess ? "full-access" : "regular"}.png`, fullPage: true });
        assert.deepEqual(check.errors, []);
        await check.close();
      }
    }
    const check = await setup(1280), { page, state } = check;
    await page.goto("https://joinfoundry.xyz/news", { waitUntil: "networkidle" });
    const frame = await measure(page);
    await keyboardFocus(page, page.getByRole("button", { name: "Game Development", exact: true }));
    await page.getByRole("button", { name: "Game Development", exact: true }).click();
    await page.waitForLoadState("networkidle");
    assert.equal(new URL(page.url()).searchParams.get("topic"), "game-development");
    await expect(page.getByRole("button", { name: "Game Development", exact: true })).toHaveAttribute("aria-pressed", "true");
    assert.match(await page.locator(".news-license").innerText(), /Original credit.*CC BY 4\.0.*Excerpt Adapted/s);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForLoadState("networkidle");
    assert.equal(new URL(page.url()).searchParams.get("page"), "2");
    await page.reload({ waitUntil: "networkidle" });
    assert.match(await page.locator('.pagination').innerText(), /Page 2 of 3/);
    await page.goBack(); await page.waitForLoadState("networkidle");
    assert.equal(new URL(page.url()).searchParams.get("page"), null);
    state.news = "pending";
    await page.getByRole("button", { name: "Software Development", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "Loading News" }).waitFor();
    await expect.poll(() => Boolean(state.release)).toBe(true);
    assert.deepEqual(await measure(page), frame, "Pending News escaped the frame");
    state.news = "populated"; state.release();
    await page.waitForLoadState("networkidle");
    await page.locator(".news-story").waitFor();
    state.news = "error";
    // Expire the existing 30-second freshness window without a wall-clock sleep.
    await page.clock.setSystemTime(new Date(Date.now() + 31_000));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.getByRole("button", { name: "Retry", exact: true }).waitFor();
    assert.equal(await page.locator(".news-story").count(), 1, "A failed background refresh discarded retained stories");
    assert.deepEqual(await measure(page), frame);
    state.news = "empty";
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await page.getByRole("heading", { name: "No Stories for These Topics" }).waitFor();
    assert.deepEqual(await measure(page), frame, "Empty News escaped the frame");
    await page.screenshot({ path: `${artifacts}/news-empty.png` });
    state.news = "error";
    await page.getByRole("button", { name: "Game Development", exact: true }).click();
    await page.getByRole("button", { name: "Retry", exact: true }).waitFor();
    assert.deepEqual(await measure(page), frame, "Error News escaped the frame");
    await page.screenshot({ path: `${artifacts}/news-error.png` });
    state.news = "populated";
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await page.locator(".news-story").waitFor();
    assert.deepEqual(check.errors, []);
    await check.close();
    await writeFile(`${artifacts}/measurements.json`, JSON.stringify(measurements, null, 2));
    console.log(`Passed shared page-frame browser checks: 7 routes at 12 widths, initial HTML/direct entry/refresh, persistent shell navigation and history, News loading/error/empty/retry/retention/pagination, Pricing billing toggles and isolated account states, How It Works composition/anchors/focus. Evidence: ${artifacts}`);
  } finally { await browser.close(); }
}
