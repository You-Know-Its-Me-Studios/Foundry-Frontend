import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";

const evidence = "artifacts/redesign-corrections/appearance-files";
const initialPreferences = { revision: 0, appearance: { textSize: "standard", density: "compact", reducedMotion: false }, notifications: { messages: true, mentions: true, communities: {} } };
async function setup(page: Page, scene = "overlays") {
  let preferences = structuredClone(initialPreferences);
  const mutations: any[] = [], unexpected: string[] = [];
  let rejectSave = false, rejectFiles = false;
  const image = fs.readFileSync("public/media/woodland.webp");
  const rows = [1, 2].map(n => ({ key: `media:file-${n}`, id: `file-${n}`, source: "media", kind: "file", name: `Reference ${n}.webp`, mime: "image/webp", size: image.length, state: "stored", inspectionState: "passed", modifiedAt: "2026-11-01T00:00:00Z", createdAt: "2026-10-30T00:00:00Z", folderId: null, starred: false, revision: 1 }));
  await page.route("**/api/**", async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    const json = (value: unknown) => route.fulfill({ json: value });
    if (path === "/api/auth/session") return json({ application: "alloy", csrfToken: "isolated-fixture-token", profileId: "fixture-actor", providers: [], account: { profileId: "fixture-actor", emailVerified: true } });
    if (path === "/api/alloy/preferences") {
      if (req.method() === "PATCH") {
        if (rejectSave) return route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE", message: "Fixture settings unavailable" } } });
        preferences = { ...preferences, revision: preferences.revision + 1, appearance: { ...preferences.appearance, ...req.postDataJSON().appearance } };
      }
      return json(preferences);
    }
    if (path === "/api/alloy/bootstrap") return json({ profileId: "fixture-actor", preferences, templates: [], cursor: 0, messageNotificationsEnabled: true, capabilities: {}, iceServers: [] });
    if (path === "/api/alloy/summary") return json({ profileId: "fixture-actor", unread: 0, directUnread: 0, alerts: [], cursor: 0, messageNotificationsEnabled: true });
    if (path === "/api/alloy/navigation") return json({ conversations: [], communities: [], conversationRequests: [] });
    if (path === "/api/alloy/events") return json({ events: [], cursor: 0 });
    if (path === "/api/auth/devices") return json({ items: [], page: 1, nextPage: null });
    if (path === "/api/auth/mfa") return json({ enabled: false, configured: true, recoveryRemaining: 0, adminRequired: false, recentPrimaryAuthentication: true, setupPending: false, revision: 1 });
    if (path === "/api/auth/identity") return json({ available: true, verified: true, identityRevision: 1, canResume: false, verification: "verified", disclosure: { version: "fixture", text: "Fixture disclosure", privacyUrl: "/privacy", providerPrivacyUrl: "/privacy" } });
    if (path === "/api/auth/alloy/email") return json({ pending: null });
    if (path === "/api/agreements/documents") return json({ accepted: [{ id: "fixture-agreement", title: "Fixture Agreement", at: "2026-11-01", url: "/fixture-document" }], commercial: [], seller: { copies: [] }, projects: [], page: 1, nextPage: null });
    if (path === "/api/membership-tools/alloy-access") return json({ full: false, active: false });
    if (path === "/api/membership-tools/usage") return json({ metrics: [] });
    if (path === "/api/files/retention") return json({ usedBytes: 0, protectedBytes: 0, limitBytes: 1000000000, overQuota: false, policyPending: false, policy: "Fixture policy", files: [], total: 0, products: [], productTotal: 0, listingLimit: 10 });
    if (path === "/api/files") return json({ items: url.searchParams.get("kind") === "folder" ? [] : rows, total: 2, page: 1, pageSize: 50, folder: null, breadcrumbs: [] });
    if (path.endsWith("/content") || /^\/api\/media\/[^/]+\/image\//.test(path)) return route.fulfill({ contentType: "image/webp", body: image, headers: { "Access-Control-Allow-Origin": "http://localhost:5179", "Access-Control-Allow-Credentials": "true" } });
    if (path === "/api/files/references") return json({ used: false, items: [], binConsequence: "Fixture bin consequence", deleteConsequence: "Fixture delete consequence" });
    if (path === "/api/files/open") return json({ lastOpenedAt: "2026-11-01T00:00:00Z" });
    if (path === "/api/files/actions") {
      mutations.push(req.postDataJSON());
      if (rejectFiles) return route.fulfill({ status: 403, json: { error: { code: "PERMISSION", message: "Fixture file access denied" } } });
      return json({});
    }
    unexpected.push(`${req.method()} ${path}`);
    return route.fulfill({ status: 501, json: { error: { code: "FIXTURE_UNHANDLED", message: path } } });
  });
  await page.route("**/alloy/**", async route => {
    if (route.request().resourceType() !== "document") return route.fallback();
    return route.fulfill({ response: await route.fetch({ url: "http://localhost:5179/tests/redesign-regressions/appearance-files.fixture.html" }) });
  });
  await page.goto(`/alloy/fixture?scene=${scene}`);
  await expect(page.getByLabel("Fixture Text Size")).toBeEnabled();
  return { mutations, unexpected, setRejectSave: (value: boolean) => { rejectSave = value; }, setRejectFiles: (value: boolean) => { rejectFiles = value; } };
}

