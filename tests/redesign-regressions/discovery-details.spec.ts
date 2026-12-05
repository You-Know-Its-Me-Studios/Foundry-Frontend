import { test, expect, type Page } from "@playwright/test";
const evidence = "artifacts/redesign-corrections/discovery";
async function open(page: Page, path: string, api: Record<string, unknown> = {}) {
  await page.route("**/api/**", route => route.fulfill({ json: { items: [], total: 0, enough: false } }));
  await page.route("**/api/auth/session", route => route.fulfill({ json: { application: "foundry", csrfToken: "isolated-discovery-token", profileId: null, account: null, providers: [] } }));
  // Reads whose sections expect their own shape rather than an empty page of items.
  for (const [url, json] of Object.entries(api)) await page.route(url, route => route.fulfill({ json }));
  await page.route("**/inspect/**", async route => route.request().resourceType() === "document"
    ? route.fulfill({ response: await route.fetch({ url: "http://localhost:5179/tests/redesign-regressions/discovery-fixture.html" }) }) : route.continue());
  await page.goto(`/inspect/${path}`);
}
async function screenshot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}
test("F01 long project identity and navigation precede aligned desktop body and mobile participation", async ({ page }) => {
  await open(page, "projects/fixture-project");
  for (const width of [320, 360, 390, 430, 768, 1000, 1001, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator(".project-content")).toBeVisible();
    const boxes = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect().toJSON();
      return { title: box(".project-heading"), nav: box(".project-section-navigation"), body: box(".project-detail-body"), side: box(".project-sidebar"), content: box(".project-content"), overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(boxes.title.bottom).toBeLessThanOrEqual(boxes.nav.top);
    expect(boxes.nav.bottom).toBeLessThanOrEqual(boxes.body.top);
    expect(boxes.overflow).toBe(false);
    const fallback = await page.locator(".project-evidence-preview").evaluate(el => ({ outer: el.getBoundingClientRect().toJSON(), children: [...el.children].map(child => child.getBoundingClientRect().toJSON()) }));
    for (const child of fallback.children) { expect(child.top).toBeGreaterThanOrEqual(fallback.outer.top); expect(child.bottom).toBeLessThanOrEqual(fallback.outer.bottom); }
    // The side column sits beside the main column once both fit (by the width the frame leaves
    // them, not a fixed viewport breakpoint) and otherwise wraps beneath it.
    const beside = Math.abs(boxes.side.top - boxes.content.top) < 2;
    if (width >= 1280) expect(beside).toBe(true);
    if (width <= 768) expect(beside).toBe(false);
    if (beside) expect(boxes.content.right).toBeLessThanOrEqual(boxes.side.left);
    else expect(boxes.content.bottom).toBeLessThanOrEqual(boxes.side.top);
    if ([390, 1280].includes(width)) await screenshot(page, `project-${width}`);
  }
  await page.getByRole("navigation", { name: "Project Sections" }).getByRole("link", { name: "Work Samples", exact: true }).click();
  await expect(page.locator("#overview")).toHaveCount(0);
  await expect(page.locator("#evidence")).toBeVisible();
});
function product(mode: string) {
  return { product: { id: "fixture-product", ownerId: "creator", title: "A Complete Work Handover Template for Collaborative Projects ".repeat(3), summary: "Explicit local browser fixture", description: "Detailed authored product information. ".repeat(100), pricing: mode === "free" ? "free" : "fixed", licenses: [{ id: "standard", kind: "standard", price: mode === "free" ? 0 : 99999900 }], previews: [], platforms: ["web"], compatibility: "Modern browser", aiDisclosure: null, dependencies: [], bundleProductIds: [], attribution: "", releaseState: "released", state: mode === "unavailable" ? "draft" : "published", updatedAt: "2026-11-01T00:00:00Z", updatePolicy: { kind: "included" }, category: "tools", refundPolicyId: "refund", demo: true }, store: { id: "test-store", name: "Local Fixture Store", handle: "fixture" }, owner: null, releases: [], reviews: [], acquired: mode === "owned", licenses: [{ id: "standard", title: "Standard License with a Long Localized Choice", text: "Authored license" }], refunds: [{ id: "refund", title: "Refund Policy", text: "Authored policy" }], paidAvailable: true, paymentReason: "", wishlisted: false };
}
test("F02 purchase states stack before details and no-preview messaging is not clipped", async ({ page }) => {
  await open(page, "products/fixture-product", {
    "**/api/trust/products/fixture-product/related": { courses: [], projects: { total: 0, items: [] } },
    "**/api/marketplace/products/fixture-product/xray": { productId: "fixture-product", releaseVersion: null, files: [], publisher: { verified: false, shippedCount: 0, prooflineEarned: false } },
  });
  for (const mode of ["paid", "free", "owned", "unavailable"]) {
    // Only the product read itself; the page's other product reads have their own shapes.
    await page.route(/\/api\/marketplace\/products\/fixture-product\?/, route => route.fulfill({ json: product(mode) }));
    await page.reload();
    for (const width of [320, 390, 430, 1000, 1001, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator(".market-purchase")).toBeVisible();
      const boxes = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect().toJSON();
        return { side: box(".market-purchase"), main: box(".commerce-product-main"), details: box(".commerce-product-tabs"), preview: box(".commerce-product-preview"), message: box(".commerce-product-preview .empty"), overflow: document.documentElement.scrollWidth > innerWidth, cols: getComputedStyle(document.querySelector(".market-product-layout")!).gridTemplateColumns.split(" ").length };
      });
      expect(boxes.overflow).toBe(false);
      // In one column the main column's parts join the page's column: the purchase panel follows
      // the gallery and precedes the product information tabs.
      if (width <= 1000) { expect(boxes.cols).toBe(1); expect(boxes.side.bottom).toBeLessThanOrEqual(boxes.details.top); }
      else expect(boxes.main.right).toBeLessThanOrEqual(boxes.side.left);
      expect(boxes.message.bottom).toBeLessThanOrEqual(boxes.preview.bottom + 1);
      expect(boxes.message.top).toBeGreaterThanOrEqual(boxes.preview.top - 1);
      if (mode === "paid" && width === 390) await screenshot(page, "product-no-preview-390");
    }
    const action = page.getByRole("button", { name: mode === "free" ? "Add to Library" : "Add to Cart", exact: true });
    if (mode === "unavailable") await expect(action).toBeDisabled();
    else await expect(action).toBeEnabled();
    if (mode === "owned") await expect(page.getByRole("link", { name: "Open Your Library", exact: true })).toBeVisible();
  }
});
test("F04 bounded real evidence, sparse state and circular avatar geometry", async ({ page }) => {
  await open(page, "cards");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const card = page.locator(".browse-person-card").first(), sparse = page.locator(".browse-person-card").nth(1);
    // A project card names at most three open roles and counts the rest.
    await expect(page.locator(".browse-card-seeking")).toHaveText("Seeking Interface designer · Accessibility tester · Build engineer");
    await expect(page.locator(".browse-project-card .browse-facts > div").filter({ hasText: "Open roles" }).locator("dd")).toHaveText("5");
    await expect(card.locator(".browse-person-availability")).toBeVisible();
    const disciplines = await card.locator(".browse-person-tags li").count();
    expect(disciplines).toBeGreaterThan(0);
    expect(disciplines).toBeLessThanOrEqual(3);
    // A sparse profile leaves unset facts off rather than showing placeholders.
    await expect(sparse.locator(".browse-person-tags")).toHaveCount(0);
    await expect(sparse.locator(".browse-person-availability")).toHaveCount(0);
    // The full card's portrait grows once the list itself is 760px wide; a compact card keeps 56px.
    const portrait = width >= 1280 ? 96 : 76;
    const geometry = await card.locator(".browse-person-portrait .avatar").evaluate(avatar => { const box = avatar.getBoundingClientRect(); return { width: box.width, height: box.height, radius: getComputedStyle(avatar).borderRadius }; });
    expect(geometry).toEqual({ width: portrait, height: portrait, radius: "50%" });
    const compact = await sparse.locator(".browse-person-portrait .avatar").evaluate(avatar => { const box = avatar.getBoundingClientRect(); return { width: box.width, height: box.height, radius: getComputedStyle(avatar).borderRadius }; });
    expect(compact).toEqual({ width: 56, height: 56, radius: "50%" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    if (width === 390) await screenshot(page, "cards-390");
  }
});
test("F05 identity, availability, work, skills, bio and history retain logical DOM order", async ({ page }) => {
  await open(page, "people/fixture-person", {
    "**/api/receipts/people/fixture-person": { receipts: [] },
    "**/api/public/owners/fixture-person/reliability": { decisions: { counted: 0, decided: 0, enough: false, rate: null, windowDays: 90, dueDays: 14 }, updates: { lastAt: null, recentCount: 0, everyDays: null, windowDays: 90 } },
    "**/api/portfolio-destination/fixture-person": { mode: "profile", profileId: "fixture-person", url: "/people/fixture-person", selectionRequired: false },
  });
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("#portfolio")).toBeVisible();
    const order = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const headings = [...document.querySelectorAll(".profile-body h2")].map(n => n.textContent);
      return { header: box(".profile-header").bottom, availability: box(".profile-availability").top, work: box("#portfolio").top, bio: box("#overview").top, headings, overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(order.header).toBeLessThanOrEqual(order.availability);
    expect(order.header).toBeLessThanOrEqual(order.work);
    expect(order.work).toBeLessThan(order.bio);
    // Availability is in the side column: beside the work on a wide screen, after the main column on a narrow one.
    if (width <= 768) expect(order.bio).toBeLessThan(order.availability);
    expect(order.headings.indexOf("Selected Work")).toBeLessThan(order.headings.indexOf("Skills & Disciplines"));
    expect(order.headings.indexOf("Skills & Disciplines")).toBeLessThan(order.headings.findIndex(h => h?.startsWith("About ")));
    expect(order.overflow).toBe(false);
    await expect(page.getByRole("button", { name: "Invite to Project" })).toHaveCount(1);
    if (width === 390) await screenshot(page, "person-390");
  }
  await page.getByRole("button", { name: "Invite to Project" }).click();
  await expect(page).toHaveURL(/sign-in\?next=/);
  await page.goto("/inspect/people/fixture-person?viewer=self");
  await expect(page.getByRole("link", { name: "Edit Profile", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Invite to Project" })).toHaveCount(0);
});
test("F03/F11 prose, ordered contrast, code scroll, copy feedback and lesson navigation", async ({ page }) => {
  await open(page, "reading");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  for (const width of [320, 360, 390, 640, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const state = await page.evaluate(() => {
      const prose = document.querySelector(".learning-instruction p")!, li = document.querySelector(".course-practical-activity li")!, pre = document.querySelector(".learning-code pre")!, copy = document.querySelector(".learning-code button")!;
      const marker = getComputedStyle(li, "::before");
      const luminance = (rgb: string) => rgb.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
      const a = luminance(marker.color), b = luminance(marker.backgroundColor);
      return { prose: parseFloat(getComputedStyle(prose).fontSize), instruction: parseFloat(getComputedStyle(li.querySelector("p") || li).fontSize), contrast: (Math.max(a,b)+.05)/(Math.min(a,b)+.05), start: li.parentElement!.getAttribute("start"), counter: marker.content, copyHeight: copy.getBoundingClientRect().height, coarse: matchMedia("(pointer: coarse)").matches, ownScroll: pre.scrollWidth > pre.clientWidth && getComputedStyle(pre).overflowX === "auto", overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(state.prose).toBeGreaterThanOrEqual(16); expect(state.instruction).toBeGreaterThanOrEqual(16);
    expect(state.contrast).toBeGreaterThanOrEqual(4.5); expect(state.start).toBe("3"); expect(state.counter).toBe("counter(list-item)");
    // Copy has a 44px target on touch screens and 36px with a mouse, whatever the width.
    expect(state.copyHeight).toBeGreaterThanOrEqual(state.coarse ? 44 : 36); expect(state.ownScroll).toBe(true); expect(state.overflow).toBe(false);
    if (width === 390) await screenshot(page, "reader-390");
  }
  await page.getByRole("button", { name: "Copy Code", exact: true }).click();
  await expect(page.getByRole("button", { name: "Code Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("long_code_without_wrapping_".repeat(40));
  await page.reload();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } }, configurable: true }));
  await page.getByRole("button", { name: "Copy Code" }).click();
  await expect(page.getByRole("status")).toContainText("Couldn't copy automatically");
  // CSS zoom exercises 200% layout magnification; browser-native zoom remains a manual gap.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => document.body.style.zoom = "2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await screenshot(page, "reader-200-percent");
  await page.getByRole("link", { name: "Next Lesson" }).click();
  await expect(page).toHaveURL(/lesson=next/);
});