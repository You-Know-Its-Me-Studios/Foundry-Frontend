import { test, expect, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
const api = "http://localhost:3003/api",
  controls = "http://localhost:3004";
const consentText =
  "I have read and agree to the Foundry Commercial Access Agreement. I consent to sign it electronically using my full legal name.";
let serial = 0;
test.beforeEach(async ({ page }) => {
  expect(
    (await page.request.post(controls + "/begin-isolated-journey")).ok(),
  ).toBe(true);
});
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
  await page
    .getByRole("button", { name: "Connect Discord", exact: true })
    .click();
  await expect.poll(async () => (await status(page)).connected).toBe(!denied);
}
async function screened(page: Page, id: string) {
  await scenario(page, { id, pending: false });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect
    .poll(async () => (await status(page)).actualLinkedAccess)
    .toBe(true);
}
async function startIdentity(page: Page) {
  await page
    .getByRole("link", {
      name: "Verify Identity in Account & Sign-In",
      exact: true,
    })
    .click();
  await page
    .getByRole("textbox", { name: "Full Legal Name", exact: true })
    .fill("María García López");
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
    page.getByRole("button", { name: "Check Verification", exact: true }),
  ).toHaveCount(0);
}
async function approve(page: Page, id: string) {
  await scenario(page, { id, identityStatus: "Approved" });
  await expect(
    page
      .getByRole("region", { name: "Account Identity" })
      .getByText("Identity Verified", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Return to Discord Connection", exact: true })
    .click();
  await expect(page.getByLabel(consentText, { exact: true })).toBeEnabled();
}
async function sign(page: Page) {
  const checkbox = page.getByLabel(consentText, { exact: true });
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Download Signed Agreement", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue Without Signing", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Check Access", exact: true }),
  ).toHaveCount(0);
}
async function capture(page: Page, name: string, width: number) {
  await mkdir("artifacts/didit/local", { recursive: true });
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".discord-account").scrollIntoViewIfNeeded();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: `artifacts/didit/local/${name}-${width}.png` });
  await page.screenshot({
    path: `artifacts/didit/local/${name}-${width}-full.png`,
    fullPage: true,
  });
  if (await page.locator(".electronic-signing").count())
    await page.locator(".electronic-signing").screenshot({
      path: `artifacts/didit/local/${name}-signing-panel-${width}.png`,
    });
}
test("public access, later identity verification, explicit signing, private copy, reload and reconnect", async ({
  page,
}) => {
  const id = "400000000000000001";
  await register(page, id);
  await screened(page, id);
  const panel = page.locator(".discord-account"),
    policy = (await status(page)).policy;
  await expect(
    panel.getByRole("heading", {
      name: "Foundry Commercial Access Agreement",
      exact: true,
    }),
  ).toBeVisible();
  await expect(panel).toContainText("Version 1.2");
  await expect(panel.locator(".agreement-text")).toHaveCount(0);
  const agreementLink = panel.getByRole("link", {
    name: "Foundry Commercial Access Agreement",
    exact: true,
  });
  await expect(agreementLink).toBeVisible();
  const document = await page.request.get(
    new URL(policy.url).pathname + new URL(policy.url).search,
  );
  expect(document.ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toHaveCount(0);
  await capture(page, "agreement-review", 1440);
  await page
    .getByRole("button", { name: "Continue Without Signing", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByText("Not Signed · Public Channels Only", { exact: true }),
  ).toBeVisible();
  expect((await status(page)).actualAccess).toBe(false);
  await capture(page, "public-only", 375);
  await page
    .getByRole("button", {
      name: "Review Foundry Commercial Access Agreement",
      exact: true,
    })
    .click();
  await startIdentity(page);
  await approve(page, id);
  expect((await status(page)).accepted).toBe(false);
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toBeDisabled();
  const checkbox = page.getByLabel(consentText, { exact: true });
  await checkbox.focus();
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await page.keyboard.press("Space");
  await expect(checkbox).not.toBeChecked();
  await capture(page, "identity-approved", 375);
  await sign(page);
  await expect.poll(async () => (await status(page)).actualAccess).toBe(true);
  const original = (await status(page)).acceptedAt;
  const download = page.waitForEvent("download");
  await page
    .getByRole("link", { name: "Download Signed Agreement", exact: true })
    .click();
  const file = await download;
  const content = await readFile((await file.path())!, "utf8");
  expect(content).toContain("María García López");
  expect(content).toContain(consentText);
  expect(content).toContain("Electronic Signing Receipt");
  for (const width of [1440, 768, 375]) await capture(page, "signed", width);
  await page.reload();
  expect((await status(page)).acceptedAt).toBe(original);
  await page
    .getByRole("button", { name: "Disconnect Discord", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Disconnect Discord", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Connect Discord", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Signed Agreement History", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Connect Discord", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Download Signed Agreement", exact: true }),
  ).toBeVisible();
  expect((await status(page)).acceptedAt).toBe(original);
});
test("name mismatch has a correction path and preserves input after server validation errors", async ({
  page,
}) => {
  const id = "400000000000000002";
  await register(page, id);
  await screened(page, id);
  await startIdentity(page);
  await scenario(page, {
    id,
    identityStatus: "Approved",
    identityName: "Renée O’Connor",
  });
  await expect(
    page.getByRole("region", { name: "Account Identity" }),
  ).toContainText("Identity Verified");
  await page
    .getByRole("link", { name: "Return to Discord Connection", exact: true })
    .click();
  await expect(page.locator(".discord-account")).toContainText(
    "does not match",
  );
  await expect(
    page.getByRole("link", { name: "Request a Name Review", exact: true }),
  ).toBeVisible();
  await capture(page, "name-mismatch", 375);
  await page
    .getByRole("textbox", { name: "Full Legal Name", exact: true })
    .fill("A Different Person");
  await page.getByLabel(consentText, { exact: true }).check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "does not match" }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Full Legal Name", exact: true }),
  ).toHaveValue("A Different Person");
  expect((await status(page)).accepted).toBe(false);
  await page
    .getByRole("textbox", { name: "Full Legal Name", exact: true })
    .fill("Renee O'Connor");
  await page.getByLabel(consentText, { exact: true }).check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Download Signed Agreement", exact: true }),
  ).toBeVisible();
});
test("legacy consent and spoofed callback cannot grant commercial access", async ({
  page,
}) => {
  const id = "400000000000000003";
  await register(page, id);
  await screened(page, id);
  await scenario(page, { id, legacyTerms: true });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.goto(
    "/workspace/account?identity=return&status=Approved&verificationSessionId=forged#discord",
  );
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toHaveCount(0);
  expect((await status(page)).accepted).toBe(false);
  expect((await status(page)).actualAccess).toBe(false);
  const s = await (await page.request.get(api + "/auth/session")).json(),
    p = (await status(page)).policy;
  const response = await page.request.post(api + "/discord/consent", {
    headers: { "X-CSRF-Token": s.csrfToken },
    data: {
      policyId: p.id,
      version: p.version,
      digest: p.digest,
      accepted: true,
      discordUserId: id,
    },
  });
  expect(response.status()).toBe(403);
  await capture(page, "legacy-needs-upgrade", 768);
});
test("screening, underage and incomplete checks prevent signing", async ({
  page,
}) => {
  const id = "400000000000000004";
  await register(page, id);
  await startIdentity(page);
  await approve(page, id);
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toBeDisabled();
  expect((await status(page)).actualLinkedAccess).toBe(false);
  await capture(page, "screening-required", 375);
  await screened(page, id);
  await scenario(page, { id, identityUnderage: true });
  await expect
    .poll(async () => JSON.stringify((await status(page)).signing))
    .toMatch(/verified age of 18/);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText(/verified age of 18/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toHaveCount(0);
  expect((await status(page)).actualAccess).toBe(false);
});
test("storage and provider failures preserve input, then role synchronization retries without signing twice", async ({
  page,
}) => {
  const id = "400000000000000005";
  await register(page, id);
  await screened(page, id);
  await startIdentity(page);
  await approve(page, id);
  await scenario(page, { failIdentity: true });
  await expect(
    page
      .getByRole("region", { name: "Account Identity" })
      .getByText("Identity Verified", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(consentText, { exact: true })).toBeEnabled();
  await page.getByLabel(consentText, { exact: true }).check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Full Legal Name", exact: true }),
  ).toHaveValue("María García López");
  expect(
    (await (await page.request.get(api + "/auth/session")).json()).account
      .identityVerified,
  ).toBe(true);
  await scenario(page, { failIdentity: false });
  await scenario(page, { failArchive: true });
  await page.getByLabel(consentText, { exact: true }).check();
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect((await status(page)).accepted).toBe(false);
  await expect(
    page.getByRole("textbox", { name: "Full Legal Name", exact: true }),
  ).toHaveValue("María García López");
  await capture(page, "storage-failure", 375);
  await scenario(page, { failArchive: false, failAgreement: true });
  await page
    .getByRole("button", { name: "Sign Agreement", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Download Signed Agreement", exact: true }),
  ).toBeVisible();
  await expect.poll(async () => (await status(page)).sync).toBe("failed");
  const signedAt = (await status(page)).acceptedAt;
  await expect(
    page.getByRole("button", { name: "Retry Access Update", exact: true }),
  ).toBeVisible();
  await scenario(page, { failAgreement: false });
  await page
    .getByRole("button", { name: "Retry Access Update", exact: true })
    .click();
  await expect.poll(async () => (await status(page)).actualAccess).toBe(true);
  expect((await status(page)).acceptedAt).toBe(signedAt);
});
test("public agreement, privacy and help describe identity-backed signing without changing anti-circumvention", async ({
  page,
}) => {
  await page.goto("/commercial-access-agreement?version=1.2");
  await expect(page).toHaveTitle(
    "Foundry Commercial Access Agreement | Foundry",
  );
  await expect(page.locator("main")).toContainText("Version 1.2");
  await expect(page.locator("main")).toContainText("civil legal proceedings");
  await expect(page.locator("main")).toContainText(
    "Identity verification alone",
  );
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `artifacts/didit/local/public-agreement-${width}.png`,
      fullPage: true,
    });
  }
  await page.goto("/privacy");
  await expect(page.locator("main")).toContainText(
    "Identity Verification and Electronic Signing",
  );
  await expect(page.locator("main")).toContainText("Didit");
  await page.goto("/help");
  await page
    .locator("summary")
    .filter({ hasText: "How Do Identity Verification and Signing Work?" })
    .click();
  await expect(page.locator("details[open]")).toContainText(
    "Account & Sign-In",
  );
});

