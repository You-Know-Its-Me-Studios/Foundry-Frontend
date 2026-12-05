import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { outputDirectory as out } from "./output";
const require = createRequire(import.meta.url);
const api = "http://localhost:4319/api",
  password = "Alloy browser test password 2026!";
async function auth(context: BrowserContext, who = "alice") {
  const fixture = await (await context.request.get("http://localhost:4320/fixture")).json();
  expect(fixture.isolated).toBe(true);
  expect(fixture.api).toBe(api);
  const csrf = (await (await context.request.get(`${api}/auth/session`)).json()).csrfToken;
  const login = await context.request.post(`${api}/auth/login`, {
    headers: { "X-CSRF-Token": csrf },
    data: { email: `${who}@alloy.test`, password }
  });
  expect(login.status(), await login.text()).toBe(200);
  return fixture;
}
async function post(context: BrowserContext, path: string, data: object) {
  const csrf = (await (await context.request.get(`${api}/auth/session`)).json()).csrfToken;
  const response = await context.request.post(`${api}/alloy${path}`, {
    headers: { "X-CSRF-Token": csrf },
    data
  });
  expect(response.ok(), `${path}: ${response.status()} ${await response.text()}`).toBe(true);
  return response.json();
}
async function hub(context: BrowserContext, name = `QA Hub ${Date.now()}`) {
  const created = await post(context, "/communities", {
    clientId: crypto.randomUUID(),
    name,
    template: "community",
    purpose: "discussion",
    joiningPolicy: "open",
    listingVisibility: "listed"
  });
  return (await context.request.get(`${api}/alloy/communities/${created.id}`)).json();
}
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `${out}/screenshots/${test.info().project.name}-${name}.png`,
    fullPage: true
  });
}
async function select(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
/** Appearance choices are pressed buttons that save to the account as they change. */
async function choose(page: Page, group: string, option: string) {
  const saved = page.waitForResponse(
    response =>
      response.url().includes("/api/alloy/preferences") &&
      response.request().method() === "PATCH" &&
      response.ok()
  );
  const button = page
    .getByRole("group", { name: group, exact: true })
    .getByRole("button", { name: option, exact: true });
  await button.click();
  await saved;
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

test("repair: rail label semantics, contrast geometry and message accessibility", async ({
  page,
  context,
  browser
}) => {
  const h = await hub(context, "QA Hub 日本語"),
    room = h.rooms[0];
  const m = await post(context, `/conversations/${room.id}/messages`, {
    clientId: crypto.randomUUID(),
    body: "Accessible source 🌿",
    mediaIds: []
  });
  await page.goto(`/alloy/messages/${room.id}`);
  const rail = page.locator(`.alloy-rail a[href="/alloy/communities/${h.community.id}"]`);
  // The monogram is decorative; the rail link is named by the Hub.
  await expect(rail).toHaveAccessibleName("QA Hub 日本語");
  await rail.focus();
  await expect(rail).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/alloy/communities/${h.community.id}`);
  await page.goto(`/alloy/messages/${room.id}`);
  await expect(page.getByRole("log", { name: "Message History" })).toBeVisible();
  const time = page.locator(`#alloy-message-${m.id} time`),
    full = await time.getAttribute("data-tooltip");
  await expect(time).toHaveAccessibleDescription(full!);
  await time.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("tooltip")).toHaveText(full!);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add Files and Tools", exact: true })).toHaveCount(1);
  const measurements = await page
    .locator(".alloy-rail .app-rail-monogram")
    .evaluateAll(nodes =>
      nodes.map(node => {
        const e = node as HTMLElement,
          css = getComputedStyle(e),
          range = document.createRange();
        range.selectNodeContents(e);
        const rect = e.getBoundingClientRect(),
          text = range.getBoundingClientRect();
        const rgb = (s: string) =>
          s
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map(Number);
        const luminance = (s: string) =>
          rgb(s)
            .map(c => {
              const v = c / 255;
              return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            })
            .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
        const a = luminance(css.color),
          b = luminance(css.backgroundColor);
        return {
          text: e.textContent,
          color: css.color,
          background: css.backgroundColor,
          contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
          fontSize: css.fontSize,
          fontWeight: css.fontWeight,
          lineHeight: css.lineHeight,
          rect: rect.toJSON(),
          textRect: text.toJSON(),
          hitAtTextCenter: document.elementFromPoint(
            text.x + text.width / 2,
            text.y + text.height / 2
          )?.className
        };
      })
    );
  expect(measurements.length).toBeGreaterThan(0);
  expect(measurements.every(v => v.contrast >= 4.5)).toBe(true);
  writeFileSync(
    `${out}/data/repair-accessibility-geometry.json`,
    JSON.stringify(
      { browser: browser.version(), viewport: page.viewportSize(), measurements },
      null,
      2
    )
  );
  await capture(page, "repair-rail-and-message-semantics");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await capture(page, "repair-mobile-navigation");
});

test("repair: current Anchor excerpts, bounded layout, navigation and Contribution title case", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0],
    path = `/alloy/messages/${room.id}`;
  const source = await post(context, `/conversations/${room.id}/messages`, {
    clientId: crypto.randomUUID(),
    body: "Original user CASE 🌿\nSecond line",
    mediaIds: []
  });
  await post(context, `/messages/${source.id}/actions`, { action: "pin", pinned: true });
  await page.goto(path);
  await page.getByRole("button", { name: "Anchors", exact: true }).click();
  // The canonical message anchor has an empty stored body; content is resolved on every read.
  await expect(page.locator(".alloy-anchor-row .alloy-anchor-kind")).toHaveText("Anchored Message");
  await expect(page.locator(".alloy-message-anchor-excerpt")).toHaveText(source.body);
  const csrf = (await (await context.request.get(`${api}/auth/session`)).json()).csrfToken;
  const body = "Edited user CASE 🌿\n" + "Long excerpt preserves text. ".repeat(60);
  const edited = await context.request.patch(`${api}/alloy/messages/${source.id}`, {
    headers: { "X-CSRF-Token": csrf },
    data: { body }
  });
  expect(edited.ok()).toBe(true);
  await page.reload();
  const excerpt = page.locator(".alloy-message-anchor-excerpt");
  await expect(excerpt).toContainText("Edited user CASE 🌿");
  expect(Array.from((await excerpt.textContent())!).length).toBeLessThanOrEqual(601);
  const sizing = await excerpt.evaluate(e => ({
    height: e.getBoundingClientRect().height,
    lineHeight: parseFloat(getComputedStyle(e).lineHeight),
    clamp: getComputedStyle(e).webkitLineClamp
  }));
  expect(sizing.clamp).toBe("6");
  expect(sizing.height).toBeLessThanOrEqual(sizing.lineHeight * 6 + 1);
  await capture(page, "repair-anchor-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "repair-anchor-mobile");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "Go to Message", exact: true }).click();
  await expect(page.locator(`#alloy-message-${source.id}`)).toBeVisible();
  // Go to Message keeps the room's Anchors panel open; Unanchor is in each Anchor's actions menu.
  await expect(page.getByRole("tab", { name: "Anchors", exact: true })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await page
    .locator(".alloy-anchor-row")
    .getByRole("button", { name: /^Actions for / })
    .click();
  await page.getByRole("menuitem", { name: "Unanchor", exact: true }).click();
  await expect(page.locator(".alloy-message-anchor-excerpt")).toHaveCount(0);
  await page.getByRole("button", { name: "Close Anchors", exact: true }).click();
  // Message attachments are uploaded from the composer's Add Files and Tools menu.
  await page.getByRole("button", { name: "Add Files and Tools", exact: true }).click();
  await page.getByRole("menuitem", { name: "Upload File(s)", exact: true }).click();
  const uploads = page.getByRole("dialog", { name: "Upload File(s)", exact: true });
  await uploads
    .locator('input[type="file"]')
    .setInputFiles(resolve("public/media/products/patchwork-component-inspector.webp"));
  await expect(
    uploads
      .locator(".upload-queue-row.upload-uploaded")
      .filter({ hasText: "patchwork-component-inspector.webp" })
  ).toBeVisible();
  await uploads.getByRole("button", { name: "Close Dialog", exact: true }).click();
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect
    .poll(async () => {
      const d = await (await context.request.get(`${api}/alloy/conversations/${room.id}`)).json();
      return d.messages.some((m: any) => m.mediaIds.length > 0);
    })
    .toBe(true);
  const detail = await (await context.request.get(`${api}/alloy/conversations/${room.id}`)).json(),
    attachment = detail.messages.find((m: any) => m.mediaIds.length > 0);
  await post(context, `/messages/${attachment.id}/actions`, { action: "pin", pinned: true });
  await page.reload();
  await page.getByRole("button", { name: "Anchors", exact: true }).click();
  await expect(page.locator(".alloy-message-anchor-excerpt")).toHaveText(
    "Attachment: patchwork-component-inspector.webp"
  );
  await capture(page, "repair-attachment-anchor");
  const deleted = await context.request.delete(`${api}/alloy/messages/${attachment.id}`, {
    headers: { "X-CSRF-Token": csrf }
  });
  expect(deleted.ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".alloy-message-anchor-excerpt")).toHaveCount(0);
  const artifact = await post(context, `/conversations/${room.id}/artifacts`, {
    title: "my mixed CASE 日本語",
    kind: "text",
    text: "User authored text",
    intent: "just-sharing"
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${path}?artifact=${artifact.id}&version=new`);
  await expect(
    page.getByRole("heading", { name: "New Iteration of my mixed CASE 日本語", exact: true })
  ).toBeVisible();
  await capture(page, "repair-iteration-title");
});
test.beforeEach(async ({ context }) => {
  // Each journey gets a fresh authentication/rate-limit baseline in the
  // loopback-only fixture. Limits still apply within the journey itself.
  const reset = await context.request.post("http://localhost:4320/reset-auth", {
    data: { handle: "alice_alloy" }
  });
  expect(reset.status()).toBe(200);
  await auth(context);
});

for (const width of [320, 390, 767, 768, 899, 900, 1199, 1200, 1440]) {
  test(`follow-up: Hub header bounds and navigation at ${width}px`, async ({
    page,
    context,
    browser
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const h = await hub(context, "QA Hub Mobile Header"),
      room = h.rooms[0];
    const source = await post(context, `/conversations/${room.id}/messages`, {
      clientId: crypto.randomUUID(),
      body: "Header regression Anchor source",
      mediaIds: []
    });
    await post(context, `/messages/${source.id}/actions`, { action: "pin", pinned: true });
    const results: unknown[] = [];
    // A Hub's pages share Alloy's context toolbar: the navigation toggle and the location path,
    // which names the Hub. (The separate Hub banner header was removed.)
    const inspect = async (label: string, name: string) => {
      const header = page.locator(".alloy-context-toolbar");
      await expect(
        header
          .getByRole("navigation", { name: "Current Location", exact: true })
          .getByTitle(name, { exact: true })
          .first()
      ).toBeAttached();
      await page.evaluate(() => document.fonts.ready);
      const geometry = await header.evaluate(root => {
        const selectors = [".alloy-sidebar-collapse", ".alloy-context-path"];
        const elements = selectors
          .flatMap(selector => Array.from(root.querySelectorAll<HTMLElement>(selector)))
          .filter(el => getComputedStyle(el).display !== "none");
        const bounds = elements.map(el => ({
          label: el.getAttribute("aria-label") || el.textContent?.trim(),
          // The location path scrolls to reveal the current place, so only the others must fit.
          scrolls: el.classList.contains("alloy-context-path"),
          rect: el.getBoundingClientRect().toJSON(),
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth
        }));
        const overlaps = [];
        for (let i = 0; i < bounds.length; i++)
          for (let j = i + 1; j < bounds.length; j++) {
            const a = bounds[i],
              b = bounds[j],
              w = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left),
              h = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
            if (w > 0.5 && h > 0.5) overlaps.push({ a: a.label, b: b.label, width: w, height: h });
          }
        return {
          header: root.getBoundingClientRect().toJSON(),
          bounds,
          overlaps,
          viewport: innerWidth,
          documentWidth: document.documentElement.scrollWidth
        };
      });
      results.push({ label, name, geometry });
      writeFileSync(
        `${out}/data/header-${width}.json`,
        JSON.stringify(
          { browser: browser.version(), viewport: page.viewportSize(), results },
          null,
          2
        )
      );
      await capture(page, `header-${width}-${label}`);
      expect(geometry.overlaps, `${label}: header elements overlap`).toEqual([]);
      expect(geometry.documentWidth).toBeLessThanOrEqual(width);
      for (const item of geometry.bounds) {
        expect(item.rect.width, `${item.label}: visible width`).toBeGreaterThan(0);
        expect(item.rect.height, `${item.label}: visible height`).toBeGreaterThan(0);
        expect(item.rect.left, `${item.label}: left edge`).toBeGreaterThanOrEqual(
          geometry.header.left - 0.5
        );
        expect(item.rect.right, `${item.label}: right edge`).toBeLessThanOrEqual(
          geometry.header.right + 0.5
        );
        expect(item.rect.top, `${item.label}: top edge`).toBeGreaterThanOrEqual(
          geometry.header.top - 0.5
        );
        expect(item.rect.bottom, `${item.label}: bottom edge`).toBeLessThanOrEqual(
          geometry.header.bottom + 0.5
        );
        if (!item.scrolls)
          expect(item.scrollWidth, `${item.label}: unclipped text`).toBeLessThanOrEqual(
            item.clientWidth + 1
          );
      }
      // Phones open the tree as a page ("Show Navigation"); from 768px the same button collapses
      // the tree column beside the rail.
      const toggle = header.locator(".alloy-sidebar-collapse");
      await expect(toggle).toBeVisible();
      if (width < 768) {
        await expect(toggle).toHaveAccessibleName("Show Navigation");
        const rect = await toggle.boundingBox();
        expect(rect!.height).toBeGreaterThanOrEqual(44);
      }
    };
    await page.goto(`/alloy/messages/${room.id}?panel=pins`);
    await expect(page.getByRole("heading", { name: "Anchors", exact: true })).toBeVisible();
    await inspect("anchors-short", h.community.name);
    const name = ("QA Collaboration Hub 日本語 " + "LongUnbrokenHubName".repeat(5)).slice(0, 100);
    expect(name).toHaveLength(100);
    await post(context, `/communities/${h.community.id}/actions`, { action: "update", name });
    for (const [label, path] of [
      ["anchors-long", `/alloy/messages/${room.id}?panel=pins`],
      ["room-long", `/alloy/messages/${room.id}`],
      ["briefing-long", `/alloy/communities/${h.community.id}`],
      ["workbench-long", `/alloy/communities/${h.community.id}?view=work`],
      ["settings-long", `/alloy/communities/${h.community.id}/settings`]
    ]) {
      await page.goto(path);
      await inspect(label, name);
    }
    if (width < 768) {
      // The toggle's name follows the state (Show or Hide Navigation); the tree's own back button
      // is named for the page it returns to.
      const nav = page.locator(".alloy-context-toolbar .alloy-sidebar-collapse"),
        back = page.locator(".alloy-navigation-back");
      await nav.focus();
      await page.keyboard.press("Enter");
      await expect(back).toBeFocused();
      await expect(page.locator(".alloy-sidebar")).toBeVisible();
      await back.press("Enter");
      await expect(nav).toBeFocused();
      await nav.click();
      await expect(back).toBeVisible();
      await back.click();
      await expect(nav).toBeFocused();
      await nav.press("Enter");
      await expect(back).toBeFocused();
      const destination = page
        .locator(`.alloy-sidebar a[href="/alloy/messages/${room.id}"]`)
        .first();
      await back.press("Tab");
      await expect(page.locator(":focus")).toBeVisible();
      await destination.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(`/alloy/messages/${room.id}`);
      await expect(page.locator("#alloy-main")).toBeFocused();
      await expect(page.locator(".alloy-sidebar")).toBeHidden();
    }
    // Non-Hub views keep the same toolbar and their own page title.
    await page.goto("/alloy/messages");
    await expect(page.getByRole("heading", { name: "Direct Messages", level: 1, exact: true })).toBeVisible();
  });
}

test("@compat isolated startup, deep links, exact branding, responsive layouts and settings", async ({
  page,
  browser
}) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  const version = browser.version();
  const metrics: unknown[] = [];
  for (const route of [
    "/alloy",
    "/alloy/messages",
    "/alloy/settings",
    "/alloy/settings/notifications",
    "/alloy/settings/communication",
    "/alloy/settings/profile",
    "/alloy/amity"
  ]) {
    await page.goto(route);
    await expect(page.locator("#alloy-main")).toBeVisible();
    await expect(page).toHaveTitle("Alloy");
    expect(await page.locator('link[rel="icon"]').first().getAttribute("href")).toMatch(/alloy/i);
    await expect(
      page.getByRole("button", { name: "Open Private Conversation", exact: true })
    ).toHaveCount(0);
  }
  await page.goto("/alloy/messages");
  await page.reload();
  await expect(page.locator(".alloy-app")).toBeVisible();
  for (const [width, height] of [
    [1440, 1000],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 640],
    [720, 500]
  ]) {
    await page.setViewportSize({ width, height });
    const metric = await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      background: getComputedStyle(document.querySelector(".alloy-app")!).backgroundColor
    }));
    metrics.push(metric);
    expect.soft(metric.scrollWidth).toBeLessThanOrEqual(width);
    await capture(page, `messages-${width}`);
  }
  writeFileSync(
    `${out}/data/browser-${test.info().project.name}.json`,
    JSON.stringify(
      { version, metrics, errors, emulation: "viewport resizing; no physical mobile device" },
      null,
      2
    )
  );
  expect(errors).toEqual([]);
});

test("Hub walkthrough preserves answers, requires purpose and explicit visibility, and creates protected Owner", async ({
  page,
  context
}) => {
  await page.goto("/alloy/communities/new");
  await expect(page.getByRole("heading", { name: "Create a Hub", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveCount(0);
  // Choosing the Hub type opens one details step: name, purpose, joining and visibility.
  const projectHub = page.getByRole("button", { name: /^Project Hub / });
  await projectHub.click();
  await page.getByRole("textbox", { name: /^Name/ }).fill("QA Team Unicode 日本語 🌿");
  const createHub = page.getByRole("button", { name: "Create Hub", exact: true });
  await createHub.click();
  await expect(page.getByText("Select a purpose.", { exact: true })).toBeVisible();
  await select(page, "Purpose", "Ongoing Work across Multiple Projects");
  await expect(page.getByRole("radio", { name: /Invite Only/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Open Joining/ })).toHaveCount(0);
  // Going back to the Hub type and returning keeps every answer.
  await page.goBack();
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveCount(0);
  await expect(projectHub).toHaveAttribute("aria-pressed", "true");
  await projectHub.click();
  await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue(
    "QA Team Unicode 日本語 🌿"
  );
  await expect(page.getByRole("combobox", { name: "Purpose", exact: true })).toHaveText(
    "Ongoing Work across Multiple Projects"
  );
  // Invite-only Hubs are always unlisted; any other joining choice needs an explicit visibility.
  await page.getByRole("radio", { name: /^Request to Join/ }).check();
  await createHub.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Choose where people can find this hub." })
  ).toBeVisible();
  await page.getByRole("radio", { name: /^Unlisted/ }).check();
  await expect(page.getByText("decisions-and-direction", { exact: false }).first()).toBeVisible();
  await capture(page, "hub-details");
  await createHub.click();
  await expect(page).toHaveURL(/\/alloy\/messages\/alloy-room-/);
  const roomId = new URL(page.url()).pathname.split("/")[3];
  const id = (await (await context.request.get(`${api}/alloy/conversations/${roomId}`)).json())
    .conversation.communityId;
  const detail = await (await context.request.get(`${api}/alloy/communities/${id}`)).json();
  expect(detail.community.roles[0]).toMatchObject({ id: "owner", name: "Owner", builtin: "owner" });
  expect(detail.members.filter((m: any) => m.roleIds.includes("owner"))).toHaveLength(1);
  expect(detail.rooms.map((r: any) => r.subject)).toEqual([
    "open-floor",
    "worktable",
    "review-room",
    "decisions-and-direction"
  ]);
});

test("Owner name, role creation/edit/cancel and invitation option geometry", async ({
  page,
  context
}) => {
  const h = await hub(context);
  const root = `/alloy/communities/${h.community.id}/settings`;
  await page.goto(`${root}/roles`);
  // The Owner role is listed by name and marked Read-only.
  await expect(
    page.locator(".alloy-hub-role-list").getByRole("button", { name: /^Owner/ })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Hub Roles" }).locator(".alloy-actions").first()
  ).not.toContainText("Built-in");
  await page.getByRole("button", { name: "New Role", exact: true }).click();
  await expect(page.getByLabel("Role Name", { exact: true })).toBeFocused();
  await page.getByLabel("Role Name", { exact: true }).fill("QA Facilitator");
  await page.getByRole("button", { name: "New Role", exact: true }).click();
  await expect(page.getByLabel("Role Name", { exact: true })).toHaveValue("QA Facilitator");
  await page.getByRole("button", { name: "Create Role", exact: true }).click();
  await expect(page.getByRole("button", { name: "QA Facilitator", exact: true })).toBeVisible();
  await page.getByLabel("Role Name", { exact: true }).fill("QA Facilitator Updated");
  await page.getByRole("button", { name: "Save Role", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "QA Facilitator Updated", exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: "New Role", exact: true }).click();
  await page.getByLabel("Role Name", { exact: true }).fill("Never Save");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Never Save", exact: true })).toHaveCount(0);
  // The roles on joining are chosen in the Create Invitation form.
  await page.goto(`${root}/invitations`);
  await page.getByRole("button", { name: "Create Invitation", exact: true }).click();
  await expect(page.locator(".alloy-invitation-role-option").first()).toBeVisible();
  await expect(
    page.locator(".alloy-invitation-role-options").getByRole("checkbox", { name: /^Owner/ })
  ).toHaveCount(0);
  const geometry = await page
    .locator(".alloy-invitation-role-option")
    .first()
    .evaluate(el => {
      const style = getComputedStyle(el),
        texts = el.querySelector("span")!;
      return {
        gap: style.columnGap,
        detailGap: getComputedStyle(texts.querySelector("small")!).marginTop,
        name: el.textContent,
        checkbox: el.querySelector("input")!.getBoundingClientRect().toJSON(),
        text: texts.getBoundingClientRect().toJSON()
      };
    });
  expect(geometry.gap).toBe("12px");
  expect(geometry.detailGap).toBe("4px");
  writeFileSync(`${out}/data/invitation-geometry.json`, JSON.stringify(geometry, null, 2));
  await capture(page, "invitation-roles");
});

test("@compat DM-only inbox rows, avatars, rail placement and actual Room selection", async ({
  page,
  context
}) => {
  const h = await hub(context),
    amity = await post(context, "/amity/conversation", {});
  await page.goto("/alloy/messages");
  await expect(page.getByRole("heading", { name: "Direct Messages", level: 1, exact: true })).toBeVisible();
  await expect(
    page.locator(".alloy-conversation-row").filter({ hasText: "Amity AI" })
  ).toBeVisible();
  await expect(
    page.locator(".alloy-conversation-row").filter({ hasText: "welcome-mat" })
  ).toHaveCount(0);
  await expect(page.locator(".alloy-conversation-row").first()).not.toContainText("participants");
  const dims = await page.locator(".alloy-conversation-row .alloy-avatar").first().boundingBox();
  expect(dims?.width).toBe(40);
  expect(dims?.height).toBe(40);
  const rail = await page.locator(".alloy-rail").boundingBox(),
    button = await page
      .locator(".alloy-rail .app-rail-item")
      .filter({ hasText: "Amity AI" })
      .boundingBox();
  expect(button!.x + button!.width).toBeLessThanOrEqual(rail!.x + rail!.width);
  // A Room marks its Hub on the rail and itself in the Hub's tree.
  await page.goto(`/alloy/messages/${h.rooms[0].id}`);
  await expect(
    page.locator(".alloy-rail").getByRole("link", { name: h.community.name, exact: true })
  ).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".alloy-rail [aria-current]")).toHaveCount(1);
  await expect(
    page.locator(`.alloy-sidebar a[href="/alloy/messages/${h.rooms[0].id}"]`)
  ).toHaveClass(/active/);
  // Amity AI is marked on the rail and in the Home tree beside it.
  await page.goto(`/alloy/messages/${amity.id}`);
  await expect(
    page.locator(".alloy-rail .app-rail-item").filter({ hasText: "Amity AI" })
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page
      .getByRole("navigation", { name: "Home", exact: true })
      .locator(`a[href="/alloy/messages/${amity.id}"]`)
  ).toHaveAttribute("aria-current", "page");
  await capture(page, "amity-private");
});

test("Room toggle, slash picker filtering, Escape/IME and no accidental sends", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0],
    path = `/alloy/messages/${room.id}`;
  await page.goto(path);
  // Room Settings is an item in the room's Conversation Tools menu.
  const roomSettings = async () => {
    await page.getByRole("button", { name: "Conversation Tools", exact: true }).click();
    await page.getByRole("menuitem", { name: "Room Settings", exact: true }).click();
  };
  await roomSettings();
  const toggle = page.getByRole("switch", { name: "Enable Amity AI", exact: true });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
  await page.getByRole("button", { name: "Back to Room", exact: true }).click();
  await expect(
    page.locator(`.alloy-sidebar a[href="${path}"] img[alt="Amity AI Enabled"]`)
  ).toBeVisible();
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  for (const value of ["/", "/a", "/am", "/ami", "/amit", "/amity"]) {
    await input.fill(value);
    await expect(page.getByRole("option", { name: /amity/i })).toBeVisible();
  }
  await input.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await input.press("ArrowRight");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await input.fill("");
  await input.fill("/am existing prompt");
  await input.evaluate((el: HTMLTextAreaElement) => {
    el.setSelectionRange(3, 3);
    el.dispatchEvent(new Event("select", { bubbles: true }));
  });
  await input.press("ArrowLeft");
  await input.press("ArrowRight");
  await expect(page.getByRole("option", { name: /amity/i })).toBeVisible();
  await input.press("Tab");
  await expect(input).toHaveValue("/amity existing prompt");
  await expect(input).toBeFocused();
  const messages = await (
    await context.request.get(`${api}/alloy/conversations/${room.id}/messages`)
  ).json();
  expect(messages.messages).toHaveLength(0);
  await input.fill("");
  await input.fill("/");
  await input.dispatchEvent("compositionstart");
  await input.press("Enter");
  expect(
    (await (await context.request.get(`${api}/alloy/conversations/${room.id}/messages`)).json())
      .messages
  ).toHaveLength(0);
  await input.dispatchEvent("compositionend");
  await input.fill("https://example.test/path");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await input.fill("/");
  await capture(page, "slash-picker");
  await roomSettings();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.getByRole("button", { name: "Back to Room", exact: true }).click();
  await input.fill("");
  await input.fill("/");
  await expect(page.getByRole("option", { name: /amity/i })).toHaveCount(0);
  await expect(page.getByRole("option", { name: /search/i })).toBeVisible();
});

test("Amity message Copy, quoted-prompt suppression, tooltips, icons and Anchors", async ({
  page,
  context,
  browserName
}) => {
  const fixture = await (
    await context.request.post("http://localhost:4320/qa-amity-fixture")
  ).json();
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/alloy/messages/${fixture.conversationId}`);
  const message = page.locator(`#alloy-message-${fixture.answerId}`);
  await expect(message).toBeVisible();
  await expect(message.locator(".alloy-message-quote")).toHaveCount(0);
  const copy = message.locator(".alloy-message-copy");
  const before = await copy.boundingBox();
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(copy.locator("svg")).toBeVisible();
  expect((await copy.boundingBox())?.width).toBe(before?.width);
  await expect(copy).toHaveText("Copy", { timeout: 4000 });
  const reply = message.getByRole("button", { name: "Reply", exact: true });
  await reply.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Reply");
  await page.mouse.move(800, 40);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await message.getByRole("button", { name: "Anchor Message", exact: true }).click();
  await expect(message.getByRole("button", { name: "Unanchor Message", exact: true })).toBeVisible();
  const svg = reply.locator("svg");
  expect(await svg.getAttribute("width")).toBe("20");
  const dims = await svg.boundingBox();
  expect(dims?.width).toBe(20);
  expect(dims?.height).toBe(20);
  await expect(message.getByRole("button", { name: "Report", exact: true })).toBeVisible();
  await expect(message.getByRole("button", { name: "More", exact: true })).toHaveCount(0);
  await message.locator("time").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("tooltip")).toBeVisible();
  await capture(page, "message-actions");
});

