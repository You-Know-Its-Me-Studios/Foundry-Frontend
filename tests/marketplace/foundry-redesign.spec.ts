import { test, expect, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const output = "artifacts/foundry-redesign/rendered";
async function persona(page: Page, id: string, path: string) {
  await page.goto("/sign-in");
  await page.evaluate(async (id) => {
    const base = "http://localhost:3013/api/showcase/domain",
      session = await (
        await fetch(base + "/auth/session", { credentials: "include" })
      ).json();
    const response = await fetch(base + "/auth/demo", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": session.csrfToken,
      },
      body: JSON.stringify({ profileId: id }),
    });
    if (!response.ok) throw Error(`Persona failed ${response.status}`);
  }, id);
  await page.goto(path);
}
async function capture(page: Page, filename: string, width = 1586) {
  await page.setViewportSize({ width, height: 992 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await mkdir(output, { recursive: true });
  await mkdir(`${output}/full-depth`, { recursive: true });
  await page.screenshot({ path: `${output}/${filename}`, fullPage: false });
  if (/^\d{2}-/.test(filename)) await page.screenshot({ path: `${output}/full-depth/${filename}`, fullPage: true });
  return page
    .locator(".page-frame")
    .first()
    .evaluate((node) => {
      const r = node.getBoundingClientRect(),
        s = getComputedStyle(node);
      return {
        x: r.x,
        y: r.y,
        width: r.width,
        padding: s.padding,
        radius: s.borderRadius,
      };
    });
}
test("Foundry redesign commerce references and real isolated interactions", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const measurements: Record<string, unknown> = {};
  await page.request.post("http://localhost:3014/capture-gallery");
  await persona(page, "alex", "/marketplace");
  await expect(page.locator(".market-card")).toHaveCount(3);
  measurements["06"] = await capture(page, "06-Marketplace.png");
  const save = page
    .getByRole("button", { name: /Save .* to Wishlist/ })
    .first();
  await save.click();
  await expect(
    page.getByRole("button", { name: /Remove .* from Wishlist/ }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/stores/demo-maker-store");
  await expect(
    page.getByRole("heading", { name: /Demo Maker Studio/ }),
  ).toBeVisible();
  measurements["08"] = await capture(page, "08-Public-Storefront.png", 1585);
  await page
    .getByRole("searchbox", { name: "Search This Storefront" })
    .fill("Release Notes");
  await expect(page.locator(".market-card")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".market-card")).toHaveCount(1);
  await page
    .getByRole("searchbox", { name: "Search This Storefront" })
    .fill("no-match-isolated");
  await expect(
    page.getByRole("heading", { name: "No Matching Products" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Reset Filters", exact: true })
    .click();
  await expect(page.locator(".market-card")).toHaveCount(3);
  await page.route("**/marketplace/stores/demo-maker-store*", route => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "STORAGE", message: "Isolated storefront read failed." } }) }));
  await page.getByRole("searchbox", { name: "Search This Storefront" }).fill("Release");
  await expect(page.locator(".storefront-page .error-box").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "No Matching Products", exact: true })).not.toBeVisible();
  await page.unroute("**/marketplace/stores/demo-maker-store*");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator(".market-card")).toHaveCount(1);
  await page.goto("/marketplace/products/demo-workflow-checklist");
  await expect(
    page.getByRole("heading", {
      name: "Demo Workflow Handover",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".commerce-preview-thumbnails button")).toHaveCount(5);
  await page.getByRole("button", { name: "Show Product Preview 2", exact: true }).click();
  await expect(page.getByRole("button", { name: "Show Product Preview 2", exact: true })).toHaveAttribute("aria-pressed", "true");
  measurements["07"] = await capture(page, "07-Product-Detail.png", 1585);
  await page.getByRole("button", { name: "Deliverables", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Deliverables", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await page.getByLabel("Your Price (USD)", { exact: true }).fill("");
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await expect(page.getByText("Enter your price, including zero if you want the free option.", { exact: true })).toBeVisible();
  await page.getByLabel("Your Price (USD)", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Buy Now", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: /Close/ }).first().click();
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await page.goto("/marketplace/products/demo-release-notes");
  await expect(page.getByRole("heading", { name: "Demo Release Notes Template", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your Cart", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".market-cart-row")).toHaveCount(2);
  measurements["09"] = await capture(page, "09-Cart.png");
  await page
    .getByRole("button", { name: "Review Checkout", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("checkbox").first().check();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add to Library", exact: true })
    .click();
  await page.goto("/workspace/library");
  await expect(
    page.locator(".market-library-grid").getByRole("heading", {
      name: "Demo Release Notes Template",
      exact: true,
    }),
  ).toBeVisible();
  measurements["34"] = await capture(page, "34-Product-Library.png");
  await page
    .getByRole("button", { name: "Download", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Close/ })
    .first()
    .click();
  await page.request.post("http://localhost:3014/capture-access", {
    data: { fullAccess: true },
  });
  await page.goto("/pricing");
  await expect(
    page.getByRole("heading", { name: "Plans & Pricing", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Foundry Plus", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Your Account Has Full Access", { exact: true }),
  ).toBeVisible();
  measurements["17"] = await capture(page, "17-Pricing.png");
  const monthlyAmount = await page.locator(".commerce-plan.featured .commerce-plan-price").innerText();
  await page.getByRole("button", { name: "Annual", exact: true }).click();
  await expect(page.locator(".commerce-plan.featured .commerce-plan-price")).not.toHaveText(monthlyAmount);
  await expect(
    page.getByRole("button", { name: "Annual", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Monthly", exact: true }).click();
  await page.goto("/workspace/billing");
  await expect(
    page.getByRole("heading", { name: "Billing & Introductions", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".billing-summary")).toHaveCount(1);
  measurements["33"] = await capture(page, "33-Billing.png");
  for (const label of [
    "Refund Requests",
    "Introduction Ledger",
    "Creator Payments",
    "Purchase History",
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(
      page.getByRole("button", { name: label, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await persona(
    page,
    "morgan",
    "/workspace/storefront?store=demo-maker-store&tab=products",
  );
  await expect(page.locator(".commerce-studio-product")).toHaveCount(3);
  measurements["36"] = await capture(page, "36-Seller-Studio.png");
  const productMenu = page.locator(".commerce-studio-product details").first();
  const productMenuTrigger = productMenu.locator("summary");
  await productMenuTrigger.click();
  await expect(productMenu).toHaveAttribute("open", "");
  await expect(
    productMenu.getByRole("link", { name: "Manage Releases", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(productMenu).not.toHaveAttribute("open", "");
  await expect(productMenuTrigger).toBeFocused();

  let resumeAccount!: () => void;
  const accountGate = new Promise<void>(resolve => { resumeAccount = resolve; });
  await page.route("**/marketplace/account**", async route => { await accountGate; await route.continue(); });
  await page.goto("/workspace/marketplace/products/demo-release-notes?stage=releases");
  try { await expect(page.getByRole("heading", { name: "Edit Product", exact: true })).toBeVisible(); await expect(page.getByRole("heading", { name: "Create a Storefront First", exact: true })).not.toBeVisible(); } finally { resumeAccount(); }
  await expect(
    page.getByRole("heading", { name: "Releases & Files", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Version", { exact: true }).fill("1.1.0");
  await page
    .getByLabel("Changelog", { exact: true })
    .fill("An isolated release draft prepared for redesign verification.");
  await page
    .getByRole("button", { name: "Save Draft Release", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Upload File(s)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Upload File(s)", exact: true })
    .click();
  await page
    .locator('input[type="file"]')
    .last()
    .setInputFiles({
      name: "release-verification.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(
        "# Release verification\nA bounded isolated upload.\n",
      ),
    });
  await expect(
    page.locator(".upload-queue-row").getByText("Uploaded", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Close/ })
    .first()
    .click();
  await expect(
    page
      .locator(".commerce-release-main .market-file")
      .getByText("release-verification.md", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Changelog", { exact: true })
    .fill("A first revised note that must persist after the initial draft.");
  await page
    .getByRole("button", { name: "Save Draft Release", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Save Draft Release", exact: true }),
  ).toBeEnabled();
  await page
    .getByLabel("Changelog", { exact: true })
    .fill("A second saved note using the latest returned release revision.");
  await page
    .getByRole("button", { name: "Save Draft Release", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Save Draft Release", exact: true }),
  ).toBeEnabled();
  await page
    .getByLabel("Release", { exact: true })
    .selectOption({ label: "Published v1.0.0" });
  await expect(page.getByLabel("Version", { exact: true })).toBeDisabled();
  await page
    .getByLabel("Release", { exact: true })
    .selectOption({ label: "Draft v1.1.0" });
  await expect(page.getByLabel("Changelog", { exact: true })).toHaveValue(
    "A second saved note using the latest returned release revision.",
  );
  measurements["37"] = await capture(page, "37-Product-Editor.png", 1585);
  for (const width of [320, 768, 1024, 1280, 1440, 1920]) await capture(page, `commerce-release-${width}.png`, width);
  await page.setViewportSize({ width: 1585, height: 992 });
  await page
    .getByRole("button", { name: "1 Product Details", exact: true })
    .click();
  const title = page.getByLabel("Product Title", { exact: true });
  await expect(title).toHaveValue("Demo Release Notes Template");
  await title.fill("Isolated Draft Title");
  await page.getByRole("button", { name: "2 Previews", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Product Previews", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "1 Product Details", exact: true })
    .click();
  await expect(title).toHaveValue("Isolated Draft Title");
  await page
    .getByRole("button", { name: "Discard Changes", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Discard Changes", exact: true })
    .click();
  await expect(title).toHaveValue("Demo Release Notes Template");
  // The showcase seed uses the local HTTP asset origin; edited products still require HTTPS.
  await page.getByRole("button", { name: "2 Previews", exact: true }).click();
  await page.getByLabel("Preview URL", { exact: true }).fill("https://joinfoundry.xyz/media/products/release-notes-template.svg");
  await page.getByRole("button", { name: "1 Product Details", exact: true }).click();
  await page.getByLabel("Short Description", { exact: true }).fill("A saved isolated description for product editor verification.");
  await page.getByRole("button", { name: "Save Changes", exact: true }).first().click();
  await expect(page.getByText("Saved Product Details", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Short Description", { exact: true })).toHaveValue("A saved isolated description for product editor verification.");
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await capture(page, `commerce-editor-${width}.png`, width);
  }
  for (const path of [
    "/marketplace",
    "/stores/demo-maker-store",
    "/marketplace/products/demo-release-notes",
    "/marketplace/cart",
    "/pricing",
    "/workspace/library",
    "/workspace/billing",
    "/workspace/storefront?store=demo-maker-store&tab=products",
  ]) {
    await page.goto(path);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
  await writeFile(
    `${output}/commerce-measurements.json`,
    JSON.stringify(measurements, null, 2),
  );
  expect(errors).toEqual([]);
});
