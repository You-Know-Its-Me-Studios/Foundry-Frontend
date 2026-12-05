import { expect, test } from "@playwright/test";

const api = "http://localhost:3003/api";
const controls = "http://localhost:3004";

test("verified member signs in, saves a chart, reloads it, and signs out", async ({ page }) => {
  const email = `browser-${crypto.randomUUID()}@example.test`;
  const password = "Isolated browser journey password 2026!";
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const session = async () =>
    (
      await page.request.get(`${api}/auth/session`, { headers: { "X-Foundry-App": "foundry" } })
    ).json();
  const headers = async () => ({
    "X-CSRF-Token": (await session()).csrfToken,
    "X-Foundry-App": "foundry"
  });
  const termsResponse = await page.request.get(`${api}/auth/registration-terms`);
  expect(termsResponse.ok()).toBe(true);
  const terms = await termsResponse.json();
  const registered = await page.request.post(`${api}/auth/register`, {
    headers: await headers(),
    data: {
      name: "Browser Journey",
      handle: `browser_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`,
      email,
      password,
      intent: "explore",
      ageConfirmed: true,
      terms: {
        policyId: terms.policyId,
        digest: terms.digest,
        guidelinesPolicyId: terms.guidelinesPolicyId,
        guidelinesDigest: terms.guidelinesDigest,
        statement: terms.statement
      }
    }
  });
  // Sign-up emails a six-digit code; confirming it creates the verified account and signs it in.
  expect(registered.status()).toBe(202);
  const { registrationId } = await registered.json();
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const messages = (await (await page.request.get(`${controls}/mail`)).json()) as {
          to: string;
          title: string;
          body: string;
        }[];
        code = messages
          .findLast(row => row.to === email && row.title === "Your Foundry Sign-Up Code")
          ?.body.match(/\b(\d{6})\b/)?.[1];
        return !!code;
      },
      { message: "Captured sign-up code email" }
    )
    .toBe(true);
  const verified = await page.request.post(`${api}/auth/register/verify`, {
    headers: await headers(),
    data: { registrationId, code }
  });
  expect(verified.status()).toBe(201);
  const profileId = (await verified.json()).profile.id;
  expect(
    (
      await page.request.post(`${controls}/scenario`, { data: { profileId, membership: "pro" } })
    ).ok()
  ).toBe(true);
  expect((await page.request.post(`${api}/auth/logout`, { headers: await headers() })).ok()).toBe(
    true
  );

  await page.goto("/sign-in?next=%2Fworkspace%2Fanalytics");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/analytics/);
  await page.getByRole("button", { name: "Charts & Graphs", exact: true }).click();
  await page.getByRole("button", { name: "Create Chart", exact: true }).first().click();
  await page.getByLabel("Report name", { exact: true }).fill("Browser smoke report");
  await page.getByRole("button", { name: "Save report", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Browser smoke report", exact: true }).first()
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Browser smoke report", exact: true }).first()
  ).toBeVisible();
  const saved = await (
    await page.request.get(`${api}/membership-tools/custom-reports`, { headers: await headers() })
  ).json();
  expect(
    saved.items.some((report: { name: string }) => report.name === "Browser smoke report")
  ).toBe(true);
  expect((await page.request.post(`${api}/auth/logout`, { headers: await headers() })).ok()).toBe(
    true
  );
  expect(
    (
      await page.request.get(`${api}/membership-tools/custom-reports`, {
        headers: { "X-Foundry-App": "foundry" }
      })
    ).status()
  ).toBe(401);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign In to Continue", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Sign In", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign In", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
