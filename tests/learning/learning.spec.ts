import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
async function fixtures(page: Page) {
  return (await page.request.get("http://localhost:3012")).json();
}
async function login(
  page: Page,
  role: "member",
  next: string,
) {
  const data = await fixtures(page);
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email", { exact: true }).fill(data[role].email);
  await page.getByLabel("Password", { exact: true }).fill(data.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).not.toHaveURL(/sign-in/);
}
async function screen(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await mkdir("artifacts/learning/screenshots", { recursive: true });
  await page.screenshot({
    path: `artifacts/learning/screenshots/${name}-${width}.png`,
    fullPage: true,
  });
}

test("Learning directories explain their purpose and render populated and empty states", async ({
  page,
}) => {
  const tabs = [
    {
      path: "/learning/resources",
      title: "Resources",
      intro:
        "Starter kits, templates, guides, examples, and references you can use in your own work.",
      empty: "No matching resources",
      slug: "resources",
    },
    {
      path: "/learning/sessions",
      title: "Sessions",
      intro: "Live, interactive sessions.",
      empty: "No matching sessions",
      slug: "sessions",
    },
  ];
  for (const tab of tabs) {
    await page.goto(tab.path);
    await expect(
      page.getByRole("heading", { name: tab.title, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(tab.intro, { exact: true })).toBeVisible();
    await expect(page.locator(".learning-row").first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Add Tool", exact: true }),
    ).toHaveCount(0);
    for (const width of [1440, 375])
      await screen(page, `${tab.slug}-populated`, width);
    await page.goto(`${tab.path}?q=an-unmatched-isolated-needle`);
    await expect(
      page.getByRole("heading", { name: tab.empty, exact: true }),
    ).toBeVisible();
    for (const width of [1440, 375])
      await screen(page, `${tab.slug}-empty`, width);
    // At 800px and under the filters, with Reset Filters, move into a dialog.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .getByRole("button", { name: "Reset Filters", exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`${tab.path.replaceAll("/", "\\/")}$`),
    );
    await expect(page.locator(".learning-row").first()).toBeVisible();
  }
});

test("Challenge search and fixed creation stay separate from timed Sessions", async ({ page }) => {
  await login(page, "member", "/learning/challenges");
  await expect(page.getByRole("heading", { name: "Challenges", exact: true })).toBeVisible();
  const search = page.getByRole("textbox", { name: "Search Challenges", exact: true });
  await search.fill("Offline Reconciliation");
  await expect(page).toHaveURL(/q=Offline/);
  await expect(page.locator(".learning-row")).toContainText("Offline Reconciliation Challenge");
  await page.reload(); await expect(search).toHaveValue("Offline Reconciliation");
  await page.getByRole("link", { name: "Create a Challenge", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Create a Challenge", exact: true })).toBeVisible();
  await expect(page.getByLabel("Session Type", { exact: true })).toHaveCount(0);
  await expect(page.locator('input[type="datetime-local"]')).toHaveCount(0);
  await expect(page.getByLabel("Access", { exact: true })).toHaveValue("free");
  await screen(page, "challenge-editor", 375);
  await page.goto("/learning/sessions");
  await page.getByRole("link", { name: "Host a Session", exact: true }).first().click();
  await expect(page.getByLabel("Session Type", { exact: true })).toHaveValue("demonstration");
  await expect(page.getByLabel("Session Type", { exact: true }).locator('option[value="challenge"]')).toHaveCount(0);
});

test("resource creation starts with types, preserves drafts and publishes through the API", async ({
  page,
}) => {
  await page.goto("/learning/resources");
  await page
    .getByRole("link", { name: "Create Resource", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/sign-in\?next=/);
  const data = await fixtures(page);
  await page.getByLabel("Email", { exact: true }).fill(data.member.email);
  await page.getByLabel("Password", { exact: true }).fill(data.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create Resource", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(5);
  await expect(
    page.getByRole("option", { name: "Course", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("radio", { name: "Templates", exact: true }).check();
  await expect(
    page.getByRole("radio", { name: "Templates", exact: true }),
  ).toBeChecked();
  await page.getByLabel("Format", { exact: true }).selectOption("video");
  await expect(
    page.getByText(
      "Add the video URL under Source Links. Videos open on the linked site; files are available as downloads.",
    ),
  ).toBeVisible();
  await screen(page, "resource-types", 1440);
  await screen(page, "resource-types", 375);
  await page.getByRole("radio", { name: "Guides", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("radio", { name: "Examples & Samples", exact: true }),
  ).toBeChecked();
  await page.getByRole("radio", { name: "Guides", exact: true }).check();
  await page.getByLabel("Format", { exact: true }).selectOption("article");
  await page
    .getByLabel("Title", { exact: true })
    .fill("QA: Browser-Published Guide");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "An isolated guide created through the real resource editor and publishing workflow.",
    );
  await page
    .getByLabel(/^What.s Included$/)
    .fill("Check the Recovery Path");
  // A resource needs a thumbnail before it can be published.
  await page.getByRole("button", { name: "Thumbnail", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Upload File(s)", exact: true })
    .locator('input[type="file"]')
    .setInputFiles("public/media/products/patchwork-component-inspector.webp");
  await expect(page.locator(".listing-image-list > li")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "QA: Browser-Published Guide",
  );
  await expect(page.locator(".listing-image-list > li")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Publish Resource", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "QA: Browser-Published Guide",
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/learning/resources?q=Browser-Published");
  await expect(page.locator(".learning-row")).toHaveCount(1);
  await page.goto("/learning/resources?q=Unpublished%20Local%20Resource");
  await expect(
    page.getByRole("heading", { name: "No matching resources", exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/creator?tab=resources");
  await expect(
    page.getByRole("link", {
      name: "QA: Unpublished Local Resource",
      exact: true,
    }),
  ).toBeVisible();
});

