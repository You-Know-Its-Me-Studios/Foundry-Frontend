import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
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
  let session = await (await page.request.get(api + "/auth/session")).json();
  expect(
    (
      await page.request.post(api + "/auth/register", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: {
          name: "Isolated Journey Member",
          handle,
          email,
          password: "Isolated browser password 2026",
          intent: "explore",
        },
      })
    ).status(),
  ).toBe(201);
  session = await (await page.request.get(api + "/auth/session")).json();
  const mails = await (await page.request.get(controls + "/mail")).json();
  const token = new URL(
    mails.findLast((m: any) => m.to === email).href,
    "http://localhost:5179",
  ).searchParams.get("token");
  expect(
    (
      await page.request.post(api + "/auth/verify", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: { token },
      })
    ).ok(),
  ).toBe(true);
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
      ["onboarding", "/onboarding"],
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
  const nav = page.locator(".workspace-navigation");
  await expect(
    nav.getByRole("link", { name: "Your Storefront", exact: true }),
  ).toHaveCount(0);
  await expect(
    nav.getByRole("link", { name: "Your Projects", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Needs Your Attention" }),
  ).toHaveCount(0);
  await page.goto("/workspace/storefront");
  await expect(
    page.getByRole("heading", { name: "Start Selling", exact: true }),
  ).toBeVisible();
  expect(
    (await (await page.request.get(api + "/marketplace/account")).json())
      .stores,
  ).toHaveLength(0);
  await page
    .getByRole("link", { name: "Create a Storefront", exact: true })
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
  await expect(
    page.getByText("Draft Storefront", { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(
    nav.getByRole("link", { name: "Your Storefront", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Draft Storefront", { exact: true }),
  ).toBeVisible();
  for (const w of [1440, 768, 375]) await capture(page, "storefront-draft", w);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByLabel("Storefront Branding", { exact: true }).setInputFiles({
    name: "isolated-branding.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(
    page.getByAltText("Journey Storefront branding", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .getByAltText("Journey Storefront branding", { exact: true })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(1);
  const brandingSave = page.waitForResponse(
    (response) =>
      response.url().includes("/marketplace/stores/") &&
      response.request().method() === "PATCH",
  );
  await page
    .getByRole("button", { name: "Save Storefront Changes", exact: true })
    .click();
  expect((await brandingSave).ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: "Save Storefront Changes", exact: true }),
  ).toBeEnabled();
  await page.reload();
  await expect(
    page.getByAltText("Journey Storefront branding", { exact: true }),
  ).toBeVisible();
  await page.goto("/projects/new");
  await expect(page.getByRole("textbox")).toHaveCount(1);
  await page
    .getByLabel("Project Name", { exact: true })
    .fill("Journey Private Draft");
  await page
    .getByRole("button", { name: "Save Private Draft", exact: true })
    .click();
  await expect(page).toHaveURL(/projects\/[^/]+\/edit/);
  const projectPath = new URL(page.url()).pathname;
  await page.goto("/workspace/projects?tab=drafts");
  await expect(
    page.getByRole("heading", { name: "Journey Private Draft", exact: true }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Your Projects", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Resume Draft", exact: true }).click();
  await expect(page.getByLabel("Project Name", { exact: true })).toHaveValue(
    "Journey Private Draft",
  );
  await page
    .getByLabel("Project Name", { exact: true })
    .fill("Unsaved Draft Change");
  await page
    .getByRole("link", { name: "Your Projects", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("button", { name: /Stay|Keep Editing|Continue Editing/ })
    .click();
  await page
    .getByRole("button", { name: "Save Draft", exact: true })
    .first()
    .click();
  await expect(page.getByText("Draft Saved", { exact: true })).toBeVisible();
  await page.goto(projectPath + "?step=7");
  await expect(
    page.getByRole("button", { name: "Publish Project", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Recruitment Checklist" }),
  ).toBeVisible();
  await capture(page, "recruitment-checklist", 1440);
  await page.goto("/workspace/notifications/preferences");
  await page
    .getByRole("checkbox", {
      name: "Optional Email Notifications",
      exact: true,
    })
    .uncheck();
  await page
    .getByRole("checkbox", { name: "Messages in Foundry", exact: true })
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
    .getByRole("button", { name: "Save Preferences", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "The request could not complete.",
  );
  await expect(
    page.getByRole("checkbox", { name: "Messages in Foundry", exact: true }),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: "Save Preferences", exact: true })
    .click();
  await expect(
    page.getByText("Notification preferences saved.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Messages in Foundry", exact: true }),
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

test("optional onboarding, profile preview, work samples and setup return", async ({
  page,
}) => {
  await member(page);
  await page.goto("/onboarding");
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
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(
    page.getByLabel("Keep My Profile Private", { exact: true }),
  ).toBeChecked();
  await page.getByLabel("Buying Products", { exact: true }).check();
  await page
    .getByRole("button", { name: "Save Preferences", exact: true })
    .click();
  await expect(page).toHaveURL(/workspace$/);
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
  await page.goto("/workspace/publishing");
  await page
    .getByRole("button", { name: "Create a Portfolio", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Add a Work Sample First" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Add Work Sample", exact: true })
    .click();
  await expect(page).toHaveURL(/settings\?tab=portfolio/);
  await page
    .getByRole("button", { name: "Add Case Study", exact: true })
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
  await page
    .getByRole("link", { name: "Continue to Portfolio Editor", exact: true })
    .click();
  await expect(page).toHaveURL(/editor\/portfolios\/new/);
  await expect(
    page.getByText("No matching options", { exact: false }),
  ).toHaveCount(0);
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
  await page.goto("/learning");
  await expect(
    page.getByRole("heading", { name: "Start Here", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Create Resource", exact: true })
    .first()
    .click();
  await page.getByLabel("Guide", { exact: true }).check();
  await page
    .getByLabel("Title", { exact: true })
    .fill("Isolated Evidence Guide");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "Review a work sample using concrete constraints and a repeatable check.",
    );
  await page.getByRole("button", { name: "Add Section", exact: true }).click();
  await page.getByLabel("Heading", { exact: true }).fill("Inspect the Work");
  await page
    .getByLabel("Content", { exact: true })
    .fill(
      "Open the implementation and compare it with the claimed behavior. Check keyboard input, labels and error recovery. Record the constraint, your test and the correction you made. ".repeat(
        3,
      ),
    );
  await page
    .getByRole("button", { name: "Publish Resource", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "List the resource contents.",
  );
  await page.getByLabel("Contents", { exact: true }).fill("Inspect the Work");
  await page
    .getByRole("button", { name: "Publish Resource", exact: true })
    .click();
  await expect(page).toHaveURL(/learning\/[^/]+$/);
  await page
    .getByRole("button", { name: "Save Resource", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Remove from Saved", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Workspace", exact: true }).click();
  await page.getByRole("link", { name: "Saved", exact: true }).click();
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
  await page.goto("/workspace/creator?tab=rolePlans");
  await expect(page).toHaveURL(/projects\?activity=rolePlans/);
  await page.goto("/workspace/learning?tab=crews");
  await expect(page).toHaveURL(/workspace\/teams$/);
  await page.goto("/workspace/updates");
  await expect(page).toHaveURL(/saved\?tab=following/);
  for (const [name, path] of [
    ["learning", "/learning"],
    ["sessions", "/learning/sessions"],
    ["feedback", "/learning/reviews"],
    ["marketplace", "/marketplace"],
    ["saved", "/workspace/saved?tab=resources"],
    ["project-start", "/projects/new"],
    ["messages-empty", "/workspace/messages"],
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
    if (name === "public-home") {
      for (const route of ["join", "project", "work"])
        await expect(
          page.locator(`.home-projects a[href="/learning/start/${route}"]`),
        ).toBeVisible();
      await expect(
        page
          .locator(".home-projects")
          .getByText("Intermediate", { exact: true }),
      ).toHaveCount(0);
    }
    if (name === "how-it-works") {
      await expect(
        page.locator("#creators").getByRole("heading", {
          name: "Find and Review People",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.locator("#contributors").getByRole("heading", {
          name: "Choose a Project and Apply",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.locator("#collaboration").getByRole("heading", {
          name: "Agree Before Beginning",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.locator("#collaboration").getByRole("heading", {
          name: "Choose a Project and Apply",
          exact: true,
        }),
      ).toHaveCount(0);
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
      name: "No projects match these filters",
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