test("human DM recipient plus first message, failure draft, reuse and group separation", async ({
  page,
  context,
  browser
}) => {
  const fixture = await (await context.request.get("http://localhost:4320/fixture")).json(),
    bob = fixture.users.find((u: any) => u.email === "bob@alloy.test");
  // New Conversation opens with the linked person chosen; the first message is written in the
  // conversation that Open Conversation opens.
  await page.goto(`/alloy/messages/new?to=${bob.id}`);
  const recipient = page.getByRole("button", { name: "Remove Bob Chen", exact: true }),
    open = page.getByRole("button", { name: "Open Conversation", exact: true }),
    compose = page.getByRole("textbox", { name: "Message", exact: true });
  await expect(recipient).toBeVisible();
  await expect(page.getByLabel(/topic/i)).toHaveCount(0);
  let failed = false;
  await page.route("**/api/alloy/conversations", route => {
    if (failed || route.request().method() !== "POST") return route.continue();
    failed = true;
    return route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: { message: "Controlled temporary failure" } })
    });
  });
  await open.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Controlled temporary failure" })
  ).toBeVisible();
  // The failed attempt keeps the chosen person, so trying again opens the conversation.
  await expect(recipient).toBeVisible();
  await open.click();
  await expect(page).toHaveURL(/\/alloy\/messages\/(?!new)[^/?]+$/);
  const destination = page.url();
  await compose.fill("Unicode 👩🏽‍💻 café 日本語: durable first message");
  const sent = page.waitForResponse(
    response =>
      response.request().method() === "POST" &&
      /\/api\/alloy\/conversations\/[^/]+\/messages$/.test(new URL(response.url()).pathname) &&
      response.ok()
  );
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await sent;
  await page.reload();
  await expect(
    page.getByText("Unicode 👩🏽‍💻 café 日本語: durable first message", { exact: true })
  ).toBeVisible();
  const peerContext = await browser.newContext({ baseURL: "http://localhost:5179" });
  await auth(peerContext, "bob");
  const peer = await peerContext.newPage();
  await peer.goto(destination);
  await peer.getByRole("button", { name: "Accept", exact: true }).click();
  await page.goto(`/alloy/messages/new?to=${bob.id}`);
  await expect(recipient).toBeVisible();
  await open.click();
  await expect(page).toHaveURL(destination);
  await compose.fill("Second message uses existing DM");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    peer.locator(".alloy-message-text").filter({ hasText: "Second message uses existing DM" })
  ).toBeVisible();
  await peerContext.close();
});

