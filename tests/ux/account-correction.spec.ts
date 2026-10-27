import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const api = "http://localhost:3003/api",
  controls = "http://localhost:3004";
test("legacy selections migrate and persist without hidden matching controls or query rules", async ({
  page,
}) => {
  await page.request.post(controls + "/begin-isolated-journey");
  const csrf = (await (await page.request.get(api + "/auth/session")).json())
      .csrfToken,
    handle = "legacy" + Date.now();
  const r = await page.request.post(api + "/auth/register", {
    headers: { "X-CSRF-Token": csrf },
    data: {
      name: "Isolated Member",
      handle,
      email: handle + "@example.test",
      password: "Isolated browser password 2026",
      intent: "explore",
    },
  });
  expect(r.status()).toBe(201);
  const profile = (await r.json()).profile;
  expect(
    (
      await page.request.post(controls + "/scenario", {
        data: { profileId: profile.id, legacyOpenness: true },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/workspace/settings?tab=availability");
  await expect(
    page.getByRole("checkbox", { name: "Paid Work", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "Equity / Ownership", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByText("Preference Matching", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Conditions", { exact: true })).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Skill Exchange", exact: true })
    .check();
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeEnabled();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Skill Exchange", exact: true }),
  ).toBeChecked();
  const view = await (await page.request.get(api + "/view")).json(),
    saved = view.profiles.find((p: any) => p.id === profile.id);
  expect(saved).not.toHaveProperty("opennessMatch");
  expect(saved.openness).toEqual([
    { kind: "paid-work" },
    { kind: "equity-ownership" },
    { kind: "skill-exchange" },
  ]);
  await page.goto(
    "/people?opennessMode=all&openness=paid-work&technology=TypeScript",
  );
  await expect(page).not.toHaveURL(/opennessMode/);
  await expect(page).toHaveURL(/technology=TypeScript/);
});
test("policy notices record actual display, link the full document, and require a separate unchecked consent", async ({
  page,
}) => {
  await page.request.post(controls + "/begin-isolated-journey");
  const csrf = (await (await page.request.get(api + "/auth/session")).json())
      .csrfToken,
    handle = "notice" + Date.now();
  const r = await page.request.post(api + "/auth/register", {
    headers: { "X-CSRF-Token": csrf },
    data: {
      name: "Isolated Notice Member",
      handle,
      email: handle + "@example.test",
      password: "Isolated browser password 2026",
      intent: "explore",
    },
  });
  expect(r.status()).toBe(201);
  const profile = (await r.json()).profile;
  await page.request.post(controls + "/scenario", {
    data: { profileId: profile.id, policyRevision: "material" },
  });
  await page.goto("/workspace/account");
  const notices = page.getByRole("complementary", { name: "Policy Updates" });
  await expect(notices).toContainText("Version 9.1");
  await expect
    .poll(
      async () =>
        (await (await page.request.get(api + "/auth/policy-notices")).json())[0]
          ?.delivered,
    )
    .toBe(true);
  const link = notices.getByRole("link", { name: "Read the Changes" });
  const href = await link.getAttribute("href");
  await page.goto(href!);
  await expect(page.locator("main")).toContainText("Version 9.1");
  await page.goto("/workspace/account");
  await notices.getByRole("button", { name: "Dismiss Notice" }).click();
  await expect(notices).toHaveCount(0);
  await page.request.post(controls + "/scenario", {
    data: { profileId: profile.id, policyRevision: "privacy-consent" },
  });
  await page.reload();
  const consent = notices.getByRole("checkbox");
  await expect(consent).not.toBeChecked();
  await expect(
    notices.getByRole("button", { name: "Confirm Consent" }),
  ).toBeDisabled();
  await expect(
    notices.getByRole("button", { name: "Dismiss Notice" }),
  ).toHaveCount(0);
  await mkdir("artifacts/account-correction", { recursive: true });
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `artifacts/account-correction/policy-consent-${width}.png`,
    });
  }
  await consent.check();
  await notices.getByRole("button", { name: "Confirm Consent" }).click();
  await expect(notices).toHaveCount(0);
  await page.reload();
  await expect(notices).toHaveCount(0);
  await page.goto("/marketplace/seller-agreement");
  await expect(
    page.getByRole("heading", {
      name: "Foundry Marketplace Seller Agreement",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Download Agreement", exact: true }),
  ).toBeVisible();
});
