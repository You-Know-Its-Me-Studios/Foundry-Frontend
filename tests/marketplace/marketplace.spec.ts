import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const browserErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page) || []).toEqual([]);
});
async function persona(page: Page, id: string, next = "/marketplace") {
  await page.goto("/sign-in");
  // Use the product's demo session service, with the real session and CSRF contract.
  await page.evaluate(async (id) => {
    const base = "http://localhost:3013/api/showcase/domain";
    const session = await (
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
    if (!response.ok)
      throw Error("Persona selection failed: " + response.status);
  }, id);
  await page.goto(next);
}
async function screen(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await mkdir("artifacts/marketplace/screenshots", { recursive: true });
  await page.screenshot({
    path: `artifacts/marketplace/screenshots/${name}-${width}.png`,
    fullPage: true,
  });
}
test("catalog, free claim, library, download, review and support persist through reload", async ({
  page,
}) => {
  await page.goto("/marketplace");
  await expect(
    page.getByRole("heading", {
      name: "Products From Independent Creators",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".market-card")).toHaveCount(3);
  for (const width of [1440, 1280, 768, 375])
    await screen(page, "catalog", width);
  await page.goto("/marketplace?q=unmatched-isolated-query");
  await expect(
    page.getByRole("heading", { name: "No Matching Products", exact: true }),
  ).toBeVisible();
  await screen(page, "empty", 375);
  const filters = page.locator("summary").filter({ hasText: /^Filters$/ });
  await filters.focus();
  await filters.press("Enter");
  const category = page.getByRole("checkbox", {
    name: "Small Games",
    exact: true,
  });
  await category.focus();
  await category.press("Space");
  await expect(page).toHaveURL(/categories=small-games/);
  const reset = page.locator(".market-filters").getByRole("button", {
    name: "Reset Filters",
    exact: true,
  });
  await reset.focus();
  await reset.press("Enter");
  await expect(page).not.toHaveURL(/categories=/);
  await persona(page, "alex", "/marketplace/products/demo-release-notes");
  await expect(
    page.getByRole("heading", {
      name: "Demo Release Notes Template",
      exact: true,
    }),
  ).toBeVisible();
  for (const width of [1440, 375]) await screen(page, "product", width);
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await page
    .getByRole("button", { name: /Review.*(Claim|Checkout|Order)/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await screen(page, "claim-review", 375);
  await expect(
    page.getByRole("dialog").getByRole("checkbox").first(),
  ).not.toBeChecked();
  await page.getByRole("dialog").getByRole("checkbox").first().check();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add to Library", exact: true })
    .last()
    .click();
  await page.goto("/workspace/library");
  await expect(
    page.locator(".market-library-grid").getByRole("heading", {
      name: "Demo Release Notes Template",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  for (const width of [1440, 375]) await screen(page, "library", width);
  await page
    .getByRole("button", { name: /Get Access Link|Download/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const generate = page
    .getByRole("dialog")
    .getByRole("button", { name: /Get Access Link|Generate|Continue/ });
  if (await generate.count()) await generate.last().click();
  const download = page
    .getByRole("dialog")
    .getByRole("link", { name: /Download/ });
  await expect(download).toBeVisible();
  const file = await page.request.get((await download.getAttribute("href"))!);
  expect(file.ok(), await file.text()).toBeTruthy();
  expect(await file.text()).toContain("Release Notes");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Close/ })
    .first()
    .click();
  await page.goto("/marketplace/products/demo-release-notes");
  await page
    .getByLabel("Your Review", { exact: true })
    .fill("The editable checklist makes the release requirements clear.");
  await page.getByRole("button", { name: "Save Review", exact: true }).click();
  await expect(
    page.getByText(
      "The editable checklist makes the release requirements clear.",
      { exact: true },
    ),
  ).toBeVisible();
  const reportReview = page.getByRole("link", {
    name: "Report Review",
    exact: true,
  });
  await expect(reportReview).toHaveCount(1);
  await reportReview.click();
  await expect(page.getByLabel("Request Type", { exact: true })).toHaveValue(
    "safety",
  );
  await expect(
    page.getByLabel("Product", { exact: true }).locator("option:checked"),
  ).toHaveText("Demo Release Notes Template");
  await page
    .getByLabel("Subject", { exact: true })
    .fill("Review Needs Moderation");
  await page
    .getByLabel("Details", { exact: true })
    .fill(
      "Please review this specific fictional example as an isolated moderation test.",
    );
  await page
    .getByRole("button", { name: "Submit Request", exact: true })
    .click();
  await expect(
    page.getByText("Reported Review", { exact: true }),
  ).toBeVisible();
  await page.getByText("Reported Review", { exact: true }).click();
  await expect(page.locator("blockquote")).toContainText(
    "The editable checklist makes the release requirements clear.",
  );
  await page.goto("/marketplace/products/demo-release-notes");
  await page.getByRole("link", { name: "Contact Seller", exact: true }).click();
  await page
    .getByLabel("Subject", { exact: true })
    .fill("Question About the Template");
  await page
    .getByLabel("Details", { exact: true })
    .fill(
      "Which section should include a platform-specific installation issue?",
    );
  await page
    .getByRole("button", { name: "Submit Request", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Question About the Template",
      exact: true,
    }),
  ).toBeVisible();
  const caseId = new URL(page.url()).searchParams.get("case");
  expect(caseId).toBeTruthy();
  await expect(
    page.getByRole("link", {
      name: "Open support conversation in Alloy (opens in a new tab)",
      exact: true,
    }),
  ).toHaveAttribute("href", `/alloy/messages/support-${caseId}`);
  await expect(
    page.getByRole("link", {
      name: "Open support conversation in Alloy (opens in a new tab)",
      exact: true,
    }),
  ).toHaveAttribute("target", "_blank");
  await expect(
    page.getByRole("link", {
      name: "Open support conversation in Alloy (opens in a new tab)",
      exact: true,
    }),
  ).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByLabel("Reply", { exact: true })).toHaveCount(0);
  await page
    .getByLabel("Resolution Note", { exact: true })
    .fill(
      "The requester confirmed the installation guidance resolved this question.",
    );
  await page
    .getByRole("button", { name: "Mark Resolved", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Mark Resolved", exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Mark Resolved", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", {
      name: "Open support conversation in Alloy (opens in a new tab)",
      exact: true,
    }),
  ).toHaveAttribute("href", `/alloy/messages/support-${caseId}`);
  await screen(page, "support", 375);
});
test("seller setup, product draft validation, billing, administration and legacy redirects", async ({
  page,
}) => {
  await persona(page, "morgan", "/workspace/storefront");
  await expect(
    page.getByRole("heading", { name: "Your Storefront", exact: true }),
  ).toBeVisible();
  for (const width of [1440, 375]) await screen(page, "seller-setup", width);
  await page.goto("/workspace/storefront?tab=billing");
  await expect(
    page.getByRole("heading", { name: /Seller Plan/ }).first(),
  ).toBeVisible();
  await screen(page, "seller-plans", 1440);
  await screen(page, "seller-plans", 375);
  await page.goto("/workspace/marketplace/products/new?store=demo-maker-store");
  await page
    .getByLabel("Product Title", { exact: true })
    .fill("Browser Draft Product");
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(page).not.toHaveURL(/products\/new/);
  await page.reload();
  await expect(page.getByLabel("Product Title", { exact: true })).toHaveValue(
    "Browser Draft Product",
  );
  await screen(page, "product-editor", 375);
  await page
    .getByRole("button", { name: "Publish Product", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Publish/ })
    .click();
  await expect(page.getByRole("alert").last()).toContainText(
    /description|deliverables|preview|release/i,
  );
  await page.goto("/administration/marketplace");
  await expect(
    page.getByRole("heading", {
      name: "Marketplace Administration",
      exact: true,
    }),
  ).toBeVisible();
  await screen(page, "administration", 1440);
  await screen(page, "administration", 375);
  await page.goto("/learning/tools");
  await expect(page).toHaveURL(/marketplace\?categories=tools-utilities/);
  await page.goto("/products/demo-component-kit");
  await expect(page).toHaveURL(/marketplace\/products\/demo-component-kit/);
});
test("paid demo checkout, seller subscription, slot purchase and partial refund use persisted state", async ({
  page,
}) => {
  await persona(page, "avery", "/marketplace/products/demo-component-kit");
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  await page
    .getByRole("button", { name: "Review Seller Checkout", exact: true })
    .click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  for (const check of await modal.getByRole("checkbox").all())
    await check.check();
  await modal
    .getByRole("button", { name: "Continue to Demo Checkout", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Demo Marketplace Checkout",
      exact: true,
    }),
  ).toBeVisible();
  await screen(page, "paid-demo-checkout", 375);
  await page
    .getByRole("button", { name: "Confirm Demo Checkout", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your Library", exact: true }),
  ).toBeVisible();
  const order = new URL(page.url()).searchParams.get("order")!;
  await expect(
    page
      .locator(".market-library-grid")
      .getByRole("heading", { name: "Demo Component Review Kit", exact: true }),
  ).toBeVisible();
  await persona(page, "morgan", "/workspace/storefront?tab=billing");
  await page
    .locator(".market-plan-grid article")
    .filter({ has: page.getByRole("heading", { name: "Launch", exact: true }) })
    .getByRole("button", { name: "Choose Plan", exact: true })
    .click();
  await page.getByRole("dialog").getByRole("checkbox").check();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Continue to Demo Checkout", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm Demo Checkout", exact: true })
    .click();
  await expect(
    page.getByText("Launch · 5% Commission", { exact: true }),
  ).toBeVisible();
  await screen(page, "paid-seller-plan", 1440);
  await page
    .getByRole("button", { name: "Review Slot Purchase", exact: true })
    .click();
  await page.getByRole("dialog").getByRole("checkbox").check();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Continue to Demo Checkout", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm Demo Checkout", exact: true })
    .click();
  await expect(page.getByText(/^Extra Slots ·/)).toBeVisible();
  await page.goto(`/workspace/marketplace-support?order=${order}`);
  await page
    .getByRole("button", { name: "Review Refund", exact: true })
    .click();
  await page.getByRole("dialog").getByRole("spinbutton").fill("5");
  await page
    .getByLabel("Refund Decision and Reason", { exact: true })
    .fill("A partial refund of the fictional sample order for test coverage.");
  await page
    .getByRole("button", { name: "Request Provider Refund", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await persona(page, "avery", "/workspace/library");
  await expect
    .poll(async () => {
      const r = await page.request.get(
        `http://localhost:3013/api/showcase/domain/marketplace/orders/${order}`,
      );
      return (await r.json()).state;
    })
    .toBe("partially-refunded");
  await page.reload();
  await expect(page.getByText(/Partially Refunded/)).toBeVisible();
  await screen(page, "partial-refund", 375);
});
test("a seller saves, uploads, validates, publishes and delivers a complete product through the editor", async ({
  page,
}) => {
  await persona(
    page,
    "morgan",
    "/workspace/marketplace/products/new?store=demo-maker-store",
  );
  await page
    .getByLabel("Product Title", { exact: true })
    .fill("Browser-Published Release Checklist");
  await page
    .getByLabel("Short Description", { exact: true })
    .fill(
      "A downloadable checklist published through the complete seller flow.",
    );
  await page
    .getByLabel("Description", { exact: true })
    .fill(
      "A focused release checklist with sections for compatibility, test evidence, known issues and recovery instructions. The editable Markdown source helps a small team record exactly what changed before sharing a build.",
    );
  await page
    .getByLabel("Deliverables", { exact: true })
    .fill(
      "One editable Markdown checklist covering compatibility and verification.",
    );
  await page
    .getByLabel("Compatibility & Requirements", { exact: true })
    .fill("Any text editor supporting UTF-8 files.");
  await page
    .getByLabel("Platforms", { exact: true })
    .fill("Windows, macOS, Linux");
  await page
    .getByLabel("AI Involvement", { exact: true })
    .fill(
      "A fictional test checklist. No generated executable code is included.",
    );
  await page.getByRole("button", { name: "Add Preview", exact: true }).click();
  await page
    .getByLabel("Preview URL", { exact: true })
    .fill(
      "https://joinfoundry.xyz/media/products/patchwork-component-inspector.webp",
    );
  await page
    .getByLabel("Description / Alt Text", { exact: true })
    .fill("A component inspection workspace illustrating the checklist topic.");
  await page
    .getByRole("checkbox", { name: /I Have the Distribution Rights/ })
    .check();
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(page).not.toHaveURL(/products\/new/);
  await page.getByLabel("Version", { exact: true }).fill("1.0.0");
  await page
    .getByLabel("Changelog", { exact: true })
    .fill(
      "Initial complete checklist with compatibility and verification sections.",
    );
  await page
    .getByRole("button", { name: "Save Release Draft", exact: true })
    .click();
  await page.getByLabel("File", { exact: true }).setInputFiles({
    name: "release-checklist.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(
      "# Release Checklist\n\nRecord compatibility, test evidence, known issues and recovery instructions.\n",
    ),
  });
  await page.getByRole("button", { name: "Upload File", exact: true }).click();
  await expect(page.getByText("100% Uploaded", { exact: true })).toBeVisible();
  await expect
    .poll(async () => {
      await page
        .getByRole("button", { name: "Refresh Validation", exact: true })
        .click();
      return await page.getByText("Validation Passed", { exact: true }).count();
    })
    .toBeGreaterThan(0);
  await screen(page, "upload-validated", 1440);
  await page
    .getByRole("button", { name: "Publish Full Release", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Publish Full Release", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish Product", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Publish Product", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await persona(page, "jules", `/marketplace/products/${id}`);
  await expect(
    page.getByRole("heading", {
      name: "Browser-Published Release Checklist",
      exact: true,
    }),
  ).toBeVisible();
  await screen(page, "published-product", 768);
  await page.goto("/marketplace?q=Browser-Published");
  await expect(page.locator(".market-card")).toHaveCount(1);
});

test("storefront invitations reveal management without granting financial controls", async ({
  page,
}) => {
  await persona(page, "morgan", "/workspace/storefront?tab=team");
  await page.getByLabel("Member", { exact: true }).selectOption("avery");
  await page
    .getByRole("button", { name: "Invite Verified Member", exact: true })
    .click();
  await expect(page.getByText("Invited", { exact: true })).toBeVisible();
  await persona(page, "avery", "/workspace");
  await expect(
    page.getByRole("link", { name: /Storefront Invitations/ }).first(),
  ).toBeVisible();
  await page.goto("/workspace/storefront");
  await expect(
    page.getByRole("heading", { name: "Storefront Invitations", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Accept Invitation", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Manage Storefront", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Payments & Plan", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sign Seller Agreement", exact: true }),
  ).toHaveCount(0);
  for (const width of [1440, 375])
    await screen(page, "staff-storefront", width);
  await page.goto("/workspace/storefront?tab=billing");
  await expect(
    page.getByRole("heading", {
      name: "Managed by the Storefront Owner",
      exact: true,
    }),
  ).toBeVisible();
  const blocked = await page.request.get(
    "http://localhost:3013/api/showcase/domain/marketplace/stores/demo-maker-store/billing",
  );
  expect(blocked.status()).toBe(403);
  await page.goto("/marketplace/sell");
  await expect(
    page.getByRole("link", { name: "Create a Storefront", exact: true }),
  ).toBeVisible();
});