test("contextual Workbench and help forms preserve conversation draft and submit in place", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0];
  await page.goto(`/alloy/messages/${room.id}`);
  const draft = page.getByRole("textbox", { name: "Message", exact: true });
  await draft.fill("Underlying unsent draft");
  // Both tools are in the composer's Add Files and Tools menu. Add to Workbench opens its own
  // page in place of the room; Ask for Help opens beside the composer.
  const tool = async (name: string) => {
    await page.getByRole("button", { name: "Add Files and Tools", exact: true }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  };
  const editor = page.locator(".alloy-contribution-editor");
  const write = async () => {
    await editor.getByLabel("Title", { exact: true }).fill("QA Contribution");
    await select(page, "Contribution Type", "Writing");
    await editor.getByLabel("Text", { exact: true }).fill("First iteration with Unicode 🚀");
  };
  await tool("Add to Workbench");
  await expect(editor).toBeVisible();
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  await write();
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(draft).toHaveValue("Underlying unsent draft");
  await tool("Add to Workbench");
  await write();
  await capture(page, "workbench-page");
  await editor.getByRole("button", { name: "Add to Workbench", exact: true }).click();
  await expect(editor).toHaveCount(0);
  // The new contribution opens in place of the room; its back button returns to the room.
  await page
    .locator(".alloy-worktable")
    .getByRole("button", { name: "Back to Room", exact: true })
    .click();
  await expect(draft).toHaveValue("Underlying unsent draft");
  const detail = await (await context.request.get(`${api}/alloy/conversations/${room.id}`)).json();
  expect(JSON.stringify(detail)).toContain("QA Contribution");
  await tool("Ask for Help");
  const help = page.getByRole("dialog", { name: "Ask for Help", exact: true });
  await expect(help).toBeVisible();
  await help.getByLabel("Title", { exact: true }).fill("QA request");
  await help
    .getByLabel("Give People the Context", { exact: true })
    .fill("Please inspect the synthetic contribution.");
  await help.getByRole("button", { name: "Post Request", exact: true }).click();
  await expect(help).toHaveCount(0);
  await expect(draft).toHaveValue("Underlying unsent draft");
});