test("missing document does not imply unsigned, retains signed copy, and retries without losing history", async ({
  page,
}) => {
  const id = "400000000000000008";
  await register(page, id);
  await screened(page, id);
  await scenario(page, { policy: "missing" });
  try {
    await page.reload();
    const panel = page.locator(".discord-account");
    await expect(panel).toContainText(
      "Your signing status cannot be confirmed",
    );
    await expect(panel.getByText("Not Signed", { exact: true })).toHaveCount(0);
    await expect(
      panel.getByRole("button", { name: "Continue Without Signing" }),
    ).toHaveCount(0);
    await capture(page, "missing-document-unsigned", 1440);
    await capture(page, "missing-document-unsigned", 375);
    await scenario(page, { policy: "restore" });
    await page.getByRole("button", { name: "Retry Loading Agreement" }).click();
    await startIdentity(page);
    await approve(page, id);
    await sign(page);
    const signature = (await status(page)).signing.agreement.signed;
    await scenario(page, { policy: "missing" });
    await page.reload();
    await expect(panel).toContainText("Your signed copy is retained");
    await expect(panel).toContainText("Previously Signed · Version 1.2");
    await expect(
      panel.getByRole("link", {
        name: "Download Signed Agreement",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Continue Without Signing" }),
    ).toHaveCount(0);
    const downloaded = await page.request.get(api + signature.downloadUrl);
    expect(downloaded.ok()).toBe(true);
    expect(await downloaded.text()).toContain(signature.id);
    await capture(page, "missing-document-signed", 1440);
    await capture(page, "missing-document-signed", 375);
    await scenario(page, { policy: "restore" });
    await page.getByRole("button", { name: "Retry Loading Agreement" }).click();
    await expect(
      panel.getByText("Signed · Version 1.2", { exact: true }),
    ).toBeVisible();
  } finally {
    await scenario(page, { policy: "restore" });
  }
});

test("older agreement preserves its copy through fresh signing and pending or failed role synchronization", async ({
  page,
}) => {
  const id = "400000000000000009";
  await register(page, id);
  await screened(page, id);
  await startIdentity(page);
  await approve(page, id);
  await sign(page);
  await scenario(page, { id, olderAgreement: true });
  await page.reload();
  const panel = page.locator(".discord-account");
  await expect(panel).toContainText("Previously Signed · Version 1.0");
  await expect(panel).toContainText("Version 1.2 requires a new signature");
  await expect(page.getByLabel(consentText, { exact: true })).not.toBeChecked();
  await capture(page, "older-agreement", 1440);
  await capture(page, "older-agreement", 375);
  await scenario(page, { pauseDiscord: true });
  try {
    await sign(page);
    await expect(panel).toContainText(
      "Discord access is updating automatically",
    );
    await expect(panel).toContainText("Signed · Version 1.2");
    await expect(
      panel.getByRole("button", { name: "Continue Without Signing" }),
    ).toHaveCount(0);
    await panel.getByText("Signed Agreement History", { exact: true }).click();
    await expect(
      panel.getByRole("link", { name: /Version 1.0/ }),
    ).toBeVisible();
    await capture(page, "signed-pending-sync", 1440);
    await capture(page, "signed-pending-sync", 375);
    await scenario(page, { pauseDiscord: false, failAgreement: true });
    await expect(
      panel.getByRole("button", { name: "Retry Access Update" }),
    ).toBeVisible();
    await capture(page, "signed-failed-sync", 1440);
    await capture(page, "signed-failed-sync", 375);
    await scenario(page, { failAgreement: false });
    await panel.getByRole("button", { name: "Retry Access Update" }).click();
    await expect.poll(async () => (await status(page)).actualAccess).toBe(true);
    await expect(
      panel.getByRole("button", { name: "Retry Access Update" }),
    ).toHaveCount(0);
    const external = panel.getByRole("link", {
      name: "Open Discord",
      exact: true,
    });
    await expect(external).toHaveAttribute("target", "_blank");
    await expect(external).toHaveAttribute("rel", "noopener noreferrer");
    await page.context().route("https://discord.com/channels/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<h1>Isolated External Discord Destination</h1>",
      }),
    );
    const original = page.url();
    const opened = page.context().waitForEvent("page");
    await external.click();
    const other = await opened;
    await expect(
      other.getByRole("heading", {
        name: "Isolated External Discord Destination",
      }),
    ).toBeVisible();
    expect(page.url()).toBe(original);
    expect(await other.evaluate(() => window.opener === null)).toBe(true);
    await other.close();
  } finally {
    await scenario(page, { pauseDiscord: false, failAgreement: false });
  }
});

