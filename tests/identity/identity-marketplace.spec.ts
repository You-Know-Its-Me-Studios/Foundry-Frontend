import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const api = "http://localhost:3003/api",
  controls = "http://localhost:3004";
test("account identity completes automatically with native account identity, preserves consent and survives logout", async ({
  page,
}) => {
  const handle = `identity${Date.now()}`,
    email = `${handle}@example.test`;
  let session = await (await page.request.get(api + "/auth/session")).json();
  expect(
    (
      await page.request.post(api + "/auth/register", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: {
          name: "Isolated Identity Member",
          handle,
          email,
          password: "Isolated browser password 2026",
          intent: "both",
        },
      })
    ).status(),
  ).toBe(201);
  session = await (await page.request.get(api + "/auth/session")).json();
  const mail = await (await page.request.get(controls + "/mail")).json();
  const token = new URL(
    mail.findLast((m: any) => m.to === email).href,
    "http://localhost:5179",
  ).searchParams.get("token");
  expect(
    (
      await page.request.post(api + "/auth/verify", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: { token },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/workspace/storefront?create=true");
  await page
    .getByLabel("Storefront Name", { exact: true })
    .fill("Isolated Identity Store");
  await page
    .getByLabel("Storefront Handle", { exact: true })
    .fill(`identity-store-${Date.now()}`);
  await page
    .getByRole("button", { name: "Create Storefront", exact: true })
    .click();
  await expect(
    page.getByText("Draft Storefront", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", {
      name: "Verify Identity in Account & Sign-In",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/workspace\/account/);
  await page
    .getByRole("textbox", { name: "Full Legal Name", exact: true })
    .fill("Maria Garcia Lopez");
  await page
    .getByLabel(
      "I Have Reviewed the Identity Verification Privacy Disclosure",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "Verify Identity", exact: true })
    .click();
  await expect(page).toHaveURL(/identity=return/);
  await expect(
    page.getByText("Verification Pending", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Return to Seller Setup", exact: true })
    .click();
  const agreement = page.locator(".market-form").filter({
    has: page.getByRole("heading", {
      name: "Seller Identity & Agreement",
      exact: true,
    }),
  });
  const consent = agreement.locator('input[type="checkbox"]').last();
  await expect(consent).toBeDisabled();
  await expect(consent).not.toBeChecked();
  await page
    .getByRole("textbox", { name: "Full Legal Name", exact: true })
    .fill("Maria Garcia Lopez");
  await consent.scrollIntoViewIfNeeded();
  await page
    .getByRole("textbox", { name: "Storefront Name", exact: true })
    .fill("Preserved Storefront Draft");
  await consent.scrollIntoViewIfNeeded();
  const anchoredY = (await consent.boundingBox())!.y;
  // An external provider result, with the webhook deliberately delayed. The open
  // React page must reconcile it through the authenticated backend automatically.
  expect(
    (
      await page.request.post(controls + "/scenario", {
        data: {
          profileId: session.profileId,
          identityStatus: "Approved",
          multipleIp: true,
          delayIdentityReconcile: true,
        },
      })
    ).ok(),
  ).toBe(true);
  await expect(consent).toBeEnabled({ timeout: 30000 });
  await expect(consent).not.toBeChecked();
  // Removing completed steps changes document height. Preserve the visible consent
  // position through browser scroll anchoring rather than a stale numeric scrollY.
  expect(Math.abs((await consent.boundingBox())!.y - anchoredY)).toBeLessThan(
    60,
  );
  await expect(
    page.getByRole("textbox", { name: "Storefront Name", exact: true }),
  ).toHaveValue("Preserved Storefront Draft");
  await expect(
    page.getByRole("textbox", { name: "Full Legal Name", exact: true }),
  ).toHaveValue("Maria Garcia Lopez");
  await expect(
    page.getByRole("button", { name: "Check Verification", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Verify Identity With Didit",
      exact: true,
    }),
  ).toHaveCount(0);
  const sign = page.getByRole("button", {
    name: "Sign Seller Agreement",
    exact: true,
  });
  await expect(sign).toBeDisabled();
  await mkdir("artifacts/identity", { recursive: true });
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await agreement.scrollIntoViewIfNeeded();
    await agreement.screenshot({
      path: `artifacts/identity/seller-verified-panel-${width}.png`,
    });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `artifacts/identity/seller-verified-${width}.png`,
      fullPage: true,
    });
  }
  await consent.check();
  await sign.click();
  await expect(
    page.getByText("Marketplace Seller Agreement Signed", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Save Storefront Changes", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Save Storefront Changes", exact: true }),
  ).toBeEnabled();
  await page.reload();
  expect(
    (await (await page.request.get(api + "/auth/session")).json()).account
      .identityVerified,
  ).toBe(true);
  const account = await (await page.request.get(api + "/auth/session")).json();
  expect(account.account.identityVerified).toBe(true);
  expect(account.account).not.toHaveProperty("verifiedName");
  await page.goto("/workspace/account");
  await expect(
    page.getByRole("region", { name: "Account Identity", exact: true }),
  ).toContainText("Identity Verified");
  const nativeAgreement = page.locator("#agreements");
  await nativeAgreement.getByRole("textbox", { name: "Full Legal Name", exact: true }).fill("Maria Garcia Lopez");
  await nativeAgreement.getByRole("checkbox").check();
  await nativeAgreement.getByRole("button", { name: "Sign Agreement", exact: true }).click();
  await expect(nativeAgreement.getByText("Your signed agreement is valid.", { exact: true })).toBeVisible();
  const signedHref = await nativeAgreement.getByRole("link", { name: /Download Signed Agreement/ }).getAttribute("href");
  const signedCopy = await page.request.get(signedHref!);
  expect(signedCopy.ok()).toBe(true);
  expect(await signedCopy.text()).toContain("Maria Garcia Lopez");
  await page.reload();
  await expect(nativeAgreement.getByText("Your signed agreement is valid.", { exact: true })).toBeVisible();
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await nativeAgreement.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await nativeAgreement.screenshot({ path: `artifacts/identity/native-agreements-${width}.png` });
  }
  session = await (await page.request.get(api + "/auth/session")).json();
  await page.request.post(api + "/auth/logout", {
    headers: { "X-CSRF-Token": session.csrfToken },
  });
  await page.evaluate(() =>
    window.dispatchEvent(new Event("foundry-account-changed")),
  );
  await expect(
    page.getByRole("heading", { name: "Sign In to Continue", exact: true }),
  ).toBeVisible();
  const signedOut = await (
    await page.request.get(api + "/auth/session")
  ).json();
  expect(signedOut.account).toBe(null);
  await page.goto("/sign-in?next=%2Fworkspace%2Fstorefront");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Isolated browser password 2026");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/storefront/);
  expect(
    (await (await page.request.get(api + "/auth/session")).json()).account
      .identityVerified,
  ).toBe(true);
  await expect(
    page.getByText("Marketplace Seller Agreement Signed", { exact: true }),
  ).toBeVisible();
});
