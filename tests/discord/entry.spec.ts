import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const api = "http://localhost:3003/api",
  controls = "http://localhost:3004";
let serial = 0;
async function scenario(page: Page, data: unknown) {
  expect((await page.request.post(controls + "/scenario", { data })).ok()).toBe(
    true,
  );
}
async function status(page: Page) {
  return (await page.request.get(api + "/discord/account")).json();
}
async function register(page: Page, id: string, denied = false) {
  const handle = "discord" + Date.now() + ++serial,
    email = handle + "@example.test";
  let session = await (await page.request.get(api + "/auth/session")).json();
  expect(
    (
      await page.request.post(api + "/auth/register", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: {
          name: "Isolated Discord Member",
          handle,
          email,
          password: "Isolated browser password 2026",
          intent: "both",
        },
      })
    ).status(),
  ).toBe(201);
  session = await (await page.request.get(api + "/auth/session")).json();
  const mails = await (await page.request.get(controls + "/mail")).json();
  const token = new URL(
    mails.findLast((m: any) => m.to === email).href,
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
  // No external provider requests: real local OAuth state/callback and persistence,
  // with only Discord's authorization screen and transport replaced by fixtures.
  await page.route("https://discord.com/oauth2/authorize**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("scope")).toBe("identify guilds.join");
    const target = new URL(api + "/auth/discord/callback");
    target.searchParams.set("state", url.searchParams.get("state")!);
    target.searchParams.set(
      denied ? "error" : "code",
      denied ? "access_denied" : id,
    );
    await route.fulfill({
      status: 302,
      headers: { Location: target.href },
      body: "",
    });
  });
  await page.goto("/workspace/account?connect=discord");
  await expect(
    page.getByRole("button", { name: "Connect Discord", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Connect Discord", exact: true })
    .click();
}
async function capture(page: Page, name: string, width: number) {
  await mkdir("artifacts/discord-entry/local", { recursive: true });
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".discord-account").scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: `artifacts/discord-entry/local/${name}-${width}.png`,
  });
  await page.screenshot({
    path: `artifacts/discord-entry/local/${name}-${width}-full.png`,
    fullPage: true,
  });
}
test("skip, public access, later signing, reload, unlink and reconnect preserve exact acceptance", async ({
  page,
}) => {
  const id = "400000000000000001";
  await register(page, id);
  await expect(
    page.getByRole("region", { name: "Agreement Text", exact: true }),
  ).toContainText("You Know Its Me Studios");
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toBeDisabled();
  const checkbox = page.getByLabel(
    "I Have Read and Accept the Terms of Service",
    { exact: true },
  );
  await page
    .getByRole("region", { name: "Agreement Text", exact: true })
    .focus();
  await expect(
    page.getByRole("region", { name: "Agreement Text", exact: true }),
  ).toBeFocused();
  await checkbox.focus();
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await page.keyboard.press("Space");
  await expect(checkbox).not.toBeChecked();
  await capture(page, "agreement-review", 1440);
  await page
    .getByRole("button", { name: "Continue Without Signing", exact: true })
    .click();
  await scenario(page, { id, pending: false });
  await page.getByRole("button", { name: "Check Access", exact: true }).click();
  await expect
    .poll(async () => (await status(page)).actualLinkedAccess)
    .toBe(true);
  await page.reload();
  await expect(
    page.getByText("Not Signed · Public Channels Only", { exact: true }),
  ).toBeVisible();
  await capture(page, "public-only", 375);
  expect((await status(page)).actualAccess).toBe(false);
  await page
    .getByRole("button", { name: "Review and Sign Agreement", exact: true })
    .click();
  await page
    .getByLabel("I Have Read and Accept the Terms of Service", { exact: true })
    .check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect.poll(async () => (await status(page)).actualAccess).toBe(true);
  await page.reload();
  const acceptedAt = (await status(page)).acceptedAt;
  await expect(
    page.locator(".discord-role-grid").getByText("Assigned", { exact: true }),
  ).toHaveCount(2);
  for (const width of [1440, 768, 375]) await capture(page, "signed", width);
  await page
    .getByRole("button", { name: "Disconnect Discord", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Disconnect Discord", exact: true })
    .click();
  await expect
    .poll(async () => (await status(page)).actualLinkedAccess)
    .toBe(false);
  await page
    .getByRole("button", { name: "Connect Discord", exact: true })
    .click();
  await expect.poll(async () => (await status(page)).actualAccess).toBe(true);
  expect((await status(page)).acceptedAt).toBe(acceptedAt);
});
test("screening prevents both grants; failed agreement sync recovers without re-signing", async ({
  page,
}) => {
  const id = "400000000000000002";
  await register(page, id);
  await page
    .getByLabel("I Have Read and Accept the Terms of Service", { exact: true })
    .check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect.poll(async () => (await status(page)).accepted).toBe(true);
  expect((await status(page)).actualLinkedAccess).toBe(false);
  await capture(page, "screening-pending", 375);
  await scenario(page, { id, pending: false, failAgreement: true });
  await page.getByRole("button", { name: "Check Access", exact: true }).click();
  await expect.poll(async () => (await status(page)).sync).toBe("failed");
  await page.reload();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Isolated agreement role failure" }),
  ).toBeVisible();
  await capture(page, "role-sync-failure", 375);
  await scenario(page, { failAgreement: false });
  await page.getByRole("button", { name: "Check Access", exact: true }).click();
  await expect.poll(async () => (await status(page)).actualAccess).toBe(true);
  await page.reload();
  await expect(
    page.locator(".discord-role-grid").getByText("Assigned", { exact: true }),
  ).toHaveCount(2);
});
test("failed authorized joining can retry; existing members keep their roles", async ({
  page,
}) => {
  const id = "400000000000000003";
  await scenario(page, { failJoin: true });
  await register(page, id);
  await expect.poll(async () => (await status(page)).join.state).toBe("failed");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Retry Joining", exact: true }),
  ).toBeVisible();
  await capture(page, "join-failure", 768);
  await scenario(page, { id, pending: false, failJoin: false });
  await page
    .getByRole("button", { name: "Retry Joining", exact: true })
    .click();
  await expect
    .poll(async () => (await status(page)).join.state)
    .toBe("complete");
  await expect
    .poll(async () => (await status(page)).actualLinkedAccess)
    .toBe(true);
  const state = await (await page.request.get(controls)).json();
  expect(state.members.find((m: any) => m.id === id).roles).toContain(
    "existing-unrelated-role",
  );
});
test("denied authorization leaves the Foundry account disconnected", async ({
  page,
}) => {
  await register(page, "400000000000000004", true);
  await expect(
    page.getByRole("alert").filter({ hasText: "connection canceled" }),
  ).toBeVisible();
  expect((await status(page)).connected).toBe(false);
  await capture(page, "denied", 375);
});