test("accessibility, report validation, time formatting and source coverage", async ({
  page,
  context,
  browserName
}) => {
  const h = await hub(context),
    room = h.rooms[0];
  const message = await post(context, `/conversations/${room.id}/messages`, {
    clientId: crypto.randomUUID(),
    body: "QA report source 日本語 👩🏽‍💻 <script>alert(1)</script>",
    mediaIds: []
  });
  if (browserName === "chromium") await page.coverage.startJSCoverage({ resetOnNavigation: false });
  const results: any[] = [];
  for (const route of [
    "/alloy/messages",
    "/alloy/settings/profile",
    `/alloy/communities/${h.community.id}/settings/invitations`,
    `/alloy/messages/${room.id}`
  ]) {
    await page.goto(route);
    await expect(page.locator("#alloy-main")).toBeVisible();
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const result = await page.evaluate(
      async () =>
        await (window as any).axe.run(".alloy-app", {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }
        })
    );
    results.push({
      route,
      violations: result.violations,
      incomplete: result.incomplete,
      passes: result.passes.length
    });
    expect
      .soft(
        result.violations.filter((v: any) => ["critical", "serious"].includes(v.impact)),
        `${route} serious/critical accessibility`
      )
      .toEqual([]);
  }
  writeFileSync(`${out}/data/accessibility.json`, JSON.stringify(results, null, 2));
  const article = page.locator(`#alloy-message-${message.id}`);
  await expect(article.locator(".alloy-message-text")).toHaveText(
    "QA report source 日本語 👩🏽‍💻 <script>alert(1)</script>"
  );
  await article.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("menuitem", { name: "Report", exact: true }).click();
  const form = page.locator("#alloy-main");
  await expect(form.getByRole("combobox", { name: "Reason", exact: true })).toHaveText(
    "Select a Reason"
  );
  await select(page, "Reason", "Other");
  await form.getByRole("button", { name: "Submit Report", exact: true }).click();
  // The existing form uses native required-field validation before its submit handler.
  expect(
    await page
      .getByRole("textbox", { name: /^Details/ })
      .evaluate((node: HTMLTextAreaElement) => node.validity.valueMissing)
  ).toBe(true);
  await page.getByRole("textbox", { name: /^Details/ }).fill("QA synthetic reporting details");
  const request = page.waitForRequest(
    r => r.method() === "POST" && r.url().endsWith("/api/alloy/reports")
  );
  await page.getByRole("button", { name: "Submit Report", exact: true }).click();
  const body = (await request).postDataJSON();
  expect(Object.keys(body).sort()).toEqual(
    ["conversationId", "details", "messageId", "reasonCode"].sort()
  );
  expect(body.reasonCode).toBe("other");
  await capture(page, "report-submitted");
  if (browserName === "chromium")
    writeFileSync(
      `${out}/coverage/browser-v8.json`,
      JSON.stringify(await page.coverage.stopJSCoverage())
    );
});