test("initial loading and failed status reads never show an unsigned choice", async ({
  page,
}) => {
  const id = "400000000000000010";
  await register(page, id);
  await screened(page, id);
  await page.route("**/api/discord/account", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "STORAGE",
          message: "Isolated status unavailable. Retry.",
        },
      }),
    });
  });
  await page.route("**/api/discord/sync", (route) => route.abort("failed"));
  await page.reload();
  const panel = page.locator(".discord-account");
  await expect(
    panel.getByRole("button", { name: "Continue Without Signing" }),
  ).toHaveCount(0);
  await expect(panel.getByText("Not Signed", { exact: true })).toHaveCount(0);
  await expect(
    panel.getByRole("status").filter({ hasText: "Loading" }),
  ).toBeVisible();
  await capture(page, "status-loading", 375);
  await expect(
    panel.getByRole("button", { name: "Retry", exact: true }),
  ).toBeVisible();
  await capture(page, "status-read-failed", 375);
  await page.unroute("**/api/discord/account");
  await page.unroute("**/api/discord/sync");
  await panel.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    panel.getByRole("heading", { name: "Foundry Commercial Access Agreement" }),
  ).toBeVisible();
});

test("a delayed access refresh cannot overwrite a newly signed receipt", async ({
  page,
}) => {
  const id = "400000000000000011";
  await register(page, id);
  await screened(page, id);
  await startIdentity(page);
  await approve(page, id);
  let release!: () => void, started!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const began = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route(
    "**/api/discord/sync",
    async (route) => {
      const old = await route.fetch();
      expect((await old.json()).accepted).toBe(false);
      started();
      await held;
      await route.fulfill({ response: old });
    },
    { times: 1 },
  );
  await page.clock.install();
  await page.clock.fastForward(16000);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await began;
  try {
    await sign(page);
    const before = (await status(page)).signing.agreement.signed.id;
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/discord/sync"),
    );
    release();
    await response;
    await expect(
      page.getByRole("link", {
        name: "Download Signed Agreement",
        exact: true,
      }),
    ).toHaveAttribute("href", new RegExp(before));
    await expect(
      page.getByRole("button", {
        name: "Continue Without Signing",
        exact: true,
      }),
    ).toHaveCount(0);
  } finally {
    release();
  }
});

