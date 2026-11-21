import { expect, test, type Page } from "@playwright/test";

const api = "http://localhost:3003/api";
const controls = "http://localhost:3004";
const password = "Isolated launch journey password 2026!";
test.use({ actionTimeout: 15000 });
const session = async (page: Page) => (await page.request.get(`${api}/auth/session`, {
  headers: { "X-Foundry-App": "foundry" }
})).json();
const headers = async (page: Page) => ({
  "X-Foundry-App": "foundry", "X-CSRF-Token": (await session(page)).csrfToken
});
async function capturedLink(page: Page, email: string, kind: string) {
  let message: { to: string; href: string } | undefined;
  await expect.poll(async () => {
    const messages: { to: string; href: string }[] = await (await page.request.get(`${controls}/mail`)).json();
    message = messages.findLast(row => row.to === email && row.href.includes(kind));
    return !!message;
  }, { message: `Captured ${kind} email` }).toBe(true);
  // The capture adapter receives the relative link before the production mailer
  // resolves it against its configured frontend origin.
  const url = new URL(message!.href, "http://localhost:5179");
  expect(url.origin).toBe("http://localhost:5179");
  return url.href;
}

test.beforeEach(async ({ page }) => {
  // Separate synthetic members sharing one loopback IP; application limits are
  // unchanged within a journey and in production.
  expect((await page.request.post(`${controls}/begin-isolated-journey`)).ok()).toBe(true);
});

async function newMember(page: Page) {
  const handle = `launch_${crypto.randomUUID().replaceAll("-", "").slice(0, 14)}`;
  const email = `${handle}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Display Name", { exact: true }).fill(`Launch ${handle}`);
  await page.getByLabel("Handle", { exact: true }).fill(handle);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  const registration = page.waitForResponse(r => r.url() === `${api}/auth/register` && r.request().method() === "POST");
  await page.getByRole("button", { name: "Create Account", exact: true }).click();
  expect((await registration).status()).toBe(201);
  await expect(page).toHaveURL(/\/onboarding/);
  const setup = await (await page.request.get(`${api}/workspace/onboarding`)).json();
  const learn = setup.options.find((goal: { id: string }) => goal.id === "learn");
  expect(learn).toBeTruthy();
  await page.getByRole("checkbox", { name: learn.label, exact: true }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("button", { name: "Check Verification", exact: true })).toBeVisible();
  await page.goto(await capturedLink(page, email, "verify-email"));
  await page.getByRole("button", { name: "Verify Email", exact: true }).click();
  await expect(page.getByText("Your email is verified.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await page.getByLabel("Profile Visibility", { exact: true }).selectOption("private");
  await page.getByRole("button", { name: "Finish Setup", exact: true }).click();
  await expect.poll(async () => (await session(page)).account?.onboardingRequired).toBe(false);
  await expect(page).toHaveURL(/\/learning\/courses$/);
  return { email, handle };
}

test("fresh member completes browser registration, verification, setup and password recovery", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const { email } = await newMember(page);
  expect((await page.request.post(`${api}/auth/logout`, { headers: await headers(page) })).ok()).toBe(true);
  await page.goto("/forgot-password?next=%2Fworkspace");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email a Password Link", exact: true }).click();
  await expect(page.getByRole("link", { name: "Sign In", exact: true })).toBeVisible();
  await page.goto(await capturedLink(page, email, "reset-password"));
  const replacement = "Updated isolated journey password 2026!";
  await page.getByLabel("New Password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Update Password", exact: true }).click();
  await expect(page.getByText("Your password has been updated. Sign in again.")).toBeVisible();
  await page.getByRole("link", { name: "Sign In", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await page.reload();
  expect((await session(page)).account.email).toBe(email);
  expect(errors).toEqual([]);
});

test("free member saves a product draft and accepts seller clickwrap independently", async ({ page }) => {
  const { handle } = await newMember(page);
  await page.goto("/workspace/storefront");
  await page.getByRole("link", { name: "Create Your Storefront", exact: true }).click();
  await page.getByLabel("Storefront Name", { exact: true }).fill(`Store ${handle}`);
  await page.getByLabel("Storefront Handle", { exact: true }).fill(handle.replaceAll("_", "-"));
  await page.getByRole("button", { name: "Create Storefront", exact: true }).click();
  await expect(page.getByText("Draft Storefront", { exact: false })).toBeVisible();
  const account = await (await page.request.get(`${api}/marketplace/account`)).json();
  expect(account.agreementSigned).toBe(false);
  expect(account.stores).toHaveLength(1);
  await page.goto(`/workspace/marketplace/products/new?store=${account.stores[0].id}`);
  await page.getByLabel("Product Title", { exact: true }).fill(`Resource ${handle}`);
  await page.getByRole("button", { name: "Create Product Draft", exact: true }).click();
  await expect(page).not.toHaveURL(/\/products\/new/);
  await page.reload();
  await expect(page.getByLabel("Product Title", { exact: true })).toHaveValue(`Resource ${handle}`);
  const draftUrl = page.url();
  await page.goto(`/workspace/commercial-onboarding?capabilities=commercial,marketplace&returnTo=${encodeURIComponent(new URL(draftUrl).pathname)}`);
  const commercial = page.locator('input[name="commercialAccessAgreement"]');
  const seller = page.locator('input[name="marketplaceSellerAgreement"]');
  await expect(commercial).not.toBeChecked();
  await expect(seller).not.toBeChecked();
  await seller.check();
  await page.getByRole("button", { name: "Accept Marketplace Seller Agreement", exact: true }).click();
  await expect(page.getByText("Marketplace Seller Agreement Accepted", { exact: true })).toBeVisible();
  await expect(commercial).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Sign Commercial Access Agreement", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Continue Original Action", exact: true })).toBeDisabled();
  expect((await (await page.request.get(`${api}/marketplace/account`)).json()).agreementSigned).toBe(true);
  await page.goto(draftUrl);
  await expect(page.getByLabel("Product Title", { exact: true })).toHaveValue(`Resource ${handle}`);
});

test("mobile member can complete registration and setup without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await newMember(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
