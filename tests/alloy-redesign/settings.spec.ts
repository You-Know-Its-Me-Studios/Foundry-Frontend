import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { resolve } from "node:path";
import {
  api,
  capture,
  control,
  fixture,
  headers,
  login,
  post,
  read,
} from "./helpers";

async function preferences(context: BrowserContext, patch: object) {
  const session = await (
    await context.request.get(`${api}/auth/session`, { headers })
  ).json();
  const response = await context.request.patch(`${api}/alloy/preferences`, {
    headers: { ...headers, "X-CSRF-Token": session.csrfToken },
    data: patch,
  });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
async function selected(page: Page, label: string, value: string) {
  await page
    .getByRole("group", { name: label, exact: true })
    .getByRole("button", { name: value, exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "All changes saved" }),
  ).toBeVisible();
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("19 Files uses contextual details, real operations and bounded preview recovery", async ({
  page,
  context,
}) => {
  const data = await fixture(context);
  await login(context);
  const session = await (
    await context.request.get(`${api}/auth/session`, { headers })
  ).json();
  const write = async (path: string, body: object) => {
    const response = await context.request.post(`${api}/files${path}`, {
      headers: { ...headers, "X-CSRF-Token": session.csrfToken },
      data: body,
    });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const files = async (folder?: string) => {
    const response = await context.request.get(
      `${api}/files?view=files${folder ? `&folder=${folder}` : ""}`,
      { headers },
    );
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  let root = await files();
  const folder =
    root.items.find(
      (row: { kind: string; name: string }) =>
        row.kind === "folder" && row.name === "Moss & Mechanics",
    ) ||
    (await write("/folders", { name: "Moss & Mechanics", parentId: null }));
  let content = await files(folder.id);
  for (const name of ["Reference Images", "Test Fixtures"])
    if (!content.items.some((row: { name: string }) => row.name === name))
      await write("/folders", { name, parentId: folder.id });
  const moving = root.items.filter((row: { id: string }) =>
    [data.image, data.textMedia].includes(row.id),
  );
  if (moving.length)
    await write("/actions", {
      action: "move",
      items: moving.map(
        ({
          source,
          id,
          revision,
        }: {
          source: string;
          id: string;
          revision: number;
        }) => ({ source, id, revision }),
      ),
      target: folder.id,
    });
  content = await files(folder.id);
  let image = content.items.find(
    (row: { id: string }) => row.id === data.image,
  );
  if (image.starred) {
    await write("/actions", {
      action: "star",
      items: [{ source: image.source, id: image.id, revision: image.revision }],
      starred: false,
    });
    content = await files(folder.id);
    image = content.items.find((row: { id: string }) => row.id === data.image);
  }
  if (image.name !== "working-reference.webp")
    await write("/actions", {
      action: "rename",
      items: [{ source: image.source, id: image.id, revision: image.revision }],
      name: "working-reference.webp",
    });
  await page.goto(`/alloy/files?folder=${folder.id}`);
  await expect(
    page.getByRole("heading", { name: "My Files", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "working-reference.webp", exact: true })
    .click();
  const pane = page.locator(".my-files-details");
  await expect(pane).toBeVisible();
  await expect(pane.locator("img")).toBeVisible();
  await expect
    .poll(() =>
      pane
        .locator("img")
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await capture(page, "19-My-Files.png");
  const download = await pane
    .getByRole("link", { name: "Download", exact: true })
    .getAttribute("href");
  const delivered = await context.request.get(download!);
  expect(delivered.ok(), await delivered.text()).toBe(true);
  expect((await delivered.body()).length).toBeGreaterThan(0);
  await pane
    .getByRole("button", { name: "Star working-reference.webp", exact: true })
    .click();
  await expect(
    pane.getByRole("button", {
      name: "Unstar working-reference.webp",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await pane.getByRole("button", { name: "Rename", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename", exact: true });
  await dialog
    .getByLabel("Name", { exact: true })
    .fill("working-reference-renamed.webp");
  await dialog.getByRole("button", { name: "Save Name", exact: true }).click();
  await expect(
    pane.getByRole("heading", {
      name: "working-reference-renamed.webp",
      exact: true,
    }),
  ).toBeVisible();
  await pane.getByRole("button", { name: "Rename", exact: true }).click();
  await dialog
    .getByLabel("Name", { exact: true })
    .fill("working-reference.webp");
  await dialog.getByRole("button", { name: "Save Name", exact: true }).click();
  await page
    .getByRole("button", { name: "Close File Details", exact: true })
    .click();
  await expect(pane).toHaveCount(0);
  await page.route(`**/api/files/media/${data.image}/content*`, (route) =>
    route.abort("failed"),
  );
  await page
    .getByRole("button", { name: "working-reference.webp", exact: true })
    .click();
  await expect(
    pane.getByText("This preview could not load.", { exact: false }),
  ).toBeVisible();
  for (let attempt = 0; attempt < 2; attempt++) {
    await pane
      .getByRole("button", { name: "Retry Preview", exact: true })
      .click();
    await expect(
      pane.getByText("This preview could not load.", { exact: false }),
    ).toBeVisible();
  }
  await expect(
    pane.getByRole("button", { name: "Retry Preview", exact: true }),
  ).toBeDisabled();
  await expect(
    pane.getByRole("link", { name: "Download", exact: true }),
  ).toBeVisible();
  await page.unroute(`**/api/files/media/${data.image}/content*`);
  await page
    .getByRole("button", { name: "Close File Details", exact: true })
    .click();
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await noOverflow(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "working-reference.webp", exact: false })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: "File details", exact: true }),
  ).toBeVisible();
  await noOverflow(page);
  await page.keyboard.press("Escape");
  await expect(pane).toHaveCount(0);
  await page.setViewportSize({ width: 1586, height: 992 });
  await page
    .getByRole("button", { name: "save-compatibility.md", exact: true })
    .click();
  await pane.locator("summary").click();
  await pane.getByRole("button", { name: "Move to Bin", exact: true }).click();
  const bin = page.getByRole("dialog", { name: "Move to Bin?", exact: true });
  await bin.getByRole("button", { name: "Move to Bin", exact: true }).click();
  await expect(bin).toHaveCount(0);
  await page
    .locator(".my-files-tabs")
    .getByRole("button", { name: "Bin", exact: true })
    .click();
  await page
    .getByRole("button", { name: "save-compatibility.md", exact: true })
    .click();
  await pane.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(pane).toHaveCount(0);
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "save-compatibility.md", exact: true }),
  ).toBeVisible();
  console.log(`Reference19 isolated folder: ${folder.id}`);
});

test("21 Appearance matches the shared settings composition and persists real immediate preferences", async ({
  page,
  context,
}) => {
  await login(context);
  await preferences(context, {
    appearance: {
      textSize: "standard",
      density: "comfortable",
      reducedMotion: false,
    },
  });
  await page.goto("/alloy/settings");
  await expect(
    page.getByRole("heading", { name: "Appearance", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('.alloy-settings-nav a[aria-current="page"]'),
  ).toHaveText("Appearance");
  await capture(page, "21-Appearance-Settings.png");
  await selected(page, "Text Size", "Large");
  await selected(page, "Spacing", "Compact");
  await page
    .getByRole("switch", { name: "Reduce Motion", exact: false })
    .check();
  await expect
    .poll(async () => (await read(context, "/preferences")).appearance)
    .toEqual({ textSize: "large", density: "compact", reducedMotion: true });
  await page.reload();
  await expect(page.locator(".alloy-layout")).toHaveAttribute(
    "data-font-scale",
    "large",
  );
  await expect(
    page
      .getByRole("group", { name: "Spacing", exact: true })
      .getByRole("button", { name: "Compact", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await selected(page, "Text Size", "Standard");
  await selected(page, "Spacing", "Comfortable");
  await page
    .getByRole("switch", { name: "Reduce Motion", exact: false })
    .uncheck();
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await noOverflow(page);
    await expect(page.getByRole("group", { name: "Text Size" })).toBeVisible();
  }
});

test("22 Notifications retains switches, Hub modes, shared preferences and failed-save recovery", async ({
  page,
  context,
}) => {
  await fixture(context);
  await login(context);
  await preferences(context, {
    notifications: { messages: true, mentions: true },
  });
  await page.goto("/alloy/settings/notifications");
  await expect(
    page.getByRole("heading", { name: "Notifications", exact: true }),
  ).toBeVisible();
  await capture(page, "22-Notification-Settings.png");
  const mention = page.getByRole("switch", { name: "Mentions", exact: true });
  await mention.uncheck();
  await expect
    .poll(
      async () => (await read(context, "/preferences")).notifications.mentions,
    )
    .toBe(false);
  await page.reload();
  await expect(mention).not.toBeChecked();
  await page.route("**/api/alloy/preferences", async (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "Isolated preference failure",
            code: "UNAVAILABLE",
          }),
        })
      : route.continue(),
  );
  await mention.check();
  await expect(page.getByRole("alert")).toContainText(
    "The request outcome could not be confirmed.",
  );
  await expect(mention).not.toBeChecked();
  expect(
    await page.locator(".alloy-settings-status").textContent(),
  ).not.toContain("saved");
  await page.unroute("**/api/alloy/preferences");
  await mention.check();
  await expect
    .poll(
      async () => (await read(context, "/preferences")).notifications.mentions,
    )
    .toBe(true);
  await expect(
    page.getByRole("link", { name: "Manage Shared Preferences", exact: false }),
  ).toHaveAttribute("href", "/workspace/notifications/preferences");
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await expect(mention).toBeVisible();
});

test("23 Communication and 24 Account preserve shared identity, verification and form focus", async ({
  page,
  context,
}) => {
  const data = await fixture(context);
  await login(context);
  const blocked = data.users.find(
    (user: { handle: string }) => user.handle === "alex_alloy",
  );
  await post(context, `/people/${blocked.id}/block`, { blocked: true });
  await page.goto("/alloy/settings/communication");
  await expect(
    page.getByRole("heading", {
      name: "Communication and Privacy",
      exact: true,
    }),
  ).toBeVisible();
  await capture(page, "23-Communication-and-Privacy.png");
  await page.getByRole("button", { name: "Unblock", exact: true }).click();
  await expect(
    page.getByText("You haven’t blocked anyone.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Review Message Requests" }),
  ).toHaveAttribute("href", "/alloy/messages?tab=requests");
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Upload Profile Photo", exact: true })
    .click();
  const uploads = page.getByRole("dialog", {
    name: "Upload File(s)",
    exact: true,
  });
  await uploads
    .locator('input[type="file"]')
    .setInputFiles(resolve("public/media/morgan.webp"));
  await expect(
    uploads
      .locator(".upload-queue-row")
      .filter({ hasText: "morgan.webp" })
      .getByText("Uploaded", { exact: true }),
  ).toBeVisible();
  await uploads
    .getByRole("button", { name: "Close Dialog", exact: true })
    .click();
  await expect(
    page.locator(".alloy-account-form .profile-photo-field > img"),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator(".alloy-account-form .profile-photo-field > img")
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await capture(page, "24-Account-Settings.png");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(
    page.locator(".alloy-account-form .profile-photo-field > img"),
  ).toHaveCount(0);
  const name = page.getByLabel("Name", { exact: true });
  await name.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(name).toBeFocused();
  const outline = await name.evaluate((node) => ({
    style: getComputedStyle(node).outlineStyle,
    width: getComputedStyle(node).outlineWidth,
  }));
  expect(outline.style).not.toBe("none");
  expect(parseFloat(outline.width)).toBeGreaterThan(0);
  const email = page.getByLabel("Email", { exact: true }),
    original = await email.inputValue();
  await email.fill("changed-address@alloy.test");
  await expect(
    page.getByText("Your email changes only after verification.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(email).toHaveValue(original);
  await expect(
    page.getByRole("link", { name: "Foundry Account Security", exact: false }),
  ).toHaveAttribute("href", "/workspace/security");
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await noOverflow(page);
    await expect(name).toBeVisible();
  }
});

test("33 Flux billing shows Full Access only for its real fixture entitlement and preserves paid offers", async ({
  page,
  context,
}) => {
  await login(context);
  const changed = await context.request.post(`${control}/qa-flux-access`, {
    data: { fullAccess: true },
  });
  expect(changed.ok()).toBe(true);
  await page.goto("/alloy/flux");
  await expect(
    page.getByRole("heading", { name: "Full Access", exact: true }),
  ).toBeVisible();
  await capture(page, "33-Flux-Access-and-Billing.png");
  await page.getByText("Billing Details", { exact: true }).click();
  await expect(
    page.getByText("Pack credits do not expire.", { exact: false }),
  ).toBeVisible();
  const before = await read(context, "/navigation?scope=direct");
  await page
    .getByRole("button", { name: "Open Flux Chat", exact: true })
    .click();
  await expect(page).toHaveURL(/\/alloy\/messages\//);
  const id = page.url().split("/").at(-1)!;
  await page.goto("/alloy/flux");
  await page
    .getByRole("button", { name: "Back to Flux Chat", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/alloy/messages/${id}$`));
  const after = await read(context, "/navigation?scope=direct");
  expect(
    after.conversations.filter(
      (conversation: { service?: string }) => conversation.service === "flux",
    ),
  ).toHaveLength(
    Math.max(
      1,
      before.conversations.filter(
        (conversation: { service?: string }) => conversation.service === "flux",
      ).length,
    ),
  );
  const reset = await context.request.post(`${control}/qa-flux-access`, {
    data: { fullAccess: false },
  });
  expect(reset.ok()).toBe(true);
  await page.goto("/alloy/flux");
  await expect(
    page.getByRole("heading", { name: "Your Flux Wallet", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Full Access", exact: true }),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await context.request.post(`${control}/qa-flux-access`, {
    data: { fullAccess: true },
  });
});
