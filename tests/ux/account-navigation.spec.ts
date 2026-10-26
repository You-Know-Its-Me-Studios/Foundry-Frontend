import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const api = "http://localhost:3003/api",
  controls = "http://localhost:3004";
const destinations = [
  ["Profile & Privacy", "/workspace/settings", "Your Profile"],
  ["Account & Sign-In", "/workspace/account", "Account Settings"],
  [
    "Notification Preferences",
    "/workspace/notifications/preferences",
    "Notification Preferences",
  ],
  ["Billing & Introductions", "/workspace/billing", "Billing & Introductions"],
  ["Portfolio Publishing", "/workspace/publishing", "Portfolio Publishing"],
] as const;
const sections = [
  ["Profile", "profile"],
  ["Work Samples", "portfolio"],
  ["Experience", "experience"],
  ["Availability", "availability"],
  ["Privacy & Visibility", "privacy"],
] as const;
const baseline = !!process.env.FOUNDRY_ACCOUNT_NAV_BASELINE;

async function register(page: Page) {
  expect(
    (await page.request.post(controls + "/begin-isolated-journey")).ok(),
  ).toBe(true);
  const handle = `nav${Date.now()}`;
  const session = await (await page.request.get(api + "/auth/session")).json();
  expect(
    (
      await page.request.post(api + "/auth/register", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: {
          name: "Isolated Navigation Member",
          handle,
          email: `${handle}@example.test`,
          password: "Isolated navigation password 2026",
          intent: "explore",
        },
      })
    ).status(),
  ).toBe(201);
}
async function capture(page: Page, name: string, width: number) {
  const folder = `artifacts/account-navigation/${baseline ? "before" : "after"}`;
  await mkdir(folder, { recursive: true });
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 0);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: `${folder}/${name}-${width}.png` });
}
async function ready(page: Page, destination: (typeof destinations)[number]) {
  const [label, , heading] = destination;
  const nav = page.getByRole("navigation", {
    name: "Profile and Account",
    exact: true,
  });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(5);
  for (const [text] of destinations)
    await expect(
      nav.getByRole("link", { name: text, exact: true }),
    ).toBeInViewport();
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(
    nav.getByRole("link", { name: label, exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: heading, level: 1, exact: true }),
  ).toBeVisible();
  await expect(page.locator(".account-menu")).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Profile Sections", exact: true }),
  ).toHaveCount(label === "Profile & Privacy" ? 1 : 0);
  if (await page.getByLabel("Workspace Section", { exact: true }).isVisible())
    await expect(
      page.getByLabel("Workspace Section", { exact: true }),
    ).toHaveValue("/workspace/settings");
  return nav;
}
for (const width of [1440, 1280, 768, 375])
  test(`all account destinations, profile sections, direct routes and history at ${width}px`, async ({
    page,
  }) => {
    test.skip(baseline && ![1440, 375].includes(width));
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 1000 });
    await register(page);
    if (baseline) {
      for (const index of [0, 3, 4]) {
        await page.goto(destinations[index][1]);
        await expect(
          page.getByRole("heading", {
            name: destinations[index][2],
            level: 1,
            exact: true,
          }),
        ).toBeVisible();
        await capture(page, `destination-${index}`, width);
      }
      return;
    }
    await page.goto(destinations[0][1]);
    const nav = await ready(page, destinations[0]);
    const original = await nav.elementHandle();
    for (const destination of destinations) {
      await nav
        .getByRole("link", { name: destination[0], exact: true })
        .click();
      await ready(page, destination);
      expect(await original!.evaluate((el) => el.isConnected)).toBe(true);
      await expect(page).toHaveURL(new RegExp(destination[1] + "$"));
      await capture(
        page,
        `destination-${destinations.indexOf(destination)}`,
        width,
      );
    }
    for (let i = 3; i >= 0; i--) {
      await page.goBack();
      await ready(page, destinations[i]);
    }
    for (let i = 1; i < 5; i++) {
      await page.goForward();
      await ready(page, destinations[i]);
    }
    for (const destination of destinations) {
      await page.goto(destination[1]);
      await ready(page, destination);
      await page.reload();
      await ready(page, destination);
    }
    await page
      .getByRole("navigation", { name: "Profile and Account", exact: true })
      .getByRole("link", { name: "Profile & Privacy", exact: true })
      .click();
    for (const [name, query] of sections) {
      await page
        .getByRole("navigation", { name: "Profile Sections", exact: true })
        .getByRole("button", { name, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`tab=${query}`));
      await expect(
        page
          .getByRole("navigation", { name: "Profile Sections", exact: true })
          .getByRole("button", { name, exact: true }),
      ).toHaveClass("active");
      await ready(page, destinations[0]);
      await capture(page, `profile-${query}`, width);
    }
    for (let i = 3; i >= 0; i--) {
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`tab=${sections[i][1]}`));
    }
    for (let i = 1; i < 5; i++) {
      await page.goForward();
      await expect(page).toHaveURL(new RegExp(`tab=${sections[i][1]}`));
    }
    for (const [name, query] of sections) {
      await page.goto(`/workspace/settings?tab=${query}`);
      await ready(page, destinations[0]);
      await expect(
        page
          .getByRole("navigation", { name: "Profile Sections", exact: true })
          .getByRole("button", { name, exact: true }),
      ).toHaveClass("active");
      await page.reload();
      await ready(page, destinations[0]);
      await expect(
        page
          .getByRole("navigation", { name: "Profile Sections", exact: true })
          .getByRole("button", { name, exact: true }),
      ).toHaveClass("active");
    }
    await page.goto("/workspace/settings?tab=preferences");
    await ready(page, destinations[0]);
    await expect(
      page.getByRole("heading", { name: "Profile Visibility", exact: true }),
    ).toBeVisible();
    await page.goto("/workspace/settings?tab=account");
    await ready(page, destinations[1]);
    expect(errors).toEqual([]);
  });

test("account navigation preserves profile edits, keyboard access and portfolio prerequisites", async ({
  page,
}) => {
  test.skip(baseline);
  await register(page);
  await page.goto("/workspace/settings");
  const nav = await ready(page, destinations[0]);
  await page
    .getByLabel("Headline", { exact: true })
    .fill("Indie Game Developer");
  await nav
    .getByRole("link", { name: "Billing & Introductions", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Leave Unsaved Profile Changes?" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Indie Game Developer",
  );
  await expect(
    nav.getByRole("link", { name: "Profile & Privacy", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Profile saved." }),
  ).toBeVisible();
  const account = nav.getByRole("link", {
    name: "Account & Sign-In",
    exact: true,
  });
  await account.focus();
  await expect(account).toBeFocused();
  await page.keyboard.press("Enter");
  await ready(page, destinations[1]);
  await nav
    .getByRole("link", { name: "Portfolio Publishing", exact: true })
    .click();
  await ready(page, destinations[4]);
  await page
    .getByRole("button", { name: "Create a Portfolio", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Add a Work Sample First" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Add Work Sample", exact: true })
    .click();
  await expect(page).toHaveURL(/tab=portfolio&returnTo=/);
  await ready(page, destinations[0]);
  await expect(
    page.getByRole("link", {
      name: "Continue to Portfolio Editor",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Profile Sections", exact: true })
    .getByRole("button", { name: "Profile", exact: true })
    .click();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Indie Game Developer",
  );
});
