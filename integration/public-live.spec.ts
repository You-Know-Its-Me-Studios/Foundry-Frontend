import { test, expect } from "@playwright/test";
// Opt-in, read-only browser checks against the actual published hostnames.
test.skip(
  process.env.FOUNDRY_LIVE_READONLY !== "1",
  "Set FOUNDRY_LIVE_READONLY=1 for deployed read-only checks.",
);
test("published pages and isolated demo on the actual hostnames", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [path, title] of [
    ["about", "About Foundry"],
    ["how-it-works", "How It Works"],
    ["guidelines", "Community Guidelines"],
    ["terms", "Terms of Service"],
    ["privacy", "Privacy Policy"],
    ["help", "Help & FAQ"],
  ]) {
    await page.goto("https://joinfoundry.xyz/" + path);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Foundry`);
    if (path === "terms" || path === "privacy")
      await expect(
        page.getByText("Effective October 25, 2026 · Version 2026-10-25"),
      ).toBeVisible();
    expect(await page.locator('a[href*="demo.joinfoundry.xyz"]').count()).toBe(
      0,
    );
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => scrollTo(0, 0));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `artifacts/discord/live-${path}-${width}.png`,
        fullPage: true,
      });
      await page.screenshot({
        path: `artifacts/discord/live-${path}-${width}-viewport.png`,
      });
    }
  }
  await page.goto("https://joinfoundry.xyz");
  await expect(page.getByText("Explore the Demo", { exact: true })).toHaveCount(
    0,
  );
  expect(await page.locator('a[href*="demo.joinfoundry.xyz"]').count()).toBe(0);
  await page.screenshot({
    path: "artifacts/discord/live-home-375.png",
    fullPage: true,
  });
  await page.goto("https://demo.joinfoundry.xyz");
  await expect(page.locator(".demo-ribbon")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Afterlight", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/discord/live-demo-home-375.png",
    fullPage: true,
  });
  await page.goto("https://demo.joinfoundry.xyz/help");
  await expect(
    page.getByText("Demo Environment", { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