async function preference(page: Page, name: "Text Size" | "Density" | "Motion", value: string | boolean) {
  await expect(page.getByLabel(`Fixture ${name}`)).toBeEnabled();
  // Native modal makes its opener inert. Dispatching the real control's event
  // exercises an external preference update while that overlay remains open.
  const saved = page.waitForResponse(response => response.url().endsWith("/api/alloy/preferences") && response.request().method() === "PATCH");
  await page.getByLabel(`Fixture ${name}`).evaluate((element, next) => {
    if (element instanceof HTMLInputElement) element.click();
    else { (element as HTMLSelectElement).value = String(next); element.dispatchEvent(new Event("change", { bubbles: true })); }
  }, value);
  const response = await saved;
  await expect(page.getByLabel("Fixture Text Size")).toBeEnabled();
  if (response.ok()) {
    // A received PATCH response precedes React's portal commit. Wait for the
    // observable preference on every open overlay before sampling its styles.
    const attribute = { "Text Size": "data-font-scale", Density: "data-density", Motion: "data-reduced-motion" }[name];
    await expect.poll(() => page.locator('dialog[open]').evaluateAll((dialogs, { attribute, value }) => dialogs.every(dialog => dialog.getAttribute(attribute) === String(value)), { attribute, value })).toBe(true);
  }
}
async function metrics(locator: ReturnType<Page["locator"]>) {
  return locator.evaluate(element => { const s = getComputedStyle(element), r = element.getBoundingClientRect(); return { font: parseFloat(s.fontSize), padding: parseFloat(s.paddingTop), height: r.height, width: r.width, transition: s.transitionDuration, animation: s.animationDuration }; });
}
async function screenshot(page: Page, name: string) {
  fs.mkdirSync(evidence, { recursive: true });
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}
function contrast(a: string, b: string) {
  const lum = (s: string) => s.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  return (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
}

test("F03 switch state, keyboard focus, disabled semantics and observation contrast", async ({ page }) => {
  const api = await setup(page);
  const toggle = page.getByRole("switch", { name: "Enabled Switch", exact: true });
  for (const checked of [true, false]) {
    await toggle.setChecked(checked);
    const colors = await toggle.evaluate(el => ({ track: getComputedStyle(el).backgroundColor, thumb: getComputedStyle(el, "::after").backgroundColor }));
    expect(contrast(colors.track, colors.thumb)).toBeGreaterThanOrEqual(3);
  }
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toBeChecked();
  expect(await toggle.evaluate(el => getComputedStyle(el).outlineStyle)).toBe("solid");
  await expect(page.getByRole("switch", { name: "Disabled Switch", exact: true })).toBeDisabled();
  const pin = page.getByRole("button", { name: "Selected Observation" });
  const colors = await pin.evaluate(el => ({ fg: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundColor }));
  expect(contrast(colors.fg, colors.bg)).toBeGreaterThanOrEqual(4.5);
  await page.setViewportSize({ width: 360, height: 900 });
  expect((await metrics(toggle.locator(".."))).height).toBeGreaterThanOrEqual(44);
  expect((await metrics(pin)).height).toBeGreaterThanOrEqual(44);
  await screenshot(page, "contrast-360");
  expect(api.unexpected).toEqual([]);
});

test("F09 effective settings update native and shared nested overlays, persist, roll back, and do not scale public controls", async ({ page }) => {
  const api = await setup(page);
  const publicSize = await metrics(page.getByRole("button", { name: "Public Control" }));
  for (const kind of ["Alloy", "Shared"]) {
    const opener = page.getByRole("button", { name: `Open ${kind} Dialog`, exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: `${kind} Dialog`, exact: true });
    let previous = 0;
    for (const size of ["small", "standard", "large"]) {
      await preference(page, "Text Size", size);
      const inputSize = (await metrics(dialog.getByLabel("Overlay Name"))).font;
      expect(inputSize).toBeCloseTo(15 * ({ small: .93, standard: 1, large: 1.12 }[size]!), 1);
      expect(inputSize).toBeGreaterThan(previous);
      previous = inputSize;
    }
    await preference(page, "Density", "compact");
    expect((await metrics(dialog.getByLabel("Overlay Name"))).height).toBe(40);
    await preference(page, "Density", "comfortable");
    expect((await metrics(dialog.getByLabel("Overlay Name"))).height).toBe(44);
    const content = kind === "Alloy" ? dialog.locator(".alloy-modal-content") : dialog;
    expect((await metrics(content)).padding).toBe(24);
    await dialog.getByRole("button", { name: "Open Nested Dialog" }).click();
    const nested = page.getByRole("dialog", { name: kind === "Alloy" ? "Nested Shared Dialog" : "Nested Alloy Dialog", exact: true });
    expect((await metrics(nested.getByLabel("Overlay Name"))).font).toBeCloseTo(16.8, 1);
    await preference(page, "Motion", true);
    expect((await metrics(nested.locator('[aria-label="Motion Sample"]'))).animation).toBe("1e-05s");
    await preference(page, "Text Size", "small");
    expect((await metrics(nested.getByLabel("Overlay Name"))).font).toBeCloseTo(13.95, 1);
    await nested.getByRole("combobox", { name: "Overlay Choice" }).click();
    const option = nested.getByRole("option", { name: "Second option" });
    await expect(option).toBeVisible();
    expect((await metrics(option)).font).toBeCloseTo(13.95, 1);
    await option.click();
    await expect(nested.getByRole("combobox")).toContainText("Second option");
    await page.keyboard.press("Escape");
    await expect(nested).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Open Nested Dialog" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
    await preference(page, "Motion", false);
  }
  await preference(page, "Text Size", "large");
  await page.reload();
  await expect(page.getByLabel("Fixture Text Size")).toHaveValue("large");
  await page.getByRole("button", { name: "Open Alloy Dialog", exact: true }).click();
  expect((await metrics(page.getByRole("dialog").getByLabel("Overlay Name"))).font).toBeCloseTo(16.8, 1);
  api.setRejectSave(true);
  await preference(page, "Text Size", "small");
  await expect(page.getByRole("alert")).toContainText("Fixture settings unavailable");
  await expect(page.getByLabel("Fixture Text Size")).toHaveValue("large");
  expect((await metrics(page.getByRole("dialog").getByLabel("Overlay Name"))).font).toBeCloseTo(16.8, 1);
  await page.keyboard.press("Escape");
  expect((await metrics(page.getByRole("button", { name: "Public Control" }))).font).toBe(publicSize.font);
  expect(api.unexpected).toEqual([]);
});

test("F09 mobile nested overlays retain 44px targets at small compact settings", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await setup(page);
  await preference(page, "Text Size", "small");
  for (const kind of ["Alloy", "Shared"]) {
    await page.getByRole("button", { name: `Open ${kind} Dialog`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: `${kind} Dialog`, exact: true });
    for (const control of [dialog.getByLabel("Overlay Name"), dialog.getByRole("button", { name: "Open Nested Dialog" }), dialog.getByRole("combobox")]) expect((await metrics(control)).height).toBeGreaterThanOrEqual(44);
    expect((await metrics(dialog.getByLabel("Overlay Name"))).font).toBeGreaterThanOrEqual(16);
    await dialog.getByRole("combobox").click();
    expect((await metrics(dialog.getByRole("option").first())).height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Escape");
    await screenshot(page, `overlay-${kind.toLowerCase()}-360`);
    await page.keyboard.press("Escape");
  }
});

for (const scene of ["account", "security", "agreements", "restricted"]) test(`F09 shared ${scene} surface respects appearance without changing access`, async ({ page }) => {
  const api = await setup(page, scene);
  const heading = page.locator(".alloy-app h1").first();
  await expect(heading).toBeVisible();
  await preference(page, "Text Size", "small");
  const before = (await metrics(heading)).font;
  await preference(page, "Text Size", "large");
  expect((await metrics(heading)).font).toBeGreaterThan(before);
  const action = page.locator(".alloy-app .button").first();
  await expect(action).toBeVisible();
  expect((await metrics(action)).font).toBeCloseTo(16.8, 1);
  if (scene === "account") {
    expect((await metrics(page.locator(".account-provider-row > strong").first())).font).toBeCloseTo(16.8, 1);
    expect((await metrics(page.locator(".account-form-section h2").first())).font).toBeCloseTo(22.4, 1);
  }
  if (scene === "security") {
    expect((await metrics(page.locator(".security-status strong").first())).font).toBeCloseTo(22.4, 1);
    expect((await metrics(page.locator(".security-status p").first())).font).toBeCloseTo(16.8, 1);
  }
  await preference(page, "Density", "comfortable");
  expect((await metrics(action)).height).toBeGreaterThanOrEqual(44);
  await preference(page, "Motion", true);
  expect((await metrics(action)).transition.split(", ").every(value => parseFloat(value) <= .00001)).toBe(true);
  if (scene === "account") {
    await page.getByRole("button", { name: "Sign Out of All Devices", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Sign Out of All Devices?", exact: true });
    expect((await metrics(dialog)).font).toBeCloseTo(16.8, 1);
    await page.keyboard.press("Escape");
  }
  if (scene === "restricted") await expect(page.getByText("Full-only content")).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 900 });
  expect((await metrics(action)).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await screenshot(page, `${scene}-360`);
  expect(api.unexpected).toEqual([]);
});

test("F09 file creation, rename, move, preview and picker use effective settings", async ({ page }) => {
  const api = await setup(page, "files");
  await expect(page.getByRole("checkbox", { name: "Select Reference 1.webp", exact: true })).toBeVisible();
  await preference(page, "Text Size", "large");
  await preference(page, "Density", "comfortable");
  await preference(page, "Motion", true);
  async function checkDialog(title: string) {
    const dialog = page.getByRole("dialog", { name: title, exact: true });
    await expect(dialog).toBeVisible();
    expect((await metrics(dialog)).font).toBeCloseTo(16.8, 1);
    expect((await metrics(dialog)).padding).toBe(24);
    await expect(dialog).toHaveAttribute("data-reduced-motion", "true");
    await preference(page, "Text Size", "small");
    expect((await metrics(dialog)).font).toBeCloseTo(13.95, 1);
    await preference(page, "Text Size", "large");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  await page.getByRole("button", { name: "New Folder", exact: true }).click();
  await checkDialog("New Folder");
  await page.getByLabel("File Actions", { exact: true }).first().click();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await checkDialog("Rename");
  await page.getByRole("checkbox", { name: "Select Reference 1.webp", exact: true }).check();
  await page.getByRole("toolbar").getByRole("button", { name: "Move", exact: true }).click();
  await checkDialog("Move to Folder");
  await page.getByRole("button", { name: "Clear Selection", exact: true }).click();
  await page.locator(".file-thumbnail-action").first().click();
  await checkDialog("Reference 1.webp");
  await page.getByRole("button", { name: "Existing File Picker", exact: true }).click();
  await checkDialog("Choose From My Files");
  expect(api.mutations).toEqual([]);
  expect(api.unexpected).toEqual([]);
});

test("F10 one contextual toolbar preserves search and safe bulk actions with permission errors", async ({ page }) => {
  const api = await setup(page, "files");
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 900 });
    const search = page.getByRole("searchbox", { name: "Search Files", exact: true });
    await search.fill("Reference");
    const first = page.getByRole("checkbox", { name: "Select Reference 1.webp", exact: true });
    await expect(first).toBeVisible();
    await first.focus();
    await page.keyboard.press("Space");
    const toolbar = page.getByRole("toolbar", { name: "Selected File Actions" });
    await expect(toolbar).toContainText("1 Selected");
    await expect(toolbar).toContainText("Search: Reference");
    await expect(page.locator(".my-files-toolbar")).toHaveCount(0);
    await toolbar.getByRole("button", { name: "Select Page" }).click();
    await expect(toolbar).toContainText("2 Selected");
    await expect(toolbar.getByRole("button", { name: "Select Page" })).toBeDisabled();
    await toolbar.getByRole("button", { name: "Move to Bin", exact: true }).click();
    const confirmation = page.getByRole("dialog");
    await expect(confirmation).toBeVisible();
    expect(api.mutations).toEqual([]);
    await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(toolbar.getByRole("button", { name: "Move to Bin", exact: true })).toBeFocused();
    api.setRejectFiles(true);
    await toolbar.getByRole("button", { name: "Star", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Fixture file access denied");
    await expect(toolbar).toContainText("2 Selected");
    expect(api.mutations.at(-1)).toEqual({ items: [{ source: "media", id: "file-1", revision: 1 }, { source: "media", id: "file-2", revision: 1 }], action: "star", starred: true });
    if (width === 360) {
      for (const control of await toolbar.getByRole("button").all()) expect((await metrics(control)).height).toBeGreaterThanOrEqual(44);
      const summary = page.getByLabel("File Actions", { exact: true }).first();
      expect((await metrics(summary)).width).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await screenshot(page, "file-contextual-360");
    }
    await toolbar.getByRole("button", { name: "Clear Selection", exact: true }).click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("Reference");
    await expect(toolbar).toHaveCount(0);
    await search.fill("");
    api.mutations.length = 0;
  }
  await page.goto("/alloy/fixture?scene=files&view=bin");
  await page.getByRole("checkbox", { name: "Select Reference 1.webp", exact: true }).check();
  const toolbar = page.getByRole("toolbar");
  await expect(toolbar.getByRole("button", { name: "Restore", exact: true })).toBeVisible();
  await expect(toolbar.getByRole("button", { name: "Move", exact: true })).toHaveCount(0);
  await toolbar.getByRole("button", { name: "Delete Permanently", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(api.mutations).toEqual([]);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  api.setRejectFiles(false);
  await toolbar.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(toolbar).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search Files", exact: true })).toBeFocused();
  expect(api.mutations.at(-1).action).toBe("restore");
  expect(api.unexpected).toEqual([]);
});

test("F09 wide coarse-pointer overlays and file controls retain touch targets", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: "http://localhost:5179", viewport: { width: 1280, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  try {
    const api = await setup(page);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await preference(page, "Text Size", "small");
    await page.getByRole("button", { name: "Open Alloy Dialog", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Alloy Dialog", exact: true });
    expect((await metrics(dialog.getByLabel("Overlay Name"))).height).toBeGreaterThanOrEqual(44);
    expect((await metrics(dialog.getByLabel("Overlay Name"))).font).toBeGreaterThanOrEqual(16);
    await page.keyboard.press("Escape");
    await page.goto("http://localhost:5179/alloy/fixture?scene=files");
    const select = page.getByRole("checkbox", { name: "Select Reference 1.webp", exact: true });
    await select.check();
    const toolbar = page.getByRole("toolbar");
    expect((await metrics(toolbar.getByRole("button", { name: "Move", exact: true }))).height).toBeGreaterThanOrEqual(44);
    expect((await metrics(page.getByLabel("File Actions", { exact: true }).first())).width).toBeGreaterThanOrEqual(44);
    expect(api.unexpected).toEqual([]);
  } finally { await context.close(); }
});