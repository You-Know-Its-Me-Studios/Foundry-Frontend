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
async function select(page: Page, name: string, option: string) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Settings saved." }),
  ).toBeVisible();
}
test("real saved preferences, theme boundaries, opened menus and search focus", async ({
  page,
  request,
}) => {
  expect(
    (await (await request.get("http://localhost:4320/fixture")).json())
      .isolated,
  ).toBe(true);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/sign-in?next=%2Falloy%2Fsettings");
  await page.getByLabel("Email", { exact: false }).fill("casey@alloy.test");
  await page
    .getByLabel("Password", { exact: false })
    .fill("Alloy browser test password 2026!");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy\/settings$/);
  await expect(
    page.getByRole("combobox", { name: "Theme", exact: true }),
  ).toBeVisible();
  await capture(page, "settings-graphite");
  await page.getByRole("combobox", { name: "Theme", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  expect(
    await page
      .getByRole("listbox")
      .evaluate((node) => !!node.closest(".alloy-app")),
  ).toBe(true);
  await capture(page, "dropdown-graphite");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("combobox", { name: "Theme", exact: true }),
  ).toBeFocused();
  await select(page, "Theme", "Light");
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await select(page, "Accent color", "Violet");
  await select(page, "Text size", "Large");
  await page.reload();
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-accent",
    "violet",
  );
  await expect(
    page.getByRole("combobox", { name: "Text size", exact: true }),
  ).toHaveText(/Large/);
  await page
    .getByRole("combobox", { name: "Accent color", exact: true })
    .click();
  await capture(page, "dropdown-light");
  const lightMenuColor = await page
    .getByRole("listbox")
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(lightMenuColor).not.toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Foundry" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--bg")
        .trim()
        .toLowerCase(),
    ),
  ).toBe("#121416");
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--accent")
        .trim()
        .toLowerCase(),
    ),
  ).toBe("#e4bc62");
  await page.goto("/alloy/settings");
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-theme",
    "light",
  );
  const alloyColor = await page
    .locator(".alloy-layout")
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  await page.addStyleTag({
    content:
      ":root { --bg: red; --accent: lime; --display: serif; --muted: magenta; }",
  });
  expect(
    await page
      .locator(".alloy-layout")
      .evaluate((node) => getComputedStyle(node).backgroundColor),
  ).toBe(alloyColor);
  await select(page, "Theme", "Graphite");
  await select(page, "Accent color", "Gold");
  await select(page, "Text size", "Standard");
  await page.goto("/alloy/search");
  const search = page.getByRole("textbox", {
    name: "Search conversations, work, and people",
    exact: true,
  });
  await search.click();
  await search.fill("Casey");
  expect(
    await search.evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  expect(
    await page
      .locator(".alloy-search-form")
      .evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  await capture(page, "search-pointer");
  await page.getByRole("button", { name: "Search", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(search).toBeFocused();
  expect(
    await search.evaluate((node) => getComputedStyle(node).outlineStyle),
  ).toBe("none");
  expect(
    await page
      .locator(".alloy-search-form")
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
  await page.goto("/alloy/messages/new");
  await page
    .getByRole("textbox", { name: "Find people", exact: true })
    .fill("Bob");
  await expect(
    page
      .locator(".alloy-person-options")
      .getByText("Bob Chen", { exact: true }),
  ).toBeVisible();
  await page.locator(".alloy-person-options").getByRole("checkbox").check();
  await page
    .getByRole("textbox", {
      name: "Conversation topic (optional)",
      exact: true,
    })
    .fill("A saved conversation draft");
  await page
    .getByRole("link", { name: "Back to messages", exact: true })
    .click();
  await page.goto("/alloy/messages/new");
  await expect(
    page.getByRole("textbox", {
      name: "Conversation topic (optional)",
      exact: true,
    }),
  ).toHaveValue("A saved conversation draft");
  await expect(
    page.locator(".alloy-person-options").getByRole("checkbox"),
  ).toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await capture(page, "new-conversation");
  await page.goto("/alloy/settings");
  await capture(page, "settings-tablet", 820, 1180);
  await capture(page, "settings-mobile", 390, 844);
  await page
    .getByRole("button", { name: "Open Alloy navigation", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Alloy settings", exact: true }),
  ).toBeVisible();
  await capture(page, "navigation-mobile", 390, 844);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open Alloy navigation", exact: true }),
  ).toBeFocused();
  expect(errors).toEqual([]);
});
