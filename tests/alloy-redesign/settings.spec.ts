import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { api, capture, control, fixture, headers, login, post, read } from "./helpers";

async function preferences(context: BrowserContext, patch: object) {
  const session = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  const response = await context.request.patch(`${api}/alloy/preferences`, {
    headers: { ...headers, "X-CSRF-Token": session.csrfToken },
    data: patch
  });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
/** Appearance choices save as they change, without a status line: wait for the saved write. */
async function selected(page: Page, label: string, value: string) {
  const saved = page.waitForResponse(
    response =>
      response.url().includes("/alloy/preferences") &&
      response.request().method() === "PATCH" &&
      response.ok()
  );
  const button = page
    .getByRole("group", { name: label, exact: true })
    .getByRole("button", { name: value, exact: true });
  await button.click();
  await saved;
  await expect(button).toHaveAttribute("aria-pressed", "true");
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width
  );
}

test("19 Files uses contextual details, real operations and bounded preview recovery", async ({
  page,
  context
}) => {
  const data = await fixture(context);
  await login(context);
  const session = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  const write = async (path: string, body: object) => {
    const response = await context.request.post(`${api}/files${path}`, {
      headers: { ...headers, "X-CSRF-Token": session.csrfToken },
      data: body
    });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const files = async (folder?: string) => {
    const response = await context.request.get(
      `${api}/files?view=files${folder ? `&folder=${folder}` : ""}`,
      { headers }
    );
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  let root = await files();
  const folder =
    root.items.find(
      (row: { kind: string; name: string }) =>
        row.kind === "folder" && row.name === "Moss & Mechanics"
    ) || (await write("/folders", { name: "Moss & Mechanics", parentId: null }));
  let content = await files(folder.id);
  for (const name of ["Reference Images", "Test Fixtures"])
    if (!content.items.some((row: { name: string }) => row.name === name))
      await write("/folders", { name, parentId: folder.id });
  const moving = root.items.filter((row: { id: string }) =>
    [data.image, data.textMedia].includes(row.id)
  );
  if (moving.length)
    await write("/actions", {
      action: "move",
      items: moving.map(
        ({ source, id, revision }: { source: string; id: string; revision: number }) => ({
          source,
          id,
          revision
        })
      ),
      target: folder.id
    });
  content = await files(folder.id);
  let image = content.items.find((row: { id: string }) => row.id === data.image);
  if (image.starred) {
    await write("/actions", {
      action: "star",
      items: [{ source: image.source, id: image.id, revision: image.revision }],
      starred: false
    });
    content = await files(folder.id);
    image = content.items.find((row: { id: string }) => row.id === data.image);
  }
  if (image.name !== "working-reference.webp")
    await write("/actions", {
      action: "rename",
      items: [{ source: image.source, id: image.id, revision: image.revision }],
      name: "working-reference.webp"
    });
  await page.goto(`/alloy/files?folder=${folder.id}`);
  await expect(page.getByRole("heading", { name: "My Files", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "working-reference.webp", exact: true }).click();
  const pane = page.locator(".my-files-details");
  await expect(pane).toBeVisible();
  await expect(pane.locator("img")).toBeVisible();
  await expect
    .poll(() => pane.locator("img").evaluate(image => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await capture(page, "19-My-Files.png");
  const download = await pane
    .getByRole("link", { name: "Download", exact: true })
    .getAttribute("href");
  const delivered = await context.request.get(download!);
  expect(delivered.ok(), await delivered.text()).toBe(true);
  expect((await delivered.body()).length).toBeGreaterThan(0);
  // Starring became Keep: a kept file is retained first if storage goes over the allowance.
  const keep = pane.getByRole("button", { name: "Keep working-reference.webp", exact: true });
  await keep.click();
  await expect(keep).toHaveAttribute("aria-pressed", "true");
  await pane.getByRole("button", { name: "Rename", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rename", exact: true });
  await dialog.getByLabel("Name", { exact: true }).fill("working-reference-renamed.webp");
  await dialog.getByRole("button", { name: "Save Name", exact: true }).click();
  await expect(
    pane.getByRole("heading", {
      name: "working-reference-renamed.webp",
      exact: true
    })
  ).toBeVisible();
  await pane.getByRole("button", { name: "Rename", exact: true }).click();
  await dialog.getByLabel("Name", { exact: true }).fill("working-reference.webp");
  await dialog.getByRole("button", { name: "Save Name", exact: true }).click();
  await page.getByRole("button", { name: "Close File Details", exact: true }).click();
  await expect(pane).toHaveCount(0);
  await page.route(`**/api/files/media/${data.image}/content*`, route => route.abort("failed"));
  await page.getByRole("button", { name: "working-reference.webp", exact: true }).click();
  await expect(pane.getByText("This preview could not load.", { exact: false })).toBeVisible();
  for (let attempt = 0; attempt < 2; attempt++) {
    await pane.getByRole("button", { name: "Retry Preview", exact: true }).click();
    await expect(pane.getByText("This preview could not load.", { exact: false })).toBeVisible();
  }
  await expect(pane.getByRole("button", { name: "Retry Preview", exact: true })).toBeDisabled();
  await expect(pane.getByRole("link", { name: "Download", exact: true })).toBeVisible();
  await page.unroute(`**/api/files/media/${data.image}/content*`);
  await page.getByRole("button", { name: "Close File Details", exact: true }).click();
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await noOverflow(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "working-reference.webp", exact: false }).first().click();
  await expect(page.getByRole("dialog", { name: "File details", exact: true })).toBeVisible();
  await noOverflow(page);
  await page.keyboard.press("Escape");
  await expect(pane).toHaveCount(0);
  await page.setViewportSize({ width: 1586, height: 992 });
  await page.getByRole("button", { name: "save-compatibility.md", exact: true }).click();
  await pane.locator("summary").click();
  await pane.getByRole("button", { name: "Move to Bin", exact: true }).click();
  const bin = page.getByRole("dialog", { name: "Move to Bin?", exact: true });
  await bin.getByRole("button", { name: "Move to Bin", exact: true }).click();
  await expect(bin).toHaveCount(0);
  await page.locator(".my-files-views").getByRole("button", { name: "Bin", exact: true }).click();
  await page.getByRole("button", { name: "save-compatibility.md", exact: true }).click();
  await pane.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(pane).toHaveCount(0);
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "save-compatibility.md", exact: true })
  ).toBeVisible();
  console.log(`Reference19 isolated folder: ${folder.id}`);
});

test("21 Appearance matches the shared settings composition and persists real immediate preferences", async ({
  page,
  context
}) => {
  await login(context);
  await preferences(context, {
    appearance: {
      textSize: "standard",
      density: "comfortable"
    }
  });
  await page.goto("/alloy/settings");
  await expect(page.getByRole("heading", { name: "Appearance", exact: true })).toBeAttached();
  await expect(page.locator('.alloy-settings-nav a[aria-current="page"]')).toHaveText("Appearance");
  await capture(page, "21-Appearance-Settings.png");
  // Text size and layout density are Alloy's appearance settings (there is no motion switch).
  await selected(page, "Text Size", "Large");
  await selected(page, "Layout Density", "Compact");
  await expect
    .poll(async () => (await read(context, "/preferences")).appearance)
    .toEqual({ textSize: "large", density: "compact" });
  await page.reload();
  await expect(page.locator(".alloy-layout")).toHaveAttribute("data-font-scale", "large");
  await expect(
    page
      .getByRole("group", { name: "Layout Density", exact: true })
      .getByRole("button", { name: "Compact", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await selected(page, "Text Size", "Standard");
  await selected(page, "Layout Density", "Comfortable");
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await noOverflow(page);
    await expect(page.getByRole("group", { name: "Text Size" })).toBeVisible();
  }
});

test("22 Notifications retains switches, Hub modes, shared preferences and failed-save recovery", async ({
  page,
  context
}) => {
  await fixture(context);
  await login(context);
  await preferences(context, {
    notifications: { messages: true, mentions: true }
  });
  await page.goto("/alloy/settings/notifications");
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await capture(page, "22-Notification-Settings.png");
  const mention = page.getByRole("switch", { name: "Mentions", exact: true });
  await mention.uncheck();
  await expect
    .poll(async () => (await read(context, "/preferences")).notifications.mentions)
    .toBe(false);
  await page.reload();
  await expect(mention).not.toBeChecked();
  await page.route("**/api/alloy/preferences", async route =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "Isolated preference failure",
            code: "UNAVAILABLE"
          })
        })
      : route.continue()
  );
  await mention.check();
  // An unconfirmed write (a 503 without a message) says so (src/services/api.ts request).
  await expect(page.getByRole("alert")).toContainText(
    "We couldn't confirm whether this went through."
  );
  await expect(mention).not.toBeChecked();
  expect(await page.locator(".alloy-settings-status").textContent()).not.toContain("saved");
  await page.unroute("**/api/alloy/preferences");
  await mention.check();
  await expect
    .poll(async () => (await read(context, "/preferences")).notifications.mentions)
    .toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await expect(mention).toBeVisible();
});

// Alloy's settings keep Communication and Profile (name and photo). Email, handle, sign-in and
// privacy are managed in Foundry, which the Profile section links to.
test("23 Communication and 24 Profile preserve shared identity and form focus", async ({
  page,
  context
}) => {
  const data = await fixture(context);
  await login(context);
  const blocked = data.users.find((user: { handle: string }) => user.handle === "alex_alloy");
  await post(context, `/people/${blocked.id}/block`, { blocked: true });
  await page.goto("/alloy/settings/communication");
  await expect(
    page.getByRole("heading", {
      name: "Communication",
      exact: true
    })
  ).toBeAttached();
  await capture(page, "23-Communication-and-Privacy.png");
  await page.getByRole("button", { name: "Unblock", exact: true }).click();
  await expect(page.getByText("You haven’t blocked anyone.", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Settings Sections", exact: true })
    .getByRole("link", { name: "Profile", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Change Photo", exact: true })).toBeVisible();
  await capture(page, "24-Account-Settings.png");
  const name = page.getByLabel("Display Name", { exact: true });
  await name.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(name).toBeFocused();
  const outline = await name.evaluate(node => ({
    style: getComputedStyle(node).outlineStyle,
    width: getComputedStyle(node).outlineWidth
  }));
  expect(outline.style).not.toBe("none");
  expect(parseFloat(outline.width)).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: "Account & Sign-In" })).toHaveAttribute(
    "href",
    "/workspace/account"
  );
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await noOverflow(page);
    await expect(name).toBeVisible();
  }
});

test("33 Amity shows Full Access only for its real fixture entitlement", async ({
  page,
  context
}) => {
  await login(context);
  const changed = await context.request.post(`${control}/qa-amity-access`, {
    data: { fullAccess: true }
  });
  expect(changed.ok()).toBe(true);
  // The allowance shows on Amity AI's Usage page; the Amity AI page opens the one conversation.
  await page.goto("/alloy/amity/usage");
  await expect(page.getByRole("heading", { name: "Full Access", exact: true })).toBeVisible();
  await capture(page, "33-Amity-Access.png");
  const before = await read(context, "/navigation?scope=direct");
  await page.goto("/alloy/amity");
  await page.getByRole("button", { name: "Open Amity AI", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy\/messages\//);
  const id = page.url().split("/").at(-1)!;
  await page.goto("/alloy/amity");
  await page.getByRole("button", { name: "Open Amity AI", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/alloy/messages/${id}$`));
  const after = await read(context, "/navigation?scope=direct");
  expect(
    after.conversations.filter(
      (conversation: { service?: string }) => conversation.service === "amity"
    )
  ).toHaveLength(
    Math.max(
      1,
      before.conversations.filter(
        (conversation: { service?: string }) => conversation.service === "amity"
      ).length
    )
  );
  const reset = await context.request.post(`${control}/qa-amity-access`, {
    data: { fullAccess: false }
  });
  expect(reset.ok()).toBe(true);
  await page.goto("/alloy/amity/usage");
  await expect(page.getByRole("heading", { name: "Available Credits", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Full Access", exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await context.request.post(`${control}/qa-amity-access`, {
    data: { fullAccess: true }
  });
});
