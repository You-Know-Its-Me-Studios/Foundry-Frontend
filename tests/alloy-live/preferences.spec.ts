import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

async function capture(page: Page, name: string, width = 1488, height = 1058) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await mkdir("artifacts/alloy-layout", { recursive: true });
  await page.screenshot({
    path: `artifacts/alloy-layout/${name}-${width}.png`,
    fullPage: true,
  });
  if (width === 1488 || width === 390)
    await page.screenshot({
      path: `artifacts/alloy-layout/${name}-${width}-viewport.png`,
    });
}
/** Appearance choices are pressed buttons that save to the account as they change. */
async function choose(page: Page, group: string, option: string) {
  const saved = page.waitForResponse(
    (response) =>
      response.url().includes("/alloy/preferences") &&
      response.request().method() === "PATCH" &&
      response.ok(),
  );
  const button = page
    .getByRole("group", { name: group, exact: true })
    .getByRole("button", { name: option, exact: true });
  await button.click();
  await saved;
  await expect(button).toHaveAttribute("aria-pressed", "true");
}
// Light and Dark are one shared choice in the family bar; Alloy's own settings keep text size and
// density, saved to the account.
test("real saved preferences, opened menus and search focus", async ({
  page,
  request,
}) => {
  expect(
    (await (await request.get("http://localhost:4320/fixture")).json())
      .isolated,
  ).toBe(true);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/sign-in?app=alloy&next=%2Falloy%2Fsettings");
  await page.getByLabel("Email", { exact: false }).fill("casey@alloy.test");
  await page
    .getByLabel("Password", { exact: false })
    .fill("Alloy browser test password 2026!");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy\/settings$/);
  await expect(
    page.getByRole("group", { name: "Text Size", exact: true }),
  ).toBeVisible();
  await capture(page, "settings");
  await choose(page, "Text Size", "Large");
  await choose(page, "Layout Density", "Compact");
  await page.reload();
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-font-scale",
    "large",
  );
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-density",
    "compact",
  );
  await expect(
    page
      .getByRole("group", { name: "Text Size", exact: true })
      .getByRole("button", { name: "Large", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await capture(page, "settings-large-compact");
  await choose(page, "Text Size", "Standard");
  await choose(page, "Layout Density", "Comfortable");
  await page.goto("/alloy/search");
  const search = page.getByRole("searchbox", {
    name: "Search Hubs, Conversations, Contributions, and People",
    exact: true,
  });
  await search.click();
  await search.fill("Casey");
  expect(
    await search.evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  // The field around the borderless input draws the keyboard ring.
  expect(
    await page
      .locator(".alloy-global-search-field")
      .evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  await capture(page, "search-pointer");
  await page.getByRole("button", { name: "Clear Search", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(search).toBeFocused();
  expect(
    await search.evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  expect(
    await page
      .locator(".alloy-global-search-field")
      .evaluate((node) => getComputedStyle(node).outlineStyle),
  ).not.toBe("none");
  await capture(page, "search-keyboard");
  // The command palette opens from Jump to… at the top of Alloy's rail (or Ctrl+K).
  await page
    .getByRole("navigation", { name: "Alloy", exact: true })
    .getByRole("button", { name: "Jump to…", exact: true })
    .click();
  const headerSearch = page
    .getByRole("dialog", { name: "Search Alloy", exact: true })
    .getByRole("combobox");
  await expect(headerSearch).toBeFocused();
  await headerSearch.fill("Bob");
  expect(
    await headerSearch.evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  await capture(page, "header-search-pointer");
  // New Conversation has no topic or saved draft: choose the people, then open it.
  await page.goto("/alloy/messages/new");
  const recipients = page.getByRole("searchbox", { name: "To", exact: true });
  await recipients.fill("Bob");
  await recipients.press("Enter");
  const bob = page
    .locator(".alloy-recipient-list .alloy-recipient-row")
    .filter({ hasText: "Bob Chen" });
  await expect(bob).toBeVisible();
  await bob.getByRole("checkbox").check();
  await expect(
    page.getByRole("button", { name: "Remove Bob Chen", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open Conversation", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await capture(page, "new-conversation");
  await page.goto("/alloy/settings");
  await capture(page, "settings-tablet", 820, 1180);
  await capture(page, "settings-mobile", 390, 844);
  // On phones Alloy's destinations are in the More drawer of the tab bar.
  const more = page
    .getByRole("navigation", { name: "Alloy tabs", exact: true })
    .getByRole("button", { name: "More", exact: true });
  await more.click();
  await expect(
    page
      .getByRole("dialog", { name: "More", exact: true })
      .getByRole("link", { name: "Alloy Settings", exact: true }),
  ).toBeVisible();
  await capture(page, "navigation-mobile", 390, 844);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "More" })).toHaveCount(0);
  await expect(more).toBeFocused();
  expect(errors).toEqual([]);
});