test("message lifecycle, thread, reaction, anchors, edit, deletion and scoped search", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0];
  await page.goto(`/alloy/messages/${room.id}`);
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill("Lifecycle source 🌿");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const source = page
    .locator(".alloy-message[id]")
    .filter({ has: page.locator(".alloy-message-text", { hasText: "Lifecycle source 🌿" }) });
  await expect(source).toBeVisible();
  const sourceId = (await source.getAttribute("id"))!.replace("alloy-message-", "");
  await source.getByRole("button", { name: "Like", exact: true }).click();
  await expect(
    source.locator(".alloy-message-actions").getByRole("button", { name: "Unlike", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await source.getByRole("button", { name: "Reply", exact: true }).click();
  await input.fill("Explicit reply");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    page.locator(".alloy-message-quote").filter({ hasText: "Lifecycle source 🌿" })
  ).toBeVisible();
  // A thread opens in the room's side panel with its own reply box.
  await source.getByRole("button", { name: "Thread", exact: true }).click();
  await page.getByRole("textbox", { name: "Reply in Thread", exact: true }).fill("Thread reply");
  await page.getByRole("button", { name: "Send Reply", exact: true }).click();
  await expect(
    page.locator(".alloy-thread-panel .alloy-message-text").filter({ hasText: "Thread reply" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Close Thread", exact: true }).click();
  await page
    .locator(`#alloy-message-${sourceId}`)
    .getByRole("button", { name: "Anchor Message", exact: true })
    .click();
  await page.getByRole("button", { name: "Anchors", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Anchors", exact: true })).toBeVisible();
  await capture(page, "anchor-content-finding");
  await expect.soft(page.locator("#alloy-main")).toContainText("Lifecycle source 🌿");
  await page.getByRole("button", { name: "Close Anchors", exact: true }).click();
  const article = page.locator(`#alloy-message-${sourceId}`);
  await article.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("menuitem", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: "Edit Message", exact: true }).fill("Lifecycle edited");
  await article.getByRole("button", { name: "Save", exact: true }).click();
  await expect(article.locator(".alloy-message-text")).toHaveText("Lifecycle edited");
  await page.reload();
  await expect(article.locator(".alloy-message-text")).toHaveText("Lifecycle edited");
  await page.getByRole("button", { name: "Search This Conversation", exact: true }).click();
  const search = page.getByPlaceholder("Search this conversation");
  await search.fill("Lifecycle edited");
  await search.press("Enter");
  await expect(article).toBeVisible();
  await article.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete Message", exact: true }).click();
  const detail = await (await context.request.get(`${api}/alloy/conversations/${room.id}`)).json();
  const removed = detail.messages.find((m: any) => m.id === sourceId);
  expect(removed.deletedAt).toBeTruthy();
  expect(removed.body).toBe("");
});

test("Contribution iterations, version-bound observations, comparison and refresh", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0];
  const artifact = await post(context, `/conversations/${room.id}/artifacts`, {
    title: "QA evolving contribution",
    kind: "text",
    intent: "feedback",
    text: "First line\nOriginal second line",
    notes: "Synthetic test document"
  });
  await page.goto(`/alloy/messages/${room.id}?artifact=${artifact.id}`);
  const work = page.getByRole("region", {
    name: "Contribution: QA evolving contribution",
    exact: true
  });
  await expect(work).toBeVisible();
  await work
    .getByLabel("Observation", { exact: true })
    .fill("Observation belongs only to iteration one");
  await work.getByRole("button", { name: "Add an Observation", exact: true }).click();
  await expect(work.locator(".alloy-annotation")).toContainText(
    "Observation belongs only to iteration one"
  );
  await work.getByRole("button", { name: "Add an Iteration", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Updated Content", exact: true })
    .fill("First line\nRevised second line");
  await page
    .getByRole("textbox", { name: "What Changed?", exact: true })
    .fill("Revised the second line");
  await page.getByRole("button", { name: "Add an Iteration", exact: true }).click();
  await expect(work.getByRole("figure")).toHaveAttribute(
    "aria-label",
    "Iteration 2 of QA evolving contribution"
  );
  await expect(work.locator(".alloy-annotation")).toHaveCount(0);
  await work.getByRole("button", { name: "Iterations", exact: true }).click();
  await work.getByRole("button", { name: "Compare Iterations", exact: true }).click();
  await expect(work).toContainText("Original second line");
  await expect(work).toContainText("Revised second line");
  await capture(page, "contribution-comparison");
  await page.reload();
  await expect(work).toBeVisible();
  const saved = await (await context.request.get(`${api}/alloy/artifacts/${artifact.id}`)).json();
  expect(saved.versions).toHaveLength(2);
  expect(saved.annotations).toHaveLength(1);
  expect(saved.annotations[0].versionId).toBe(saved.versions.find((v: any) => v.version === 1).id);
});

// Alloy's settings keep appearance and the display name. Profile visibility and the rest of the
// account are managed in Foundry, so they are not tested here.
test("Alloy settings density, display name edit and failed persistence", async ({ page }) => {
  await page.goto("/alloy/settings");
  await choose(page, "Layout Density", "Comfortable");
  const comfortable = await page
    .locator(".alloy-app")
    .evaluate(e => getComputedStyle(e).getPropertyValue("--alloy-content-padding"));
  await choose(page, "Layout Density", "Compact");
  const compact = await page
    .locator(".alloy-app")
    .evaluate(e => getComputedStyle(e).getPropertyValue("--alloy-content-padding"));
  expect(compact).not.toBe(comfortable);
  await page.reload();
  await expect(
    page
      .getByRole("group", { name: "Layout Density", exact: true })
      .getByRole("button", { name: "Compact", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/alloy/settings/profile");
  const name = page.getByRole("textbox", { name: "Display Name", exact: true }),
    saveName = page.getByRole("button", { name: "Save Display Name", exact: true });
  await expect(name).toHaveValue("Alice Rivera");
  // An edit that is never saved is discarded.
  await name.fill("Unsaved name");
  await page.reload();
  await expect(name).toHaveValue("Alice Rivera");
  await name.fill("Alice QA Updated");
  await saveName.click();
  await expect(page.getByRole("status").filter({ hasText: "Display name saved." })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Account, Alice QA Updated", exact: true })
  ).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue("Alice QA Updated");
  await page.route("**/api/alloy/profile", async route => {
    if (route.request().method() === "PATCH")
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "UNAVAILABLE", message: "QA controlled profile save failure" }
        })
      });
    else await route.continue();
  });
  await name.fill("Alice Rivera");
  await saveName.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "QA controlled profile save failure" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Account, Alice QA Updated", exact: true })
  ).toBeVisible();
  await page.unroute("**/api/alloy/profile");
  await page.reload();
  await expect(name).toHaveValue("Alice QA Updated");
  await name.fill("Alice Rivera");
  await saveName.click();
  await expect(
    page.getByRole("button", { name: "Account, Alice Rivera", exact: true })
  ).toBeVisible();
});

test("group DM creation, recipient acceptance and same-browser account draft isolation", async ({
  page,
  context
}) => {
  const fixture = await auth(context);
  await page.goto("/alloy/messages/new");
  // Recipients are searched from the To field; choosing two or more opens a group. A new group has
  // no name field; it can be renamed later in its settings.
  const recipients = page.getByRole("searchbox", { name: "To", exact: true });
  await recipients.fill("bob");
  await recipients.press("Enter");
  await page.getByRole("checkbox", { name: /Bob Chen/ }).check();
  await recipients.fill("casey");
  await recipients.press("Enter");
  await page.getByRole("checkbox", { name: /Casey Park/ }).check();
  await page.getByRole("button", { name: "Open Conversation", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy\/messages\/(?!new$)[^/]+$/);
  const id = new URL(page.url()).pathname.split("/")[3];
  const details = await (await context.request.get(`${api}/alloy/conversations/${id}`)).json();
  expect(details.conversation.kind).toBe("group");
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill("Alice draft must stay private");
  await expect(page.getByRole("status").filter({ hasText: /Draft synced/ })).toHaveCount(0);
  await auth(context, "bob");
  await post(context, `/conversations/${id}/actions`, { action: "accept" });
  await page.reload();
  await expect(input).toHaveValue("");
  await input.fill("Bob separate draft");
  await expect(page.getByRole("status").filter({ hasText: /Draft synced/ })).toHaveCount(0);
  await auth(context, "alice");
  await page.reload();
  await expect(input).toHaveValue("");
  await page.goto("/alloy/messages");
  await expect(page.locator(`.alloy-conversation-row[href="/alloy/messages/${id}"]`)).toBeVisible();
  expect(fixture.users).toHaveLength(3);
});

test("timestamp DST/timezone formatting, Unicode, mobile navigation and touch controls", async ({
  browser,
  context
}) => {
  const fixture = await (
    await context.request.post("http://localhost:4320/qa-dates-fixture")
  ).json();
  const results: any[] = [];
  for (const zone of ["America/New_York", "Europe/London", "Asia/Tokyo"]) {
    const ctx = await browser.newContext({
      baseURL: "http://localhost:5179",
      timezoneId: zone,
      locale: "en-US",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });
    try {
      await auth(ctx);
      const p = await ctx.newPage();
      await p.goto(`/alloy/messages/${fixture.conversationId}`);
      const times = [];
      for (const m of fixture.messages) {
        const article = p.locator(`#alloy-message-${m.id}`);
        await expect(article.locator(".alloy-message-text")).toHaveText(m.body);
        const time = article.locator("time");
        const observed = await time.textContent(),
          full = await time.getAttribute("data-tooltip");
        times.push({ iso: m.createdAt, observed, full });
        const expected = await p.evaluate(
          iso => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
          m.createdAt
        );
        expect(observed).toBe(expected);
      }
      if (zone === "America/New_York") {
        expect(times[0].observed).toBe("1:30 AM");
        expect(times[1].observed).toBe("1:30 AM");
        expect(times[0].full).toContain("EDT");
        expect(times[1].full).toContain("EST");
      }
      const buttons = p.locator(
        `#alloy-message-${fixture.messages[2].id} .alloy-message-actions > button`
      );
      const sizes = await buttons.evaluateAll(nodes =>
        nodes.map(e => ({
          width: e.getBoundingClientRect().width,
          height: e.getBoundingClientRect().height
        }))
      );
      expect
        .soft(
          sizes.every(s => s.width >= 44 && s.height >= 44),
          "mobile message actions at least 44px"
        )
        .toBe(true);
      await p.getByRole("button", { name: "Navigation", exact: true }).click();
      await expect(p.locator(".alloy-sidebar")).toBeVisible();
      await p.getByRole("button", { name: "Back", exact: true }).click();
      results.push({
        zone,
        times,
        sizes,
        viewport: { width: 390, height: 844 },
        emulatedTouch: true
      });
      if (zone === "America/New_York") await capture(p, "mobile-dst");
    } finally {
      await ctx.close();
    }
  }
  writeFileSync(`${out}/data/i18n-browser.json`, JSON.stringify(results, null, 2));
});

test("image upload, live Room indicators and membership revocation across two sessions", async ({
  page,
  context,
  browser
}) => {
  test.setTimeout(90000);
  const h = await hub(context),
    room = h.rooms[0],
    peer = await browser.newContext({
      baseURL: "http://localhost:5179",
      viewport: { width: 1440, height: 1000 }
    });
  try {
    const f = await auth(peer, "bob"),
      bobId = f.users.find((u: any) => u.handle === "bob_alloy").id;
    await post(peer, `/communities/${h.community.id}/actions`, { action: "join" });
    const bob = await peer.newPage();
    await page.goto(`/alloy/messages/${room.id}`);
    await bob.goto(`/alloy/messages/${room.id}`);
    await post(context, `/conversations/${room.id}/actions`, { action: "amity", amityEnabled: true });
    const indicator = bob.locator(`.alloy-sidebar a[href="/alloy/messages/${room.id}"] img`);
    await expect(indicator).toBeVisible({ timeout: 30000 });
    await post(context, `/conversations/${room.id}/actions`, {
      action: "amity",
      amityEnabled: false
    });
    const changedAt = Date.now();
    await expect(indicator).toHaveCount(0, { timeout: 30000 });
    writeFileSync(
      `${out}/data/room-indicator-propagation.json`,
      JSON.stringify({
        disabledPropagationMs: Date.now() - changedAt,
        homePollIntervalMs: 12000,
        waitBoundMs: 30000
      })
    );
    // Add to Workbench opens its own page from the composer's Add Files and Tools menu.
    await page.getByRole("button", { name: "Add Files and Tools", exact: true }).click();
    await page.getByRole("menuitem", { name: "Add to Workbench", exact: true }).click();
    const editor = page.locator(".alloy-contribution-editor");
    await select(page, "Contribution Type", "Image or Spritesheet");
    await editor.getByText("Upload File(s)", { exact: true }).click();
    const uploads = page.getByRole("dialog", { name: "Upload File(s)", exact: true });
    await uploads
      .locator('input[type="file"]')
      .setInputFiles(resolve("public/media/products/patchwork-component-inspector.webp"));
    await expect(
      uploads
        .locator(".upload-queue-row.upload-uploaded")
        .filter({ hasText: "patchwork-component-inspector.webp" })
    ).toBeVisible();
    await uploads.getByRole("button", { name: "Close Dialog", exact: true }).click();
    await expect(
      editor.getByText("patchwork-component-inspector.webp uploaded", { exact: true })
    ).toBeVisible();
    // The title is set after the upload, which names an untitled contribution after its file.
    await editor.getByLabel("Title", { exact: true }).fill("QA image contribution");
    await editor.getByRole("button", { name: "Add to Workbench", exact: true }).click();
    await expect(editor).toHaveCount(0);
    const detail = await (
        await context.request.get(`${api}/alloy/conversations/${room.id}`)
      ).json(),
      artifact = detail.artifacts.find((a: any) => a.title === "QA image contribution");
    expect(artifact).toBeTruthy();
    await bob.goto(`/alloy/messages/${room.id}?artifact=${artifact.id}`);
    const img = bob.locator(".alloy-image-canvas img");
    await expect(img).toBeVisible();
    await expect
      .poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth))
      .toBeGreaterThan(0);
    const imageUrl = await img.getAttribute("src");
    await capture(bob, "shared-image");
    await post(context, `/communities/${h.community.id}/actions`, {
      action: "remove-member",
      profileId: bobId
    });
    await expect
      .poll(async () => (await peer.request.get(`${api}/alloy/conversations/${room.id}`)).status())
      .toBe(404);
    expect((await peer.request.get(imageUrl!)).status()).toBe(404);
    await bob.reload();
    await expect(bob.locator(".alloy-image-canvas img")).toHaveCount(0);
  } finally {
    await peer.close();
  }
});
