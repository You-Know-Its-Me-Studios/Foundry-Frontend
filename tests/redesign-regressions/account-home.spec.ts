import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { makeSeed } from "../fixtures/domain-data";
const person = { ...makeSeed().profiles[0], demo: true };
const evidence = "artifacts/redesign-corrections";
async function setup(page: Page, scene: string, respond: (path: string, body: any) => any) {
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
    const body = route.request().postDataJSON();
    if (path === "/auth/session")
      return route.fulfill({
        json: {
          application: route.request().headers()["x-foundry-app"] || "foundry",
          profileId: scene === "home" ? null : "fixture-account",
          account: scene === "home" ? null : { profileId: "fixture-account", emailVerified: true },
          csrfToken: "local-test",
          providers: []
        }
      });
    const data = await respond(path, body);
    if (data instanceof Error)
      return route.fulfill({
        status: 500,
        json: { error: { code: "STORAGE", message: data.message } }
      });
    if (data !== undefined) return route.fulfill({ json: data });
    return route.fulfill({
      json: path.includes("usage")
        ? { metrics: [] }
        : path.includes("unread")
          ? { total: 0, conversations: [] }
          : path.includes("bootstrap")
            ? { conversations: [], communities: [], people: [], templates: [], preferences: {} }
            : { items: [], total: 0 }
    });
  });
  await page.route("**/account-fixture/**", async route =>
    route.request().resourceType() === "document"
      ? route.fulfill({
          response: await route.fetch({
            url: "http://localhost:5179/tests/redesign-regressions/account-home-fixture.html"
          })
        })
      : route.continue()
  );
  await page.goto(`/account-fixture/${scene}`);
}
async function screenshot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}
test("F12: independent people loading, empty array, failure/retry and populated authorized data", async ({
  page
}) => {
  let state = "loading",
    release: () => void = () => {};
  const wait = new Promise<void>(r => (release = r)),
    calls: any[] = [];
  await setup(page, "home", async (path, body) => {
    if (path !== "/catalog/people") return;
    calls.push(body);
    if (state === "loading") await wait;
    if (state === "error") return new Error("Local people failure");
    return {
      items: state === "populated" ? [person] : [],
      page: 1,
      pageSize: 3,
      total: state === "populated" ? 1 : 0
    };
  });
  const section = page.locator(".foundry-home-people");
  await expect(section).toContainText("Loading People");
  state = "empty";
  release();
  await expect(section).toContainText("No public profiles to display");
  expect(calls[0]).toEqual({ page: 1, pageSize: 3, publicOnly: true, excludeSelf: true });
  await screenshot(page, "home-empty-1280");
  state = "error";
  await page.reload();
  await expect(section.getByRole("alert")).toContainText("People could not be loaded");
  state = "populated";
  await section.getByRole("button", { name: "Retry People" }).click();
  await expect(section).toContainText(person.name);
  await expect(section).toContainText("Demo");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll("main *")]
        .filter(el => el.getBoundingClientRect().right > innerWidth + 1)
        .map(el => ({
          className: el.className,
          width: el.getBoundingClientRect().width,
          right: el.getBoundingClientRect().right
        }))
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      JSON.stringify({ width, overflow })
    ).toBe(true);
    if (width === 390) await screenshot(page, "home-populated-390");
  }
});
function account(status: string) {
  const paid = status !== "free";
  return {
    mode: "disabled",
    orders: [],
    refunds: [],
    credits: [],
    pricing: { currency: "usd" },
    seller: { status: "not-started", chargesEnabled: false, payoutsEnabled: false },
    entitlements: {
      plus: paid && status !== "past_due",
      introductions: 10,
      included: 8,
      purchased: 2,
      resetAt: "2026-12-01T00:00:00Z",
      fullAccess: false
    },
    subscription: paid
      ? {
          profileId: "fixture-account",
          providerId: "local-subscription",
          plan: "monthly",
          status: status === "cancelled" ? "active" : status,
          cancelAtPeriodEnd: status === "cancelled",
          paidThrough: "2026-12-01T00:00:00Z",
          fundedTerms: {
            through: "2026-12-01T00:00:00Z",
            renewalPrice: 1500,
            introductionsPerMonth: 30,
            pricingVersion: 1,
            orderId: "local-order"
          }
        }
      : undefined
  };
}
test("F13: brief billing overview leaves navigation visible and management accessible", async ({
  page
}) => {
  for (const status of ["free", "active", "cancelled", "past_due"]) {
    await setup(page, "billing", path =>
      path === "/commerce/account" ? account(status) : undefined
    );
    for (const width of [1280, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      const summary = page.getByRole("region", { name: "Current Account Summary" }),
        details = page.locator("#billing-plan-details"),
        nav = page.getByRole("navigation", { name: "Billing Sections", exact: true });
      await expect(summary).toBeVisible();
      await expect(details).not.toHaveAttribute("open", "");
      await expect(page.getByText("No Purchases", { exact: true })).toBeVisible();
      const box = await summary.boundingBox(),
        tabs = await nav.boundingBox();
      expect(box!.height).toBeLessThan(width > 700 ? 180 : 270);
      expect(box!.y + box!.height).toBeLessThan(tabs!.y + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true
      );
      if (status === "active" && width === 390) await screenshot(page, "billing-390");
      await summary.getByRole("button", { name: "Manage Membership" }).click();
      await expect(details).toHaveAttribute("open", "");
      await expect(details.locator("summary")).toBeFocused();
      if (status !== "free")
        await expect(details.getByRole("button", { name: /Manage Payment Method/ })).toBeVisible();
      if (status === "active") {
        await details.getByRole("button", { name: "Cancel Membership", exact: true }).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
      }
      await details.locator("summary").click();
    }
  }
});
test("F14: actual balances, allowance, usage events, unavailable and retry states", async ({
  page
}) => {
  let variant = "normal";
  await setup(page, "amity", path =>
    path === "/alloy/amity/billing"
      ? variant === "error"
        ? new Error("Local Amity load failed")
        : {
            eligible: true,
            upgradeHref: "/pricing",
            enabled: variant !== "disabled",
            fullAccess: variant === "full",
            balanceCredits: variant === "long" ? 999999999.1234 : 0,
            balanceMicroUsd: 0,
            includedCredits: 0,
            purchasedCredits: 0,
            reservedCredits: 0,
            reversalDebtCredits: 0,
            maximumRequestCredits: 50,
            membership: { tier: "plus", monthlyCredits: 100, resetAt: "2026-12-01T00:00:00Z" },
            renewalAt: "2026-12-01T00:00:00Z",
            ledger:
              variant === "activity"
                ? [
                    {
                      id: "used",
                      kind: "spend",
                      amountMicroUsd: -12500,
                      releasedMicroUsd: 7500,
                      createdAt: "2026-11-07T12:00:00Z"
                    },
                    {
                      id: "reserved",
                      kind: "reserve",
                      amountMicroUsd: 20000,
                      createdAt: "2026-11-07T11:00:00Z"
                    }
                  ]
                : []
          }
      : undefined
  );
  await expect(page.getByRole("heading", { name: "Usage & Billing", exact: true })).toBeVisible();
  await expect(page.getByText("No credits are currently available.")).toBeVisible();
  await expect(page.getByText("No credit activity is recorded yet.")).toBeVisible();
  const manage = page.getByRole("link", { name: "Manage Membership" });
  await expect(manage).toHaveAttribute("href", /\/workspace\/billing/);
  for (const next of ["activity", "long", "disabled", "full"]) {
    variant = next;
    await page.reload();
    await expect(page.getByRole("heading", { name: "Recent Credit Activity" })).toBeVisible();
    if (next === "activity") {
      await expect(page.locator(".amity-credit-activity")).toContainText("-1.25 credits");
      await expect(page.locator(".amity-credit-activity")).toContainText(
        "0.75 unused credits released"
      );
    }
    if (next === "disabled")
      await expect(page.getByText("Amity AI requests are currently unavailable.")).toBeVisible();
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.getByLabel("Text Size", { exact: true }).selectOption("large");
      await page.getByLabel("Density", { exact: true }).selectOption("comfortable");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true
      );
      if (next === "activity" && width === 390) await screenshot(page, "amity-390");
    }
  }
  variant = "error";
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Local Amity load failed");
  variant = "normal";
  await page.getByRole("button", { name: /Retry/ }).click();
  await expect(page.getByText("No credit activity is recorded yet.")).toBeVisible();
});
