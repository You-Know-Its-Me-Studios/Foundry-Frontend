import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const api = "http://localhost:3003/api",
  controls = "http://localhost:3004",
  bio =
    "I make accessible game interfaces and test keyboard and controller input.";
async function member(page: Page) {
  const handle = "publish" + Date.now();
  const csrf = (await (await page.request.get(api + "/auth/session")).json())
    .csrfToken;
  const r = await page.request.post(api + "/auth/register", {
    headers: { "X-CSRF-Token": csrf },
    data: {
      name: "Isolated Publication Member",
      handle,
      email: handle + "@example.test",
      password: "Isolated browser password 2026",
      intent: "explore",
    },
  });
  expect(r.status()).toBe(201);
  return (await r.json()).profile;
}
async function own(page: Page) {
  const d = await (await page.request.get(api + "/view")).json();
  return d.profiles.find((p: any) => p.id === d.session.profileId);
}
async function capture(
  page: Page,
  name: string,
  widths = [1440, 375],
  modal = false,
) {
  await mkdir("artifacts/profile-publication/after", { recursive: true });
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const paint = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      window.scrollTo(0, document.documentElement.scrollHeight); await paint();
      window.scrollTo(0, 0); await paint();
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `artifacts/profile-publication/after/${name}-${width}.png`,
      fullPage: !modal,
    });
  }
}
async function basics(page: Page) {
  await page
    .getByLabel("Headline", { exact: true })
    .fill("Indie Game Developer");
  await page.getByLabel("Bio", { exact: true }).fill(bio);
  await page
    .getByRole("checkbox", { name: "Programming", exact: true })
    .check();
}
test("fresh registration and captured email preserve private defaults", async ({
  page,
}) => {
  const handle = "fresh" + Date.now(),
    email = handle + "@example.test";
  await page.goto("/register");
  await page
    .getByLabel("Display Name", { exact: true })
    .fill("Fresh Publication Member");
  await page.getByLabel("Handle", { exact: true }).fill(handle);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Isolated browser password 2026");
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await expect(page).toHaveURL(/verify-email/);
  expect(await own(page)).toMatchObject({
    visibility: "private",
    availability: "unset",
    onboardingComplete: false,
  });
  const mails = await (await page.request.get(controls + "/mail")).json();
  await page.goto(
    new URL(
      mails.findLast((m: any) => m.to === email).href,
      "http://localhost:5179",
    ).href,
  );
  await page.getByRole("button", { name: "Verify Email", exact: true }).click();
  await expect(
    page.getByText("Your email is verified.", { exact: true }),
  ).toBeVisible();
});
test("settings correction, portfolio prerequisite and destination-specific return", async ({
  page,
}) => {
  await member(page);
  await page.goto("/workspace/settings?tab=privacy");
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await expect(page).toHaveURL(/tab=profile/);
  await expect(page.getByLabel("Headline", { exact: true })).toBeFocused();
  await basics(page);
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  expect((await own(page)).onboardingComplete).toBe(true);
  await page.goto("/workspace/publishing");
  await page
    .getByRole("button", { name: "Create a Portfolio", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Add a Work Sample First" }),
  ).toContainText("work samples from your profile");
  await capture(page, "portfolio-prerequisite", [1440, 375], true);
  await page
    .getByRole("link", { name: "Add Work Sample", exact: true })
    .click();
  await expect(
    page.getByRole("link", {
      name: "Continue to Portfolio Editor",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add Case Study", exact: true })
    .click();
  await page
    .getByLabel("Case Study Title", { exact: true })
    .fill("Input Testing");
  await page
    .getByLabel("Contribution & Result", { exact: true })
    .fill("I tested onboarding and documented recovery steps.");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page
    .getByRole("link", { name: "Continue to Portfolio Editor", exact: true })
    .click();
  await expect(page).toHaveURL(/editor\/portfolios\/new/);
});
test("database recreation while running recovers registration and publication", async ({
  page,
}) => {
  expect(
    (
      await page.request.post(controls + "/reset-isolated-database", {
        data: {},
      })
    ).ok(),
  ).toBe(true);
  const p = await member(page);
  await page.goto("/workspace/settings?tab=privacy");
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await expect(page).toHaveURL(/tab=profile/);
  await basics(page);
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  expect(await own(page)).toMatchObject({
    id: p.id,
    visibility: "public",
    onboardingComplete: true,
  });
  expect((await page.request.get("http://localhost:3003/ready")).status()).toBe(
    200,
  );
  await capture(page, "recreated-database-success");
});
test("a real duplicate handle is visible in preview and correctable without losing the draft", async ({
  page,
  browser,
}) => {
  const other = await browser.newContext(),
    otherPage = await other.newPage(),
    reserved = await member(otherPage);
  await member(page);
  await page.goto("/workspace/settings");
  await basics(page);
  await page.getByLabel("Handle", { exact: true }).fill(reserved.handle);
  await page
    .getByRole("button", { name: "Privacy & Visibility", exact: true })
    .click();
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "That handle is already in use.",
  );
  await capture(page, "duplicate-handle", [1440, 375], true);
  await page
    .getByRole("button", { name: "Edit Highlighted Fields", exact: true })
    .click();
  await expect(page.getByLabel("Handle", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Bio", { exact: true })).toHaveValue(bio);
  await page
    .getByLabel("Handle", { exact: true })
    .fill("corrected" + Date.now());
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Preview & Publish Profile",
      exact: true,
    }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Preview & Publish Profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.reload();
  expect(await own(page)).toMatchObject({
    visibility: "public",
    onboardingComplete: true,
    bio,
  });
  await other.close();
});
