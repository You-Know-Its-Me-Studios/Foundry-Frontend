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
  await page.getByLabel("Choose Disciplines", { exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Programming", exact: true })
    .check();
  await page.getByLabel("Choose Disciplines", { exact: true }).click();
}
test("fresh registration, captured email and Choose Later preserve private defaults", async ({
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
  await page.goto("/onboarding");
  await expect(
    page.getByRole("radio", { name: "Keep My Profile Private" }),
  ).toBeChecked();
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  await page.getByLabel("Headline", { exact: true }).fill("x");
  await page.getByRole("button", { name: "Choose Later", exact: true }).click();
  await expect(page).toHaveURL(/workspace$/);
  await page.reload();
  expect(await own(page)).toMatchObject({
    visibility: "private",
    headline: "",
    bio: "",
    availability: "unset",
    onboardingComplete: true,
  });
  await capture(page, "private-later");
});
test("blank, partial, short and long publication inputs are corrected before Preview", async ({
  page,
}) => {
  await member(page);
  await page.goto("/onboarding");
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  let saves = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/profiles/me") && r.method() === "PATCH") saves++;
  });
  const preview = () =>
      page
        .getByRole("button", { name: "Preview Profile", exact: true })
        .click(),
    headline = page.getByLabel("Headline", { exact: true }),
    description = page.getByLabel("Bio", { exact: true });
  await preview();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(headline).toBeFocused();
  await expect(headline).toHaveAttribute("aria-invalid", "true");
  await expect(headline).toHaveAccessibleDescription(/Headline is required/);
  await expect(description).toHaveAccessibleDescription(/Bio is required/);
  await expect(
    page.getByLabel("Choose Disciplines", { exact: true }),
  ).toHaveAccessibleDescription(/at least one discipline/);
  await capture(page, "blank-fields", [1440, 1280, 768, 375]);
  await headline.fill("ab");
  await description.fill("too short");
  await preview();
  await expect(headline).toHaveAccessibleDescription(/at least 3 characters/);
  await expect(description).toHaveAccessibleDescription(
    /at least 20 characters/,
  );
  await headline.fill("h".repeat(201));
  await description.fill("b".repeat(12001));
  await preview();
  await expect(headline).toHaveAccessibleDescription(/no more than 200/);
  await expect(description).toHaveAccessibleDescription(/no more than 12,000/);
  await capture(page, "too-long-fields");
  await headline.fill("Indie Game Developer");
  await description.fill(bio);
  await preview();
  await expect(
    page.getByLabel("Choose Disciplines", { exact: true }),
  ).toBeFocused();
  expect(saves).toBe(0);
  expect((await own(page)).visibility).toBe("private");
  await basics(page);
  await preview();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.route("**/api/profiles/me", (r) =>
    r.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "VALIDATION",
          message: "Review the highlighted profile fields.",
          fields: { bio: "Describe your contribution in the bio." },
        },
      }),
    }),
  );
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Describe your contribution",
  );
  await capture(page, "dialog-validation", [1440, 375], true);
  await page
    .getByRole("button", { name: "Edit Highlighted Fields", exact: true })
    .click();
  await expect(description).toBeFocused();
  await expect(description).toHaveValue(bio);
  await expect(description).toHaveAccessibleDescription(
    /Describe your contribution/,
  );
  await page.unroute("**/api/profiles/me");
  await description.fill(bio + " I documented my contribution.");
  await preview();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page).toHaveURL(/workspace$/);
  expect((await own(page)).visibility).toBe("public");
});
for (const audience of ["members", "public"] as const)
  test(`publishes to ${audience}, refreshes state and enforces audience after reload`, async ({
    page,
    browser,
  }) => {
    const p = await member(page);
    await page.goto("/onboarding");
    const choice =
      audience === "public" ? "Everyone in People" : "Signed-In Members";
    await page.getByRole("radio", { name: choice }).check();
    await basics(page);
    await page
      .getByRole("button", { name: "Preview Profile", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(
      audience === "public" ? "visible to anyone" : "signed-in members",
    );
    let submissions = 0;
    await page.route("**/api/profiles/me", async (r) => {
      submissions++;
      await new Promise((resolve) => setTimeout(resolve, 500));
      await r.continue();
    });
    await dialog
      .getByRole("button", { name: "Publish Profile", exact: true })
      .evaluate((button: HTMLButtonElement) => {
        button.click();
        button.click();
      });
    await expect(
      dialog.getByRole("button", { name: "Publishing…", exact: true }),
    ).toBeDisabled();
    await expect(page).toHaveURL(/workspace$/);
    expect(submissions).toBe(1);
    await expect(
      page.getByText("Profile published.", { exact: true }),
    ).toBeVisible();
    await page.goto("/workspace/settings?tab=privacy");
    await expect(page.getByRole("radio", { name: choice })).toBeChecked();
    await page.reload();
    expect(await own(page)).toMatchObject({
      visibility: audience,
      onboardingComplete: true,
      headline: "Indie Game Developer",
    });
    await capture(page, "saved-" + audience, [1440, 768, 375]);
    const ctx = await browser.newContext(),
      visitor = await ctx.newPage();
    await visitor.goto("http://localhost:5179/people/" + p.id);
    if (audience === "public")
      await expect(
        visitor.getByRole("heading", { name: p.name, exact: true }),
      ).toBeVisible();
    else
      await expect(
        visitor.getByRole("heading", { name: p.name, exact: true }),
      ).toHaveCount(0);
    await member(visitor);
    await visitor.goto("http://localhost:5179/people/" + p.id);
    await expect(
      visitor.getByRole("heading", { name: p.name, exact: true }),
    ).toBeVisible();
    await ctx.close();
  });
test("network, server and conflict failures stay visible and retry without data loss", async ({
  page,
}) => {
  await member(page);
  await page.goto("/onboarding");
  await page.getByRole("radio", { name: "Signed-In Members" }).check();
  await basics(page);
  await page
    .getByRole("button", { name: "Preview Profile", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  for (const failure of ["network", "server", "conflict"]) {
    await page.route("**/api/profiles/me", (r) =>
      failure === "network"
        ? r.abort("failed")
        : r.fulfill({
            status: failure === "server" ? 503 : 409,
            contentType: "application/json",
            body: JSON.stringify({
              error: {
                code: failure === "server" ? "STORAGE" : "CONFLICT",
                message:
                  failure === "server"
                    ? "Foundry is temporarily unavailable. Please try again shortly."
                    : "Another change was saved at the same time. Your input is intact; please try saving again.",
              },
            }),
          }),
    );
    await dialog
      .getByRole("button", { name: /Publish Profile|Retry Publication/ })
      .click();
    await expect(dialog.getByRole("alert")).toContainText(
      failure === "network"
        ? "could not be reached"
        : failure === "server"
          ? "temporarily unavailable"
          : "Another change",
    );
    await expect(dialog).toContainText(bio);
    expect((await own(page)).visibility).toBe("private");
    await capture(page, "dialog-" + failure, [1440, 375], true);
    await page.unroute("**/api/profiles/me");
  }
  await dialog
    .getByRole("button", { name: "Retry Publication", exact: true })
    .click();
  await expect(page).toHaveURL(/workspace$/);
  await page.reload();
  expect(await own(page)).toMatchObject({
    visibility: "members",
    bio,
    onboardingComplete: true,
  });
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
  await page.goto("/learning/reviews");
  await expect(
    page.getByRole("heading", { name: "Get Feedback", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".learning-filters")).toHaveCount(0);
  await capture(page, "feedback");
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
  await page.goto("/onboarding");
  await page.getByRole("radio", { name: "Everyone in People" }).check();
  await basics(page);
  await page
    .getByRole("button", { name: "Preview Profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish Profile", exact: true })
    .click();
  await expect(page).toHaveURL(/workspace$/);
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