test("routine revisions retain signed status and the exact original downloadable copy", async ({
  page,
}) => {
  const id = "400000000000000012";
  await register(page, id);
  await screened(page, id);
  await startIdentity(page);
  await approve(page, id);
  await sign(page);
  const prior = await status(page),
    signature = prior.signing.agreement.signed;
  const original = await (
    await page.request.get(api + signature.downloadUrl)
  ).text();
  const account = await (await page.request.get(api + "/auth/session")).json();
  await scenario(page, {
    profileId: account.profileId,
    policyRevision: "routine",
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect
    .poll(async () => (await status(page)).signing.agreement.state)
    .toBe("signed-valid");
  const panel = page.locator(".discord-account");
  await expect(panel).toContainText(
    "Signed · Version " + prior.policy.publicVersion,
  );
  await expect(
    page.getByRole("button", { name: "Continue Without Signing", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sign Agreement", exact: true }),
  ).toHaveCount(0);
  expect((await status(page)).accepted).toBe(true);
  expect(
    await (await page.request.get(api + signature.downloadUrl)).text(),
  ).toBe(original);
  for (const width of [1440, 768, 375])
    await capture(page, "routine-revision", width);
  await page.reload();
  await expect(panel).toContainText(
    "Signed · Version " + prior.policy.publicVersion,
  );
});
