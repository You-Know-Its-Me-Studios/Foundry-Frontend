import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

// Real production-built UI and Worker HTML with isolated account/API fixtures.
export async function checkAccountMenuBrowser({ port, fixturePort, publicData }) {
  const artifacts = "artifacts/account-menu";
  await mkdir(artifacts, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const destinations = ["/people/public", "/workspace", "/workspace/saved", "/workspace/files", "/workspace/library", "/workspace/billing", "/workspace/settings", "/help"];
  const results = [];
  async function setup(width, height = 900) {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width, height } });
    const state = { actors: { foundry: "public", alloy: "public" }, releaseSession: undefined, holdSession: false, releaseLogout: undefined, holdLogout: false, failLogout: false, closing: false, calls: [] };
    await context.addInitScript(() => {
      window.__accountEvents = [];
      window.addEventListener("foundry-account-changed", event => window.__accountEvents.push(event.detail.application));
    });
    await context.route("**/*", async route => {
      try {
        const request = route.request(), url = new URL(request.url());
        if (url.pathname.startsWith("/api/")) {
          const path = url.pathname.slice(4), application = request.headers()["x-foundry-app"] || "foundry", actor = state.actors[application];
          const data = publicData();
          data.profiles = [
            { ...data.profiles[0], name: "Avery Studio", handle: "avery", avatarMediaId: undefined, avatar: "" },
            { ...data.profiles[0], id: "second", name: "Robin Vale", handle: "robin", avatarMediaId: undefined, avatar: "" },
          ];
          data.session = { profileId: actor };
          const send = (json, status = 200) => route.fulfill({ json, status, headers: { "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true" } });
          if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true", "access-control-allow-headers": "*" } });
          if (path === "/auth/session") {
            if (state.holdSession) await new Promise(resolve => { state.releaseSession = resolve; });
            return send({ application, providers: [], profileId: actor, account: actor ? { id: `fixture-${actor}`, emailVerified: true, onboardingRequired: false } : null, csrfToken: "isolated-account-menu-fixture" });
          }
          if (path === "/auth/logout" || path === "/auth/logout-all") {
            state.calls.push({ path, application, method: request.method() });
            if (state.holdLogout) await new Promise(resolve => { state.releaseLogout = resolve; });
            if (state.failLogout) return send({ error: { code: "STORAGE", message: "Sign-out could not complete. Please retry." } }, 400);
            state.actors.foundry = null;
            if (path === "/auth/logout-all") state.actors.alloy = null;
            return send({ signedOut: true });
          }
          if (path === "/view") return send(data);
          if (path.startsWith("/data/")) return send({ ...data, pages: {}, counts: {} });
          if (path.startsWith("/catalog/")) return send({ items: path.endsWith("people") ? data.profiles : data.projects, total: 1, page: 1, pageSize: 6, related: data });
          if (path === "/placements") return send([]);
          if (path === "/auth/policy-notices") return send([]);
          if (path === "/alloy/summary") return send({ profileId: actor, unread: 3, directUnread: 3, communities: [], conversations: [] });
          if (path.startsWith("/notifications")) return send({ profileId: actor, unread: 2, total: 2, cutoff: "2026-11-03T12:00:00Z", items: [], page: 1, pageSize: 6 });
          if (path === "/workspace/summary") return send({ profileId: actor, areas: [], ownedProjectIds: [], stores: [], attention: [], counts: {} });
          if (path === "/discovery/metrics") return send({ projects: 1, people: 1, products: 0, learning: 0, updatedAt: new Date().toISOString() });
          if (path === "/ready") return send({ status: "ready" });
          if (path.startsWith("/discovery/") || path === "/commerce/pricing" || path === "/marketplace/configuration") {
            const response = await context.request.get(`http://127.0.0.1:${fixturePort}/api${path}${url.search}`);
            return await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true" } });
          }
          // Destination-specific account reads are deliberately unavailable in
          // this fixture; their real error UI must not break global navigation.
          return send({ error: { code: "STORAGE", message: "Account details are unavailable in this isolated menu fixture." } }, 400);
        }
        if (url.origin !== "https://joinfoundry.xyz") return route.abort();
        const response = await context.request.get(`https://127.0.0.1:${port}${url.pathname}${url.search}`, { headers: { Host: "joinfoundry.xyz" } });
        return await route.fulfill({ response });
      } catch (error) {
        if (/Route is already handled/.test(error.message)) return;
        if (state.closing && /closed|disposed/.test(error.message)) return;
        if (route.request().failure() && /Fetch response has been disposed/.test(error.message)) return;
        throw error;
      }
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    return { page, state, errors, close: async () => { state.closing = true; await context.close(); } };
  }
  async function open(page) {
    await page.locator(".account-avatar-button").click();
    await page.getByRole("navigation", { name: "Account menu", exact: true }).waitFor();
    await expect(page.locator(".account-avatar-button")).toHaveAttribute("aria-expanded", "true");
  }
  async function fit(page) {
    return page.locator(".header-account-menu").evaluate(menu => {
      const box = menu.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height, fits: box.left >= 11 && box.right <= innerWidth - 11 && box.top >= 0 && box.bottom <= innerHeight - 11, scrolls: menu.scrollHeight > menu.clientHeight, overflowX: menu.scrollWidth > menu.clientWidth, radius: getComputedStyle(menu).borderRadius, rowFont: getComputedStyle(menu.querySelector('.header-account-group a')).font, rowWeight: getComputedStyle(menu.querySelector('.header-account-group a')).fontWeight };
    });
  }
  try {
    for (const width of [1920, 1280, 768, 390, 320]) {
      const check = await setup(width), { page } = check;
      await page.goto("https://joinfoundry.xyz/projects", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Account menu for Avery Studio" }).waitFor();
      await page.evaluate(() => { window.__accountHeader = document.querySelector(".site-header"); window.__accountDocument = true; });
      await open(page);
      assert.equal(new URL(page.url()).pathname, "/projects", "Avatar navigated instead of opening");
      assert.equal(await page.locator(".header-profile > button").count(), 1);
      assert.equal(await page.locator(".account-avatar-button svg").count(), 0, "Separate chevron remains");
      assert.deepEqual(await page.locator(".header-account-menu a").evaluateAll(nodes => nodes.map(node => node.getAttribute("href"))), destinations);
      assert.equal(await page.locator('.header-account-menu a[href="/workspace/notifications/preferences"]').count(), 0);
      let geometry = await fit(page);
      assert.equal(geometry.fits && !geometry.overflowX, true, JSON.stringify(geometry));
      assert.equal(geometry.radius, "12px");
      results.push({ viewportWidth: width, viewportHeight: 900, ...geometry });
      await page.screenshot({ path: `${artifacts}/${width}-header-menu.png` });
      await page.locator(".header-account-menu").screenshot({ path: `${artifacts}/${width}-menu.png` });
      await page.keyboard.press("Escape");
      await expect(page.locator(".account-avatar-button")).toBeFocused();
      assert.equal(await page.locator(".header-account-menu a").count(), 0);
      await page.keyboard.press("ArrowDown");
      await expect(page.locator(".header-account-identity")).toBeFocused();
      for (const path of destinations.slice(1)) {
        await page.keyboard.press("Tab");
        await expect(page.locator(`.header-account-menu a[href="${path}"]`)).toBeFocused();
      }
      await page.keyboard.press("Tab"); await expect(page.getByRole("button", { name: "Sign Out", exact: true })).toBeFocused();
      await page.keyboard.press("Tab"); await expect(page.getByRole("button", { name: "Sign Out of Both Apps", exact: true })).toBeFocused();
      assert.equal(await page.getByRole("button", { name: "Sign Out of Both Apps", exact: true }).evaluate(node => getComputedStyle(node).outlineStyle === "solid" && parseFloat(getComputedStyle(node).outlineWidth) >= 2), true, "Keyboard focus ring is not visible");
      await page.screenshot({ path: `${artifacts}/${width}-keyboard.png` });
      await page.keyboard.press("Escape");
      await open(page); await page.mouse.click(width / 2, 2);
      assert.equal(await page.locator(".header-account-menu").count(), 0);
      for (const path of [...destinations, "/"]) {
        await open(page);
        if (path === "/") {
          await page.keyboard.press("Escape"); await page.locator(".brand").click();
        } else await page.locator(`.header-account-menu a[href="${path}"]`).click();
        await page.waitForURL(`https://joinfoundry.xyz${path}`);
        await expect(page.locator(".account-avatar-button")).toHaveAttribute("aria-expanded", "false");
        assert.equal(await page.evaluate(() => window.__accountDocument && window.__accountHeader === document.querySelector(".site-header")), true, `Shell replaced: ${path}`);
      }
      await open(page);
      await page.setViewportSize({ width, height: 260 });
      await expect.poll(async () => (await fit(page)).fits).toBe(true);
      geometry = await fit(page);
      assert.equal(geometry.fits && geometry.scrolls && !geometry.overflowX, true, `Short viewport: ${JSON.stringify(geometry)}`);
      await page.getByRole("button", { name: "Sign Out of Both Apps", exact: true }).focus();
      await page.screenshot({ path: `${artifacts}/${width}-short.png` });
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width, height: 700 });
      await page.evaluate(() => document.documentElement.style.fontSize = "30px");
      await open(page);
      geometry = await fit(page);
      assert.equal(geometry.fits && !geometry.overflowX, true, `Large text: ${JSON.stringify(geometry)}`);
      await page.screenshot({ path: `${artifacts}/${width}-large-text.png` });
      assert.deepEqual(check.errors, [], `Page exceptions at ${width}px`);
      await check.close();
    }
    for (const bothApps of [false, true]) {
      const check = await setup(1280), { page, state } = check;
      await page.goto("https://joinfoundry.xyz/projects", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Account menu for Avery Studio" }).waitFor();
      await open(page);
      state.failLogout = true; state.holdLogout = true;
      const action = page.getByRole("button", { name: bothApps ? "Sign Out of Both Apps" : "Sign Out", exact: true });
      await action.click();
      await expect.poll(() => Boolean(state.releaseLogout)).toBe(true);
      await expect(page.getByRole("button", { name: "Sign Out", exact: true })).toBeDisabled();
      await expect(page.getByRole("button", { name: "Sign Out of Both Apps", exact: true })).toBeDisabled();
      assert.equal(state.calls.length, 1);
      await page.screenshot({ path: `${artifacts}/${bothApps ? "all" : "app"}-pending.png` });
      state.holdLogout = false; state.releaseLogout();
      await page.getByRole("alert").filter({ hasText: "Sign-out could not complete" }).waitFor();
      assert.equal(new URL(page.url()).pathname, "/projects", "Failed sign-out claimed success");
      assert.deepEqual(await page.evaluate(() => window.__accountEvents), []);
      await page.screenshot({ path: `${artifacts}/${bothApps ? "all" : "app"}-error.png` });
      state.failLogout = false;
      await action.click();
      await page.waitForURL("https://joinfoundry.xyz/sign-in?app=foundry");
      assert.deepEqual(state.calls, Array(2).fill({ path: bothApps ? "/auth/logout-all" : "/auth/logout", application: "foundry", method: "POST" }));
      const applications = await page.evaluate(() => [...new Set(window.__accountEvents)].sort());
      assert.deepEqual(applications, bothApps ? ["alloy", "foundry"] : ["foundry"]);
      assert.equal(state.actors.alloy, bothApps ? null : "public");
      assert.deepEqual(check.errors, []);
      await check.close();
    }
    const check = await setup(390), { page, state } = check;
    state.holdSession = true;
    await page.goto("https://joinfoundry.xyz/projects", { waitUntil: "domcontentloaded" });
    await page.locator(".header-account-loading").waitFor();
    assert.equal(await page.locator(".header-account-slot").innerText(), "Checking sign-in…");
    const pending = await page.locator(".header-account-slot").boundingBox();
    await expect.poll(() => Boolean(state.releaseSession)).toBe(true);
    state.holdSession = false; state.releaseSession();
    await page.getByRole("button", { name: "Account menu for Avery Studio" }).waitFor();
    assert.deepEqual(await page.locator(".header-account-slot").boundingBox(), pending, "Account slot shifted after session restoration");
    await open(page);
    state.actors.foundry = "second";
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("foundry-account-changed", { detail: { application: "foundry" } })));
    await page.getByRole("button", { name: "Account menu for Robin Vale" }).waitFor();
    assert.equal(await page.locator(".header-account-menu").count(), 0);
    await open(page);
    assert.equal(await page.locator(".header-account-menu").innerText().then(text => text.includes("Avery")), false);
    await page.keyboard.press("Escape");
    await page.locator(".notification-link").click();
    await page.getByRole("link", { name: /Open notification center/ }).or(page.getByRole("button", { name: /Open notification center/ })).click();
    await page.waitForURL("https://joinfoundry.xyz/workspace/notifications");
    await page.getByRole("link", { name: "Notification preferences", exact: true }).first().click();
    await page.waitForURL("https://joinfoundry.xyz/workspace/notifications/preferences");
    await expect(page.locator('.account-workspace a[href="/workspace/notifications/preferences"]')).toHaveCount(1);
    assert.deepEqual(check.errors, []);
    await check.close();
    await writeFile(`${artifacts}/measurements.json`, JSON.stringify(results, null, 2));
    console.log(`Passed rendered avatar-menu navigation, keyboard/focus, dismissal, reference grouping, short/narrow/large-text fit, pending/error sign-out and real client app/both-app event scope, pending identity, account switching and retained preferences destinations. Isolated API fixtures. Evidence: ${artifacts}`);
  } finally { await browser.close(); }
}
