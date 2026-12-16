import { expect, test, type Page } from "@playwright/test";
import { signUp, signUpCode } from "./sign-up";

const api = "http://localhost:3003/api";
const controls = "http://localhost:3004";
const shotDir = process.env.CAPTURE_TOUR_SHOTS_DIR || "";

async function maybeShot(page: Page, name: string) {
  if (!shotDir) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${shotDir}/${name}.png` });
}

async function registerFreshMember(page: Page) {
  const handle = `tour${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `${handle}@example.test`;
  expect((await page.request.post(`${controls}/begin-isolated-journey`)).ok()).toBe(true);
  await signUp(page, api, controls, {
    name: "Nova Builder",
    handle,
    email,
    password: "Isolated tour password 2026!"
  });
  return { email, handle };
}

test.describe("First-visit intent picker, 7-step guided tour, and Help nudge", () => {
  test("desktop (light & dark): sign-up opens picker over Discover, tour runs all 7 steps with preserved goal CTA, Skip shows Help nudge, and Help replays from /creators", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));

    expect((await page.request.post(`${controls}/begin-isolated-journey`)).ok()).toBe(true);
    const handle = `welcome${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const email = `${handle}@example.test`;
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Complete real browser registration -> lands on /welcome with modal over live Discover.
    await page.goto("/register");
    await page.getByLabel("Display Name", { exact: true }).fill("Nova Builder");
    await page.getByLabel("Username", { exact: true }).fill(handle);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("Isolated tour password 2026!");
    await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
    await page.getByRole("button", { name: "Create Account", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Check Your Email", exact: true })).toBeVisible();
    const code = await signUpCode(page, controls, email);
    await page.getByLabel("Digit 1 of 6", { exact: true }).fill(code);
    await expect(page).toHaveURL(/\/welcome$/);

    const picker = page.getByTestId("first-visit-picker");
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("heading", { name: "What do you want to do first?" })).toBeVisible();
    await expect(picker.getByRole("radio")).toHaveCount(6);
    const continueBtn = picker.locator(".first-visit-continue");
    await expect(continueBtn).toBeDisabled();
    await expect(continueBtn).toContainText("Pick one to continue");
    await maybeShot(page, "01-picker-desktop-light");

    // 2. Select "Start a project & recruit" -> Continue CTA activates with exact destination.
    await picker.locator('[data-goal="launch-project"]').click();
    await expect(continueBtn).toBeEnabled();
    await expect(continueBtn).toContainText("Go to New project draft");
    await maybeShot(page, "02-picker-selected-light");

    // Also verify dark theme styling on the picker modal before starting the tour.
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await maybeShot(page, "03-picker-selected-dark");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

    // 3. Click "Take the 1-minute tour" -> moves to / (Discover), starts Step 1 of 7.
    await picker.getByRole("button", { name: "Take the 1-minute tour" }).click();
    await expect(page).toHaveURL(/\/$/);
    const popover = page.locator(".guided-tour-popover");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText("Quick tour · 1 of 7");
    await expect(popover).toContainText("Four spaces, one account");
    await expect(page.locator(".guided-tour-ring")).toBeVisible();
    await maybeShot(page, "04-tour-step1-desktop-light");

    // Step 2: Projects
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 2 of 7");
    await expect(popover).toContainText("Team listings with progress updates");
    await maybeShot(page, "05-tour-step2-projects");

    // Step 3: Workspace
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 3 of 7");
    await expect(popover).toContainText("Workspace");
    await expect(popover).toContainText("Separate from Glint Studio & SDK");

    // Step 4: Build doors
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 4 of 7");
    await expect(popover).toContainText("Publishing & testing builds");

    // Step 5: Package X-Ray (auto-navigates to /marketplace if no badge on current page, spotlights or falls back to inline icon)
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 5 of 7");
    await expect(popover).toContainText("Package X-Ray");
    await expect(
      page.locator('.guided-tour-ring, [data-testid="tour-inline-mark-xray"]').first()
    ).toBeVisible();
    await maybeShot(page, "06-tour-step5-xray");

    // Step 6: Proofline
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 6 of 7");
    await expect(popover).toContainText("Proofline");
    await expect(popover).toContainText("Verified identity");
    await expect(
      page.locator('.guided-tour-ring, [data-testid="tour-inline-mark-proofline"]').first()
    ).toBeVisible();
    await maybeShot(page, "06b-tour-step6-proofline");

    // Step 7: Replay in Help + preserved goal button ("Go to New project draft")
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 7 of 7");
    await expect(popover).toContainText("Help & search");
    const finalBtn = popover.getByRole("button", { name: /Go to New project draft/ });
    await expect(finalBtn).toBeVisible();
    await maybeShot(page, "07-tour-step7-help-light");

    // Capture Step 7 in dark mode too.
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await maybeShot(page, "08-tour-step7-help-dark");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

    // Finish tour -> persists goal + completed status and navigates straight to /projects/new.
    await finalBtn.click();
    await expect(page).toHaveURL(/\/projects\/new$/);
    await expect(popover).toHaveCount(0);

    // 4. Reload Discover -> neither picker nor tour auto-opens again.
    await page.goto("/");
    await page.waitForTimeout(400);
    await expect(picker).toHaveCount(0);
    await expect(popover).toHaveCount(0);

    // Launch tour straight from /creators (no Package X-Ray badge on page) and confirm Step 5 navigates to /marketplace.
    await page.goto("/creators");
    await page.locator(".family-bar-help").click();
    await page.getByRole("menuitem", { name: "Take the 1-minute tour" }).click();
    await expect(popover).toBeVisible();
    await popover.getByRole("button", { name: "Go to step 5 of 7" }).click();
    await expect(page).toHaveURL(/\/marketplace$/);
    await expect(popover).toContainText("Quick tour · 5 of 7");
    await expect(page.locator(".guided-tour-ring")).toBeVisible();
    await maybeShot(page, "08b-tour-step5-from-creators-marketplace");

    // Step 6 Proofline from Marketplace shows the Proofline mark in the tour card when no earned badge is on page.
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 6 of 7");
    await expect(page.getByTestId("tour-inline-mark-proofline")).toBeVisible();
    await maybeShot(page, "08c-tour-step6-proofline-inline-mark");
    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);

    // 5. Open top-bar Help (?) -> Choose a starting point -> Skip for now -> shows Page 11 nudge.
    await page.locator(".family-bar-help").click();
    await page.getByRole("menuitem", { name: "Choose a starting point" }).click();
    await expect(picker).toBeVisible();
    await picker.getByRole("button", { name: "Skip for now" }).click();
    await expect(picker).toHaveCount(0);

    const nudge = page.getByTestId("help-tour-nudge");
    await expect(nudge).toBeVisible();
    await expect(nudge).toContainText("Tour available in Help");
    await maybeShot(page, "09-help-nudge-desktop");

    // Launch tour straight from the Help nudge and verify Escape closes cleanly.
    await nudge.getByRole("button", { name: "Start tour" }).click();
    await expect(nudge).toHaveCount(0);
    await expect(popover).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);

    const status = await (await page.request.get(`${api}/workspace/onboarding`)).json();
    expect(status).toMatchObject({
      onboardingComplete: true,
      tourStatus: "dismissed"
    });
    expect(errors).toEqual([]);
  });

  test("mobile (390x844): bottom sheet expands Glint sub-choices and mobile tour fits cleanly", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));

    await registerFreshMember(page);
    await page.setViewportSize({ width: 390, height: 844 });

    // Auto-opens FirstVisitPicker bottom sheet on Discover for brand-new member.
    await page.goto("/");
    const picker = page.getByTestId("first-visit-picker");
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("radio")).toHaveCount(6);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
    await maybeShot(page, "10-picker-mobile-light");

    // Tap "Play or publish browser games" -> expands inline with Play games / Publish a game buttons.
    const glintCard = picker.locator('[data-goal="glint"]');
    await glintCard.click();
    await glintCard.getByRole("button", { name: "Publish a game" }).click();
    await expect(picker.locator(".first-visit-continue")).toContainText("Go to Studio & SDK");
    await maybeShot(page, "11-picker-mobile-glint-expanded");

    // Start 1-minute tour with Glint Studio preserved.
    await picker.getByRole("button", { name: "Take the 1-minute tour" }).click();
    const popover = page.locator(".guided-tour-popover");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText("Quick tour · 1 of 7");
    await maybeShot(page, "12-tour-step1-mobile");

    // Step 2 (Projects tab) -> verify popover fits strictly inside 390x844 viewport.
    await popover.getByRole("button", { name: "Next" }).click();
    await expect(popover).toContainText("Quick tour · 2 of 7");
    const box = await popover.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    await maybeShot(page, "13-tour-step2-mobile");

    // Jump to Step 7 via progress dot and confirm "Go to Studio & SDK" button is shown.
    await popover.getByRole("button", { name: "Go to step 7 of 7" }).click();
    await expect(popover).toContainText("Quick tour · 7 of 7");
    await expect(popover.getByRole("button", { name: /Go to Studio & SDK/ })).toBeVisible();
    await maybeShot(page, "14-tour-step7-mobile");

    await popover.getByRole("button", { name: /Go to Studio & SDK/ }).click();
    await expect(page).toHaveURL(/\/glint\/studio$/);
    expect(errors).toEqual([]);
  });
});
