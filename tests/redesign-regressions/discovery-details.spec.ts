import { test, expect, type Page } from "@playwright/test";
const evidence = "artifacts/redesign-corrections/discovery";
async function open(page: Page, path: string) {
  await page.route("**/api/**", route => route.fulfill({ json: { items: [], total: 0, enough: false } }));
  await page.route("**/api/auth/session", route => route.fulfill({ json: { application: "foundry", csrfToken: "isolated-discovery-token", profileId: null, account: null, providers: [] } }));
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
      return { title: box(".detail-top"), nav: box(".project-section-navigation"), body: box(".project-detail-body"), side: box(".project-sidebar"), content: box(".project-content"), overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(boxes.title.bottom).toBeLessThanOrEqual(boxes.nav.top);
    expect(boxes.nav.bottom).toBeLessThanOrEqual(boxes.body.top);
    expect(boxes.overflow).toBe(false);
    const fallback = await page.locator(".project-evidence-preview").evaluate(el => ({ outer: el.getBoundingClientRect().toJSON(), children: [...el.children].map(child => child.getBoundingClientRect().toJSON()) }));
    for (const child of fallback.children) { expect(child.top).toBeGreaterThanOrEqual(fallback.outer.top); expect(child.bottom).toBeLessThanOrEqual(fallback.outer.bottom); }
    if (width > 1000) { expect(Math.abs(boxes.side.top - boxes.content.top)).toBeLessThan(2); expect(boxes.content.right).toBeLessThanOrEqual(boxes.side.left); }
    else expect(boxes.side.bottom).toBeLessThanOrEqual(boxes.content.top);
    if ([390, 1280].includes(width)) await screenshot(page, `project-${width}`);
  }
  await page.getByRole("navigation", { name: "Project Sections" }).getByRole("link", { name: "Work You Can Inspect" }).click();
  await expect(page.locator("#overview")).toHaveCount(0);
  await expect(page.locator("#evidence")).toBeVisible();
});
function product(mode: string) {
  return { product: { id: "fixture-product", ownerId: "creator", title: "A Complete Work Handover Template for Collaborative Projects ".repeat(3), summary: "Explicit local browser fixture", description: "Detailed authored product information. ".repeat(100), pricing: mode === "free" ? "free" : "fixed", licenses: [{ id: "standard", kind: "standard", price: mode === "free" ? 0 : 99999900 }], previews: [], platforms: ["web"], compatibility: "Modern browser", aiDisclosure: "Fixture content", dependencies: [], attribution: "", releaseState: "released", state: mode === "unavailable" ? "draft" : "published", updatedAt: "2026-11-01T00:00:00Z", updatePolicy: { kind: "included" }, category: "tools", refundPolicyId: "refund", demo: true }, store: { id: "test-store", name: "Local Fixture Store", handle: "fixture" }, owner: null, releases: [], reviews: [], playables: [], acquired: mode === "owned", licenses: [{ id: "standard", title: "Standard License with a Long Localized Choice", text: "Authored license" }], refunds: [{ id: "refund", title: "Refund Policy", text: "Authored policy" }], paidAvailable: true, paymentReason: "", wishlisted: false };
}
test("F02 purchase states stack before details and no-preview messaging is not clipped", async ({ page }) => {
  await open(page, "products/fixture-product");
  for (const mode of ["paid", "free", "owned", "unavailable"]) {
    await page.route("**/api/marketplace/products/fixture-product**", route => route.fulfill({ json: product(mode) }));
    await page.reload();
    for (const width of [320, 390, 430, 1000, 1001, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator(".market-purchase")).toBeVisible();
      const boxes = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect().toJSON();
        return { side: box(".market-purchase"), main: box(".commerce-product-main"), preview: box(".commerce-product-preview"), message: box(".commerce-product-preview .empty"), overflow: document.documentElement.scrollWidth > innerWidth, cols: getComputedStyle(document.querySelector(".market-product-layout")!).gridTemplateColumns.split(" ").length };
      });
      expect(boxes.overflow).toBe(false);
      if (width <= 1000) { expect(boxes.cols).toBe(1); expect(boxes.side.bottom).toBeLessThanOrEqual(boxes.main.top); }
      else expect(boxes.main.right).toBeLessThanOrEqual(boxes.side.left);
      expect(boxes.message.bottom).toBeLessThanOrEqual(boxes.preview.bottom + 1);
      expect(boxes.message.top).toBeGreaterThanOrEqual(boxes.preview.top - 1);
      if (mode === "paid" && width === 390) await screenshot(page, "product-no-preview-390");
    }
    if (mode === "unavailable") await expect(page.getByRole("button", { name: "Add to Cart", exact: true })).toBeDisabled();
    else await expect(page.getByRole("button", { name: "Add to Cart", exact: true })).toBeEnabled();
    if (mode === "owned") await expect(page.getByRole("link", { name: /Library/ })).toBeVisible();
  }
});
test("F04 bounded real evidence, sparse state and circular avatar geometry", async ({ page }) => {
  await open(page, "cards");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const card = page.locator(".browse-person-card").first();
    await expect(card.locator(".browse-person-work a")).toHaveCount(2);
    await expect(page.locator(".browse-person-card").nth(1).locator(".browse-person-work")).toHaveCount(0);
    await expect(page.locator(".browse-card-contributions")).toContainText("Interface designer · Accessibility tester · +3 more");
    const geometry = await card.locator(".browse-person-header").evaluate(el => { const avatar = el.querySelector(".avatar")!, box = avatar.getBoundingClientRect(); return { width: box.width, height: box.height, gap: getComputedStyle(el).gap, radius: getComputedStyle(avatar).borderRadius }; });
    expect(geometry).toEqual({ width: 56, height: 56, gap: "12px", radius: "50%" });
    const compact = await page.locator(".browse-person-card").nth(1).evaluate(el => ({ display: getComputedStyle(el).display, width: el.querySelector(".avatar")!.getBoundingClientRect().width }));
    expect(compact).toEqual({ display: "flex", width: 56 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    if (width === 390) await screenshot(page, "cards-390");
  }
  await page.locator(".browse-person-work a").first().click();
  await expect(page).toHaveURL(/people\/fixture-person#work-work-0/);
});
test("F05 identity, availability, work, skills, bio and history retain logical DOM order", async ({ page }) => {
  await open(page, "people/fixture-person");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("#portfolio")).toBeVisible();
    const order = await page.evaluate(() => {
      const selectors = [".profile-header", ".profile-availability", "#portfolio", ".profile-body h2", "#overview"];
      const nodes = selectors.map(s => document.querySelector(s)!);
      const headings = [...document.querySelectorAll(".profile-body h2")].map(n => n.textContent);
      return { header: nodes[0].getBoundingClientRect().bottom, availability: nodes[1].getBoundingClientRect().top, work: nodes[2].getBoundingClientRect().top, bio: nodes[4].getBoundingClientRect().top, headings, overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(order.header).toBeLessThanOrEqual(order.availability);
    expect(order.availability).toBeLessThan(order.work);
    expect(order.work).toBeLessThan(order.bio);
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
      return { prose: parseFloat(getComputedStyle(prose).fontSize), instruction: parseFloat(getComputedStyle(li.querySelector("p") || li).fontSize), contrast: (Math.max(a,b)+.05)/(Math.min(a,b)+.05), start: li.parentElement!.getAttribute("start"), counter: marker.content, copyHeight: copy.getBoundingClientRect().height, ownScroll: pre.scrollWidth > pre.clientWidth && getComputedStyle(pre).overflowX === "auto", overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(state.prose).toBeGreaterThanOrEqual(16); expect(state.instruction).toBeGreaterThanOrEqual(16);
    expect(state.contrast).toBeGreaterThanOrEqual(4.5); expect(state.start).toBe("3"); expect(state.counter).toBe("counter(list-item)");
    expect(state.copyHeight).toBeGreaterThanOrEqual(width <= 480 ? 44 : 36); expect(state.ownScroll).toBe(true); expect(state.overflow).toBe(false);
    if (width === 390) await screenshot(page, "reader-390");
  }
  await page.getByRole("button", { name: "Copy Code", exact: true }).click();
  await expect(page.getByRole("button", { name: "Code Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("long_code_without_wrapping_".repeat(40));
  await page.reload();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } }, configurable: true }));
  await page.getByRole("button", { name: "Copy Code" }).click();
  await expect(page.getByRole("status")).toContainText("Copy was unavailable");
  // CSS zoom exercises 200% layout magnification; browser-native zoom remains a manual gap.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => document.body.style.zoom = "2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await screenshot(page, "reader-200-percent");
  await page.getByRole("link", { name: "Next Lesson" }).click();
  await expect(page).toHaveURL(/lesson=next/);
});