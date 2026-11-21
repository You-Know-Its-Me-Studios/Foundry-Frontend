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
  expect(registered.status()).toBe(201);
  const profileId = (await registered.json()).profile.id;
  const mail = (
    (await (await page.request.get(`${controls}/mail`)).json()) as { to: string; href: string }[]
  ).findLast(row => row.to === email && row.href.includes("verify-email"));
  expect(mail).toBeTruthy();
  expect(
    (
      await page.request.post(`${api}/auth/verify`, {
        headers: await headers(),
        data: { token: new URL(mail!.href, api).searchParams.get("token") }
      })
    ).ok()
  ).toBe(true);
  let setup = await (
    await page.request.get(`${api}/workspace/onboarding`, { headers: await headers() })
  ).json();
  for (const fields of [
    { step: "goals", goals: ["learn"] },
    { step: "profile", profile: { headline: "", bio: "", disciplines: [], visibility: "private" } },
    { step: "finish" }
  ]) {
    const response = await page.request.put(`${api}/workspace/onboarding`, {
      headers: await headers(),
      data: {
        revision: setup.revision,
        requestId: crypto.randomUUID(),
        action: "continue",
        ...fields
      }
    });
    expect(response.ok()).toBe(true);
    setup = await response.json();
  }
  expect(setup.complete).toBe(true);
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
