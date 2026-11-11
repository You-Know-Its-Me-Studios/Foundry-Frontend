import { expect, test } from "@playwright/test";

test("the public site works when the optional activity client is blocked", async ({ page }) => {
  const pageErrors: string[] = [];
  let blockedRequests = 0;
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.route(/\/src\/app\/activityClient\.ts(?:\?|$)/, async route => {
    blockedRequests += 1;
    await route.abort("blockedbyclient");
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Find the right people.*Build what.s next/i })).toBeVisible();
  await expect.poll(() => blockedRequests, { message: "The activity module should be blocked during page instrumentation" }).toBeGreaterThan(0);

  await page.getByRole("textbox", { name: "Search Projects" }).fill("Afterlight");
  await page.getByRole("button", { name: "Search Projects" }).click();
  await expect(page).toHaveURL(/\/projects\?search=Afterlight/);
  await expect(page.getByRole("textbox", { name: "Search Projects" })).toHaveValue("Afterlight");

  await page.goto("/marketplace");
  await expect(page.getByRole("heading", { name: "Marketplace", level: 1 })).toBeVisible();

  await page.goto("/learning");
  await expect(page.getByRole("heading", { name: "Courses", level: 1 })).toBeVisible();

  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Demo Sign-In", level: 1 })).toBeVisible();
  expect(pageErrors).toEqual([]);
});
