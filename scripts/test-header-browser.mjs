import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

// Actual production-built React and local workerd HTML. API responses are
// isolated fixtures, so these checks make no claims about production accounts.
export async function checkHeaderBrowser({ port, fixturePort, publicData }) {
  const artifacts = await mkdtemp(join(tmpdir(), "foundry-shared-header-"));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const inventory = ["/", "/projects", "/people", "/marketplace", "/learning", "/news", "/pricing", "/how-it-works"];
  const paths = ["/", "/projects", "/people", "/marketplace", "/learning", "/news", "/pricing", "/how-it-works", "/projects/afterlight"];
  try {
    for (const width of [1920, 1280, 768, 390, 320]) {
      for (const signedIn of [false, true]) {
        const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width, height: 900 } });
        let closing = false;
        let releaseSession;
        const sessionGate = new Promise(resolve => { releaseSession = resolve; });
        await context.route("**/*", async route => {
          try {
          const request = route.request(), url = new URL(request.url());
          if (url.pathname.startsWith("/api/")) {
            const path = url.pathname.slice(4), actor = signedIn ? "public" : null;
            const data = { ...publicData(), session: { profileId: actor } };
            const send = json => route.fulfill({ json, headers: { "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true" } });
            if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true", "access-control-allow-headers": "*" } });
            if (path === "/auth/session") { await sessionGate; return send({ application: request.headers()["x-foundry-app"] || "foundry", providers: [], profileId: actor, account: actor ? { id: "fixture", emailVerified: true, onboardingRequired: false } : null, csrfToken: "isolated-header-fixture" }); }
            if (path === "/view") return send(data);
            if (path.startsWith("/data/")) return send({ ...data, pages: {}, counts: {} });
            if (path.startsWith("/catalog/")) return send({ items: path.endsWith("people") ? data.profiles : data.projects, total: 1, page: 1, pageSize: 6, related: data });
            if (path === "/alloy/summary") return send({ profileId: actor, unread: 3, directUnread: 3, communities: [], conversations: [] });
            if (path.startsWith("/notifications")) return send({ profileId: actor, unread: 2, total: 2, cutoff: "2026-11-03T12:00:00Z", items: [], page: 1, pageSize: 6 });
            if (path === "/workspace/summary") return send({ profileId: actor, areas: [], ownedProjectIds: [], stores: [], attention: [], counts: {} });
            if (path === "/auth/policy-notices") return send([]);
            if (path === "/discovery/metrics") return send({ projects: 1, people: 1, products: 0, learning: 0, updatedAt: new Date().toISOString() });
            const response = await context.request.get(`http://127.0.0.1:${fixturePort}/api${path}${url.search}`);
            return await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "https://joinfoundry.xyz", "access-control-allow-credentials": "true" } });
          }
          if (url.origin !== "https://joinfoundry.xyz") return route.abort();
          const response = await context.request.get(`https://127.0.0.1:${port}${url.pathname}${url.search}`, { headers: { Host: "joinfoundry.xyz" } });
          await route.fulfill({ response });
          } catch (error) {
            // Back/Forward and route changes can cancel an in-flight fixture
            // request before its local proxy response is ready to deliver.
            // Playwright marks that route handled before requestfailed arrives.
            if (/Route is already handled/.test(error.message)) return;
            if (closing && /disposed|closed/.test(error.message)) return;
            if (route.request().failure() && /Fetch response has been disposed/.test(error.message)) return;
            throw error;
          }
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.goto("https://joinfoundry.xyz/", { waitUntil: "domcontentloaded" });
        await page.locator(".site-header .header-account-loading").waitFor();
        await page.waitForFunction(() => !document.querySelector(".site-navigation-toggle")?.disabled);
        const pending = await page.locator(".site-header > .family-bar").boundingBox();
        const pendingSlot = await page.locator(".header-account-slot").boundingBox();
        if (width === 1920 || width === 390) await page.screenshot({ path: join(artifacts, `${width}-${signedIn ? "member" : "guest"}-pending.png`) });
        releaseSession();
        await page.locator(signedIn ? ".header-profile .account-avatar-button" : ".header-sign-in").waitFor();
        await page.evaluate(() => document.fonts.ready);
        const header = await page.locator(".site-header > .family-bar").boundingBox();
        const slot = await page.locator(".header-account-slot").boundingBox();
        assert.deepEqual(header, pending, `Header changed geometry after ${signedIn ? "member" : "guest"} initialization at ${width}`);
        assert.deepEqual(slot, pendingSlot, `Account slot shifted after initialization at ${width}`);
        await page.evaluate(() => { window.__headerNode = document.querySelector(".site-header"); window.__headerDocument = crypto.randomUUID(); });
        const documentId = await page.evaluate(() => window.__headerDocument);
        const geometry = await page.locator(".site-header-inner").boundingBox();
        const policy = await page.locator(".site-header").getAttribute("data-navigation");
        for (const path of paths) {
          if (new URL(page.url()).pathname !== path) {
            if (policy === "collapsed") await page.locator(".site-navigation-toggle").click();
            if (path.startsWith("/projects/")) {
              await page.locator('.primary-navigation a[href="/projects"]').click();
              await page.locator(`main a[href="${path}"]`).first().click();
            } else await page.locator(`.site-navigation a[href="${path}"]`).click();
            await page.waitForURL(`https://joinfoundry.xyz${path}`);
          }
          const activePath = path.startsWith("/projects/") ? "/projects" : path;
          await page.locator(`.site-navigation a[href="${activePath}"][aria-current="page"]`).waitFor({ state: "attached" });
          await page.waitForLoadState("networkidle");
          assert.equal(await page.evaluate(() => window.__headerNode === document.querySelector(".site-header")), true, `Header remounted at ${path}`);
          assert.equal(await page.evaluate(() => window.__headerDocument), documentId, `Document reloaded at ${path}`);
          assert.equal(await page.locator(".site-header").getAttribute("data-navigation"), policy, `Collapse policy changed at ${path}`);
          assert.deepEqual(await page.locator(".site-header-inner").boundingBox(), geometry, `Header frame changed at ${path}`);
          assert.deepEqual(await page.locator(".site-navigation nav a").evaluateAll(nodes => nodes.map(node => new URL(node.href).pathname)), inventory);
          assert.equal(await page.locator(`.site-navigation a[href="${activePath}"]`).getAttribute("aria-current"), "page");
          assert.equal(await page.locator(".site-header > .family-bar, .site-header > .site-section-line").evaluateAll(nodes => nodes.length === 2 && nodes.every(node => node.scrollWidth <= window.innerWidth)), true, `Header overflow at ${width} ${path}`);
          if (width === 1920 || width === 390) await page.screenshot({ path: join(artifacts, `${width}-${signedIn ? "member" : "guest"}-${path.replaceAll("/", "") || "home"}.png`) });
        }
        await page.goBack();
        await page.waitForURL("https://joinfoundry.xyz/projects");
        await page.waitForLoadState("networkidle");
        await page.goForward();
        await page.waitForURL("https://joinfoundry.xyz/projects/afterlight");
        await page.waitForLoadState("networkidle");
        assert.equal(await page.evaluate(() => window.__headerNode === document.querySelector(".site-header") && window.__headerDocument !== undefined), true, "Back/Forward replaced the shared shell");
        if (policy === "collapsed") {
          await page.locator(".site-navigation-toggle").click();
          await page.keyboard.press("Escape");
          assert.equal(await page.locator(".site-navigation-toggle").evaluate(node => node === document.activeElement), true);
          assert.equal(await page.locator(".site-navigation").isVisible(), false);
        }
        if (signedIn) {
          await page.locator(".header-profile .account-avatar-button").click();
          await page.locator(".header-account-menu").waitFor();
          await page.keyboard.press("Escape");
          await page.locator(".notification-menu > button").click();
          await page.getByRole("button", { name: "Open notification center", exact: false }).or(page.getByRole("link", { name: "Open notification center", exact: false })).waitFor();
          await page.keyboard.press("Escape");
          await page.locator(".header-profile .account-avatar-button").click();
          await page.locator('.header-account-menu a[href="/workspace"]').click();
          await page.waitForURL("https://joinfoundry.xyz/workspace");
          assert.equal(await page.evaluate(() => window.__headerNode === document.querySelector(".site-header")), true, "Workspace replaced the shared header");
        }
        assert.deepEqual(errors, [], `Client errors at ${width}/${signedIn}`);
        closing = true;
        await context.close();
      }
      if (width === 1920 || width === 390) {
        const initial = await browser.newContext({ ignoreHTTPSErrors: true, javaScriptEnabled: false, viewport: { width, height: 900 } });
        await initial.route("https://joinfoundry.xyz/**", async route => {
          const url = new URL(route.request().url());
          const response = await initial.request.get(`https://127.0.0.1:${port}${url.pathname}${url.search}`, { headers: { Host: "joinfoundry.xyz" } });
          await route.fulfill({ response });
        });
        const page = await initial.newPage();
        let baseline;
        for (const path of paths) {
          await page.goto(`https://joinfoundry.xyz${path}`, { waitUntil: "networkidle" });
          const frame = await page.locator(".site-header-inner").boundingBox();
          baseline ||= frame;
          assert.deepEqual(frame, baseline, `Initial public header geometry changed on ${path}`);
          assert.deepEqual(await page.locator(".site-navigation nav a").evaluateAll(nodes => nodes.map(node => new URL(node.href).pathname)), inventory);
          await page.screenshot({ path: join(artifacts, `${width}-initial-${path.replaceAll("/", "") || "home"}.png`) });
        }
        await initial.close();
      }
    }
    console.log(`Passed shared-header rendered navigation, stable pending/account geometry, menus, focus return, no reload/remount and overflow checks at 1920, 1280, 768, 390 and 320px. Isolated API fixtures. Screenshots: ${artifacts}`);
  } finally { await browser.close(); }
}
