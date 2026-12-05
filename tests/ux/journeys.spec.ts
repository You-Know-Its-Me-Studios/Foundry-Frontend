import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { signUp } from "./sign-up";
const browserErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page) || []).toEqual([]);
});
const api = "http://localhost:3003/api",
  controls = "http://localhost:3004";
async function member(page: Page) {
  const handle = `journey${Date.now()}`,
    email = `${handle}@example.test`;
  // Each journey signs up its own member from the same loopback address.
  expect(
    (await page.request.post(controls + "/begin-isolated-journey")).ok(),
  ).toBe(true);
  await signUp(page, api, controls, {
    name: "Isolated Journey Member",
    handle,
    email,
    password: "Isolated browser password 2026!",
  });
  const session = await (await page.request.get(api + "/auth/session")).json();
  return { session, email, handle };
}
async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await mkdir(
    "artifacts/ux/" + (process.env.FOUNDRY_UX_BASELINE ? "before" : "after"),
    { recursive: true },
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/ux/${process.env.FOUNDRY_UX_BASELINE ? "before" : "after"}/${name}-${width}.png`,
    fullPage: true,
  });
}
test("fresh-account workspace and setup", async ({ page }) => {
  await member(page);
  await page.goto("/workspace");
  await expect(page.locator(".workspace-main")).toBeVisible();
  for (const width of [1440, 1280, 768, 375])
    await capture(page, "home", width);
  if (process.env.FOUNDRY_UX_BASELINE) {
    for (const [name, path] of [
      ["storefront", "/workspace/storefront"],
      ["project", "/projects/new"],
      ["profile", "/workspace/settings"],
    ]) {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      await capture(page, name, 1440);
    }
    return;
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  // The Workspace destinations live in Foundry's shared rail (src/components/shell/AppRail.tsx,
  // groups from src/app/FoundryHeader.tsx).
  const rail = page.locator(".foundry-rail");
  const myStore = rail
    .getByRole("group", { name: "Creator Studio", exact: true })
    .getByRole("link", { name: "My Store", exact: true });
  const workspaceProjects = rail
    .getByRole("group", { name: "Workspace", exact: true })
    .getByRole("link", { name: "Projects", exact: true });
  await expect(myStore).toBeVisible();
  await expect(workspaceProjects).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Needs Your Attention" }),
  ).toHaveCount(0);
  // Without a storefront, My Store opens Start Selling.
  await myStore.click();
  await expect(
    page.getByRole("heading", { name: "Start Selling", exact: true }),
  ).toBeVisible();
  expect(
    (await (await page.request.get(api + "/marketplace/account")).json())
      .stores,
  ).toHaveLength(0);
  await page
    .getByRole("link", { name: "Create Your Storefront", exact: true })
    .click();
  await expect(
    page.getByLabel("Storefront Name", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Branding Image URL")).toHaveCount(0);
  for (const w of [1440, 375]) await capture(page, "storefront-create", w);
  await page
    .getByLabel("Storefront Name", { exact: true })
    .fill("Journey Storefront");
  await page
    .getByLabel("Storefront Handle", { exact: true })
    .fill(`journey-store-${Date.now()}`);
  await page
    .getByRole("button", { name: "Create Storefront", exact: true })
    .click();
  // A new storefront starts as a private draft with its publication checklist.
  await expect(
    page.getByRole("heading", { name: "Publish Your Storefront", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(myStore).toBeVisible();
  await page
    .getByRole("button", { name: "Store Settings", exact: true })
    .click();
  await expect(
    page.getByText("Draft Storefront", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Draft Storefront", { exact: true }),
  ).toBeVisible();
  for (const w of [1440, 768, 375]) await capture(page, "storefront-draft", w);
  await page.setViewportSize({ width: 1440, height: 1000 });
  // The store logo must be square and at least 256 px (storeImageProblem); amity-ai.png is 256 x 256.
  await page.getByRole("button", { name: "Store Logo", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Upload File(s)", exact: true })
    .locator('input[type="file"]')
    .setInputFiles("public/media/amity-ai.png");
  await expect(
    page.locator(".upload-field").filter({ hasText: "amity-ai.png" }),
  ).toContainText("Attached · Ready");
  await page.keyboard.press("Escape");
  const brandingSave = page.waitForResponse(
    (response) =>
      response.url().includes("/marketplace/stores/") &&
      response.request().method() === "PATCH",
  );
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  expect((await brandingSave).ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: "Save Draft", exact: true }),
  ).toBeEnabled();
  const logo = page.getByAltText("Journey Storefront logo", { exact: true });
  await expect(logo).toBeVisible();
  await expect
    .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.reload();
  await expect(logo).toBeVisible();
  await page.goto("/projects/new");
  await page
    .getByLabel("Project Name", { exact: true })
    .fill("Journey Private Draft");
  await page.getByRole("button", { name: "Keep Private", exact: true }).click();
  await expect(page).toHaveURL(/projects\/[^/]+\/edit/);
  const projectPath = new URL(page.url()).pathname;
  await page.goto("/workspace/projects?tab=drafts");
  await expect(
    page.getByRole("heading", { name: "Journey Private Draft", exact: true }),
  ).toBeVisible();
  await expect(workspaceProjects).toBeVisible();
  await page.getByRole("link", { name: "Resume Draft", exact: true }).click();
  await expect(page.getByLabel("Project Name", { exact: true })).toHaveValue(
    "Journey Private Draft",
  );
  await page
    .getByLabel("Project Name", { exact: true })
    .fill("Unsaved Draft Change");
  await workspaceProjects.click();
  await expect(
    page.getByRole("dialog", { name: "Leave with Unsaved Changes?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep Editing", exact: true }).click();
  await page.getByRole("button", { name: "Keep Private", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Draft saved");
  // The one-page editor keeps an incomplete draft from publishing and lists what is missing.
  await page.goto(projectPath);
  await expect(
    page.getByRole("button", { name: "Publish Showcase", exact: true }),
  ).toBeDisabled();
  await expect(page.locator(".project-footer-readiness")).toHaveAttribute(
    "data-ready",
    "false",
  );
  await expect(page.locator(".project-footer-missing")).toContainText(
    "Missing:",
  );
  await capture(page, "recruitment-checklist", 1440);
  await page.goto("/workspace/notifications/preferences");
  await page
    .getByRole("switch", {
      name: "Enable optional email notifications",
      exact: true,
    })
    .uncheck();
  await page
    .getByRole("switch", { name: "Messages: in-app", exact: true })
    .uncheck();
  await page.route("**/api/workspace/preferences", async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "UNAVAILABLE",
            message: "The request could not complete. Try again.",
          },
        }),
      });
      await page.unroute("**/api/workspace/preferences");
    } else await route.continue();
  });
  await page
    .getByRole("button", { name: "Save preferences", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "The request could not complete.",
  );
  await expect(
    page.getByRole("switch", { name: "Messages: in-app", exact: true }),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: "Save preferences", exact: true })
    .click();
  await expect(
    page.getByText("Notification Preferences Saved!", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Messages: in-app", exact: true }),
  ).not.toBeChecked();
  for (const w of [1440, 768, 375])
    await capture(page, "notification-preferences", w);
  await page.goto("/workspace/marketplace-support");
  await expect(
    page.getByRole("heading", {
      name: "Choose the Product You Need Help With",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Product", { exact: true })).toHaveCount(0);
});

test("profile preview and work samples", async ({
  page,
}) => {
  await member(page);
  const changeNotifications = async (changes: Record<string, boolean>) => {
    const current = await (
      await page.request.get(api + "/workspace/preferences")
    ).json();
    const session = await (
      await page.request.get(api + "/auth/session")
    ).json();
    const response = await page.request.patch(api + "/workspace/preferences", {
      headers: { "X-CSRF-Token": session.csrfToken },
      data: { ...current, ...changes },
    });
    expect(response.ok()).toBe(true);
  };
  await changeNotifications({ emailEnabled: false, updates: false });
  expect(
    await (await page.request.get(api + "/workspace/preferences")).json(),
  ).toMatchObject({ emailEnabled: false, updates: false });
  await page.goto("/workspace/settings?tab=availability");
  await expect(page.getByLabel("Availability", { exact: true })).toHaveValue(
    "unset",
  );
  await expect(page.getByLabel("Working Start", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("group", { name: "Profile Sections", exact: true })
    .getByRole("button", { name: "Work Samples", exact: true })
    .click();
  await expect(page).toHaveURL(/settings\?tab=portfolio/);
  // An empty Case Studies section collapses to one row with its own Add button.
  await page
    .locator(".profile-record-compact")
    .filter({ hasText: "Case Studies" })
    .getByRole("button", { name: "+ Add", exact: true })
    .click();
  await expect(page.getByText("New Case Study", { exact: true })).toBeVisible();
  await page
    .getByLabel("Case Study Title", { exact: true })
    .fill("Keyboard Navigation Sample");
  await page
    .getByLabel("Contribution & Result", { exact: true })
    .fill(
      "I implemented and tested keyboard navigation for an inventory interface.",
    );
  await changeNotifications({ messages: false });
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  expect(
    await (await page.request.get(api + "/workspace/preferences")).json(),
  ).toMatchObject({ emailEnabled: false, updates: false, messages: false });
  for (const w of [1440, 375]) await capture(page, "portfolio-setup", w);
  await page.goto("/workspace/settings");
  await page
    .getByLabel("Headline", { exact: true })
    .fill("Interface Developer");
  await page
    .getByLabel("Bio", { exact: true })
    .fill("I make accessible interfaces and show the tests behind my work.");
  await page
    .getByRole("button", { name: "Privacy & Visibility", exact: true })
    .click();
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Preview Your Profile" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("radio", { name: "Everyone in People" }),
  ).toBeChecked();
  for (const w of [1440, 768, 375])
    await capture(page, "profile-visibility", w);
});

test("resource authoring, saved resources, beginner paths and legacy destinations", async ({
  page,
}) => {
  await member(page);
  await page.goto("/learning/resources");
  await page
    .getByRole("link", { name: "Create Resource", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Create Resource", exact: true }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "Guides", exact: true }).check();
  await page
    .getByLabel("Title", { exact: true })
    .fill("Isolated Evidence Guide");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "Review a work sample using concrete constraints and a repeatable check.",
    );
  await page
    .getByRole("button", { name: "Publish Resource", exact: true })
    .click();
  // Publishing needs the contents list and a thumbnail (src/domain/resource-validation.ts).
  await expect(page.getByRole("alert")).toContainText(
    "List what people get in What's Included.",
  );
  await expect(page.getByRole("alert")).toContainText(
    "Add a thumbnail before publishing this resource.",
  );
  await page.getByLabel(/^What.s Included$/).fill("Inspect the Work");
  await page.getByRole("button", { name: "Thumbnail", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Upload File(s)", exact: true })
    .locator('input[type="file"]')
    .setInputFiles("public/media/products/patchwork-component-inspector.webp");
  await expect(page.locator(".listing-image-list > li")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Publish Resource", exact: true })
    .click();
  await expect(page).toHaveURL(/learning\/resources\/[^/]+$/);
  await page
    .getByRole("button", { name: "Save Resource", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Remove from Saved", exact: true }),
  ).toBeVisible();
  // Workspace and Bookmarks are destinations in Foundry's shared rail.
  const rail = page.locator(".foundry-rail");
  await rail
    .getByRole("group", { name: "Workspace", exact: true })
    .getByRole("link", { name: "Overview", exact: true })
    .click();
  await expect(page).toHaveURL(/\/workspace$/);
  await rail
    .getByRole("group", { name: "Library & Saved", exact: true })
    .getByRole("link", { name: "Bookmarks", exact: true })
    .click();
  await page.getByRole("button", { name: "Resources", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Isolated Evidence Guide", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Isolated Evidence Guide", exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/creator");
  await expect(
    page.getByRole("heading", { name: "Your Content", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Isolated Evidence Guide", exact: true }),
  ).toBeVisible();
  // Beginner paths lead the resource directory once it lists resources (src/pages/Learning.tsx).
  await page.goto("/learning/resources");
  await expect(
    page.getByRole("heading", { name: "Start Here", exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/creator?tab=rolePlans");
  await expect(page).toHaveURL(/projects\?activity=rolePlans/);
  await page.goto("/workspace/updates");
  await expect(page).toHaveURL(/saved\?tab=following/);
  for (const [name, path] of [
    ["learning", "/learning"],
    ["sessions", "/learning/sessions"],
    ["marketplace", "/marketplace"],
    ["saved", "/workspace/saved?tab=resources"],
    ["project-start", "/projects/new"],
    ["profile", "/workspace/settings"],
  ]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    for (const w of [1440, 768, 375]) await capture(page, name, w);
  }
});

test("public journeys, page metadata, search recovery and keyboard navigation", async ({
  page,
}) => {
  for (const [name, path] of [
    ["public-home", "/"],
    ["about", "/about"],
    ["how-it-works", "/how-it-works"],
    ["help", "/help"],
    ["terms", "/terms"],
    ["privacy", "/privacy"],
    ["pricing", "/pricing"],
    ["start-selling", "/marketplace/sell"],
    ["guide-join", "/learning/start/join"],
    ["guide-project", "/learning/start/project"],
    ["guide-work", "/learning/start/work"],
  ]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page).not.toHaveTitle("Foundry Couldn’t Load");
    if (name === "how-it-works") {
      // How It Works moved into the Help Center (HELP_MOVES in src/domain/help.ts); its sections
      // are the article's headings (content/help/foundry/how-it-works.md).
      await expect(page).toHaveURL(/\/help\/foundry\/how-it-works$/);
      for (const [id, heading] of [
        ["ship-sell-with-package-x-ray", "Ship & Sell With Package X-Ray"],
        [
          "build-together-in-alloy-humans-coding-agents",
          "Build Together in Alloy (Humans + Coding Agents)",
        ],
        ["earn-your-proofline", "Earn Your Proofline"],
        ["teach-learn-practical-workflows", "Teach & Learn Practical Workflows"],
      ])
        await expect(page.locator(`.help-body h2#${id}`)).toContainText(
          heading,
        );
    }
    for (const w of [1440, 375]) await capture(page, name, w);
    await expect(
      page.getByText("Proposed Pricing · Payments Inactive", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Explore the Demo", { exact: true }),
    ).toHaveCount(0);
  }
  await page.goto("/projects?search=impossible-isolated-query");
  await expect(
    page.getByRole("heading", {
      name: "No Projects Match These Filters",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Reset Search and Filters", exact: true })
    .click();
  await expect(page).not.toHaveURL(/search=/);
  await page.setViewportSize({ width: 375, height: 1000 });
  const filter = page.getByRole("button", { name: /^Filters/ });
  await filter.focus();
  await filter.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Filters", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filter).toBeFocused();
});
