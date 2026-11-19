import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { outputDirectory as out } from "./output";
const api = "http://localhost:4319/api";
async function login(context: BrowserContext, who = "alice") {
  const fixture = await (await context.request.get("http://localhost:4320/fixture")).json();
  expect(fixture.isolated).toBe(true);
  expect(fixture.api).toBe(api);
  const csrf = (await (await context.request.get(`${api}/auth/session`)).json()).csrfToken;
  const result = await context.request.post(`${api}/auth/login`, {
    headers: { "X-CSRF-Token": csrf },
    data: { email: `${who}@alloy.test`, password: "Alloy browser test password 2026!" }
  });
  expect(result.status(), await result.text()).toBe(200);
  return fixture;
}
async function post(context: BrowserContext, path: string, data: object) {
  const csrf = (await (await context.request.get(`${api}/auth/session`)).json()).csrfToken;
  const result = await context.request.post(`${api}/alloy${path}`, {
    headers: { "X-CSRF-Token": csrf },
    data
  });
  expect(result.ok(), await result.text()).toBe(true);
  return result.json();
}
async function hub(context: BrowserContext) {
  const created = await post(context, "/communities", {
    clientId: crypto.randomUUID(),
    name: "Mobile Collaboration 日本語",
    description: "Preserved hub information",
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
test.beforeEach(async ({ context }) => {
  expect(
    (
      await context.request.post("http://localhost:4320/reset-auth", {
        data: { handle: "alice_alloy" }
      })
    ).ok()
  ).toBe(true);
  await login(context);
  expect(
    (
      await context.request.post("http://localhost:4320/qa-amity-access", {
        data: { fullAccess: false }
      })
    ).ok()
  ).toBe(true);
});

test("correction: active text has no draft writes or traffic; failed delivery, reload retry, attachments and Threads", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0],
    path = `/alloy/messages/${room.id}`;
  const requests: string[] = [];
  page.on("request", r => {
    if (/\/draft(?:[?]|$)/.test(r.url())) requests.push(r.method() + " " + r.url());
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      "foundry:alloy:draft:old:room",
      JSON.stringify({ body: "Do not restore" })
    );
    localStorage.setItem("foundry:alloy:new-conversation:old:new", "old text");
    localStorage.setItem("qa-unrelated-storage", "preserve");
    const writes: string[] = [];
    Object.assign(window, { qaDraftWrites: writes });
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      writes.push(key);
      return set.call(this, key, value);
    };
  });
  await page.goto(path);
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await expect(input).toHaveValue("");
  await input.fill("Active text survives tools and rerenders 🌿");
  await page
    .locator(".alloy-composer")
    .getByRole("button", { name: "Add to Workbench", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Add to Workbench", exact: true })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(input).toHaveValue("Active text survives tools and rerenders 🌿");
  await page.waitForTimeout(13500); // Exceeds the removed autosave and polling intervals.
  const storage = await page.evaluate(() => ({
    keys: Object.keys(localStorage),
    writes: (window as unknown as { qaDraftWrites: string[] }).qaDraftWrites,
    unrelated: localStorage.getItem("qa-unrelated-storage")
  }));
  expect(storage.keys.filter(k => /^foundry:alloy:(draft|new-conversation):/.test(k))).toEqual([]);
  expect(storage.writes.filter(k => /^foundry:alloy:(draft|new-conversation):/.test(k))).toEqual(
    []
  );
  expect(storage.unrelated).toBe("preserve");
  expect(requests).toEqual([]);
  await page.route(
    `**/api/alloy/conversations/${room.id}/messages`,
    route =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ error: { message: "Controlled delivery failure" } })
          })
        : route.continue(),
    { times: 1 }
  );
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".alloy-outgoing")).toContainText("Controlled delivery failure");
  await expect(input).toHaveValue("Active text survives tools and rerenders 🌿");
  await page.reload();
  await expect(input).toHaveValue("");
  await page.locator(".alloy-outgoing").getByRole("button", { name: /Retry/ }).click();
  await expect(page.locator(".alloy-outgoing")).toHaveCount(0);
  const detail = await (await context.request.get(`${api}/alloy/conversations/${room.id}`)).json();
  expect(
    detail.messages.filter(
      (m: { body: string }) => m.body === "Active text survives tools and rerenders 🌿"
    )
  ).toHaveLength(1);
  const first = detail.messages.find(
    (m: { body: string }) => m.body === "Active text survives tools and rerenders 🌿"
  );
  await page
    .locator(`#alloy-message-${first.id}`)
    .getByRole("button", { name: "Thread", exact: true })
    .click();
  await input.fill("Thread text");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(input).toHaveValue("");
  await page.goto(path);
  await page
    .locator('input[type=file][aria-label="Attach"]')
    .setInputFiles(resolve("public/media/woodland.webp"));
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect
    .poll(async () =>
      (
        await (await context.request.get(`${api}/alloy/conversations/${room.id}`)).json()
      ).messages.some((m: { mediaIds: string[] }) => m.mediaIds.length > 0)
    )
    .toBe(true);
  await input.fill("Leave this behind");
  await page.goto("/alloy/messages");
  await page.goBack();
  await expect(input).toHaveValue("");
  await capture(page, "message-delivery-without-drafts");
  writeFileSync(
    `${out}/data/draft-retirement.json`,
    JSON.stringify({ storage, requests }, null, 2)
  );
});

test("correction: Room defaults and explicit role restrictions persist without widening Hub access", async ({
  page,
  context
}) => {
  const h = await hub(context),
    room = h.rooms[0];
  await page.goto(`/alloy/communities/${h.community.id}/settings/rooms`);
  await expect(page.getByRole("combobox", { name: "Read Access", exact: true })).toHaveText(
    "Hub Default"
  );
  await page.getByRole("textbox", { name: "Room Name", exact: true }).fill("Restricted Room");
  await select(page, "Read Access", "Selected Roles");
  await page.getByRole("button", { name: "Create a Room", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Select at least one role for read access.");
  await page
    .getByRole("group", { name: "Read Roles", exact: true })
    .getByRole("checkbox", { name: "Member", exact: true })
    .check();
  await page.getByRole("button", { name: "Create a Room", exact: true }).click();
  await expect(page).toHaveURL(/alloy\/messages\//);
  await page.getByRole("button", { name: "Room Settings", exact: true }).click();
  await page.getByRole("button", { name: "Room Permissions", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Read Access", exact: true })).toHaveText(
    "Selected Roles"
  );
  await select(page, "Send Access", "Selected Roles");
  await page.getByRole("button", { name: "Save Room Permissions", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Select at least one role for send access.");
  await page
    .getByRole("group", { name: "Send Roles", exact: true })
    .getByRole("checkbox", { name: "Member", exact: true })
    .check();
  await capture(page, "room-access-selected-roles");
  await page.getByRole("button", { name: "Save Room Permissions", exact: true }).click();
  await page.reload();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  const detail = await (await context.request.get(`${api}/alloy/conversations/${id}`)).json();
  expect(detail.conversation.roomPermissions).toMatchObject({ read: ["member"], send: ["member"] });
});

test("correction: discoverable empty ownership transfer and confirmed transfer to an eligible member", async ({
  page,
  context,
  browser
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const h = await hub(context),
    root = `/alloy/communities/${h.community.id}/settings`;
  await page.goto(root);
  await expect(page.getByRole("form", { name: "Hub Appearance", exact: true })).toBeVisible();
  await expect(page.getByText("Hub Artwork", { exact: true })).toHaveCount(0);
  await expect(page.locator('[aria-label="Hub Preview"]')).toHaveCount(0);
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await capture(page, "hub-settings-without-artwork");
  await page.getByRole("link", { name: "Transfer Ownership", exact: true }).click();
  await expect(
    page.getByText("Add another member to transfer ownership.", { exact: true })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Invite Member", exact: true })).toBeVisible();
  await capture(page, "transfer-no-recipient");
  const other = await browser.newContext();
  const fixture = await login(other, "bob");
  await post(other, `/communities/${h.community.id}/actions`, { action: "join" });
  await page.goto(`${root}/roles`);
  await page
    .locator('section[aria-label="Hub Roles"]')
    .getByRole("link", { name: "Transfer Ownership", exact: true })
    .click();
  await select(page, "New Owner", "Bob Chen (@bob_alloy)");
  await page.getByRole("button", { name: "Review Transfer", exact: true }).click();
  await expect(page.getByRole("region", { name: "Confirm Ownership Transfer" })).toContainText(
    "Bob Chen"
  );
  await capture(page, "transfer-confirmation");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "New Owner" })).toHaveText(
    "Bob Chen (@bob_alloy)"
  );
  await page.getByRole("button", { name: "Review Transfer", exact: true }).click();
  await page.getByRole("button", { name: "Confirm Transfer", exact: true }).click();
  await expect(page).toHaveURL(`${root}/members`);
  const saved = await (
      await other.request.get(`${api}/alloy/communities/${h.community.id}`)
    ).json(),
    bob = fixture.users.find((u: { email: string }) => u.email === "bob@alloy.test");
  expect(saved.community.ownerId).toBe(bob.id);
  expect(saved.members.filter((m: { roleIds: string[] }) => m.roleIds.includes("owner"))).toEqual([
    expect.objectContaining({ profileId: bob.id })
  ]);
  await page.goto(`${root}/ownership`);
  await expect(
    page.getByRole("heading", { name: "You Don’t Have Permission to Open These Settings" })
  ).toBeVisible();
  await other.close();
});

for (const width of [320, 360, 390, 412, 768, 1440])
  test(`correction: open Select, mobile switches and compact Amity actions at ${width}px`, async ({
    page,
    context,
    browser
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const h = await hub(context);
    await page.goto(`/alloy/messages/${h.rooms[0].id}?panel=pins`);
    await expect(
      page
        .locator(".alloy-community-header")
        .getByRole("heading", { name: h.community.name, exact: true })
    ).toBeVisible();
    await page.getByRole("combobox", { name: "Anchor Type", exact: true }).click();
    const options = page.getByRole("option");
    await expect(options).toHaveCount(3);
    const optionGeometry = await options.evaluateAll(nodes =>
      nodes.map(node => {
        const e = node as HTMLElement,
          r = e.getBoundingClientRect(),
          range = document.createRange();
        range.selectNodeContents(e);
        const t = range.getBoundingClientRect();
        return {
          rect: r.toJSON(),
          text: t.toJSON(),
          top: t.top - r.top,
          bottom: r.bottom - t.bottom
        };
      })
    );
    for (const g of optionGeometry) {
      expect(Math.abs(g.top - g.bottom)).toBeLessThanOrEqual(3);
      expect(g.rect.height).toBeGreaterThanOrEqual(width < 900 ? 44 : 32);
    }
    await capture(page, `anchor-open-select-${width}`);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("combobox", { name: "Anchor Type" })).toBeFocused();
    await page.goto("/alloy/settings/notifications");
    const messageSwitch = page.getByRole("checkbox", { name: "Messages", exact: true });
    await expect(messageSwitch).toBeVisible();
    if (await messageSwitch.isChecked()) await messageSwitch.uncheck();
    await expect(messageSwitch).not.toBeChecked();
    await expect(messageSwitch).toBeEnabled();
    await capture(page, `switches-off-${width}`);
    await messageSwitch.check();
    await expect(messageSwitch).toBeChecked();
    await expect(messageSwitch).toBeEnabled();
    const switchGeometry = await page.locator(".alloy-toggle").evaluateAll(nodes =>
      nodes.map(node => {
        const label = node.querySelector("span")!.getBoundingClientRect(),
          control = node.querySelector("input")!.getBoundingClientRect();
        return { label: label.toJSON(), control: control.toJSON() };
      })
    );
    for (const g of switchGeometry) {
      expect(g.control.left).toBeGreaterThanOrEqual(g.label.right);
      expect(
        Math.abs(g.control.top + g.control.height / 2 - (g.label.top + g.label.height / 2))
      ).toBeLessThanOrEqual(2);
      expect(g.control.width).toBeGreaterThanOrEqual(44);
    }
    await capture(page, `switches-on-${width}`);
    const fx = await (await context.request.post("http://localhost:4320/qa-amity-fixture")).json();
    await page.goto(`/alloy/messages/${fx.conversationId}`);
    const answer = page.locator(`#alloy-message-${fx.answerId}`);
    await expect(answer.getByRole("button", { name: "Report", exact: true })).toBeVisible();
    const bounds = await answer
      .locator(".alloy-message-actions > button")
      .evaluateAll(nodes =>
        nodes.map(e => ({
          name: e.getAttribute("aria-label"),
          rect: e.getBoundingClientRect().toJSON()
        }))
      );
    const reply = bounds.find(b => b.name === "Reply")!,
      report = bounds.find(b => b.name === "Report")!;
    expect(report.rect.top).toBe(reply.rect.top);
    await page.getByRole("textbox", { name: "Message", exact: true }).fill("Unsent mobile text");
    await capture(page, `amity-actions-composer-${width}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width
    );
    // A reduced viewport checks reflow, not a physical software keyboard.
    if (width < 900) {
      await page.setViewportSize({ width, height: 440 });
      await page.getByRole("textbox", { name: "Message", exact: true }).focus();
      await expect(page.getByRole("button", { name: "Send", exact: true })).toBeInViewport();
      await capture(page, `composer-reduced-viewport-${width}`);
    }
    writeFileSync(
      `${out}/data/mobile-${width}.json`,
      JSON.stringify(
        {
          browser: browser.version(),
          width,
          optionGeometry,
          switchGeometry,
          bounds,
          physicalDevice: false
        },
        null,
        2
      )
    );
  });

test("correction: catalog-backed pricing and real synthetic-account Full Access", async ({
  page,
  context
}) => {
  await page.goto("/alloy/amity");
  await expect(
    page.getByText("Use Amity in a DM or with /amity in an enabled Room.", { exact: true })
  ).toBeVisible();
  const catalog = await (await context.request.get(`${api}/alloy/amity/billing`)).json();
  for (const offer of catalog.offers) {
    const section = page
      .locator(".alloy-amity-offers section")
      .filter({
        has: page.getByRole("heading", {
          name: offer.id === "pack" ? "Credit Pack" : offer.id === "yearly" ? "Yearly" : "Monthly",
          exact: true
        })
      });
    await expect(section).toContainText(
      new Intl.NumberFormat("en-US", { style: "currency", currency: offer.currency }).format(
        offer.amount / 100
      )
    );
    await expect(section).toContainText(String(offer.credits));
  }
  await capture(page, "amity-pricing-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "amity-pricing-ordinary");
  await page
    .getByRole("heading", { name: "Billing Details", exact: true })
    .scrollIntoViewIfNeeded();
  await capture(page, "amity-billing-details");
  await context.request.post("http://localhost:4320/qa-amity-access", {
    data: { fullAccess: true }
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Full Access", exact: true })).toBeVisible();
  await expect(page.getByText("No credits required.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your Amity Wallet", exact: true })).toHaveCount(
    0
  );
  await expect(page.getByText(/Unitemized provider/)).toHaveCount(0);
  await capture(page, "amity-pricing-full-access");
  await context.request.post("http://localhost:4320/qa-amity-access", {
    data: { fullAccess: false }
  });
});

test("correction: hidden message announcements do not create document overflow", async ({
  page,
  context
}) => {
  const fx = await (await context.request.post("http://localhost:4320/qa-amity-fixture")).json();
  await page.setViewportSize({ width: 390, height: 440 });
  await page.goto(`/alloy/messages/${fx.conversationId}`);
  await expect(page.getByRole("textbox", { name: "Message", exact: true })).toBeVisible();
  const geometry = await page.evaluate(() => ({
    height: innerHeight,
    scrollHeight: document.documentElement.scrollHeight,
    ancestors: [
      ...document.querySelectorAll(
        "body,#root,.alloy-layout,.alloy-content,#alloy-main,.alloy-conversation,.alloy-chat-panel,.alloy-message-feed,.sr-only"
      )
    ].map(e => ({
      tag: e.tagName,
      cl: e.className,
      rect: e.getBoundingClientRect().toJSON(),
      position: getComputedStyle(e).position,
      overflow: getComputedStyle(e).overflow,
      minHeight: getComputedStyle(e).minHeight
    }))
  }));
  writeFileSync(`${out}/data/viewport-diagnostics.json`, JSON.stringify(geometry, null, 2));
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.height);
});

test("correction: keyboard viewport resizing preserves text and keeps Send reachable", async ({
  page,
  context
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const viewport = Object.assign(new EventTarget(), {
      height: 844,
      width: 390,
      offsetTop: 0,
      scale: 1
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
    Object.assign(window, {
      qaKeyboardViewport: (height: number, offsetTop = 0, scale = 1) => {
        Object.assign(viewport, { height, offsetTop, scale });
        viewport.dispatchEvent(new Event("resize"));
      }
    });
  });
  const h = await hub(context);
  await page.goto(`/alloy/messages/${h.rooms[0].id}`);
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill("Keyboard simulation keeps active text");
  await page.evaluate(() =>
    (
      window as unknown as {
        qaKeyboardViewport: (height: number, offset?: number, scale?: number) => void;
      }
    ).qaKeyboardViewport(440)
  );
  const send = await page.getByRole("button", { name: "Send", exact: true }).boundingBox();
  expect(send!.y + send!.height).toBeLessThanOrEqual(440);
  await capture(page, "composer-visual-viewport-keyboard-simulation");
  await page.evaluate(() =>
    (
      window as unknown as {
        qaKeyboardViewport: (height: number, offset?: number, scale?: number) => void;
      }
    ).qaKeyboardViewport(440, 40)
  );
  const shifted = await page.getByRole("button", { name: "Send", exact: true }).boundingBox();
  expect(shifted!.y + shifted!.height).toBeLessThanOrEqual(480);
  await page.evaluate(() =>
    (
      window as unknown as {
        qaKeyboardViewport: (height: number, offset?: number, scale?: number) => void;
      }
    ).qaKeyboardViewport(422, 0, 2)
  );
  expect(
    await page
      .locator(".alloy-layout")
      .evaluate(e => (e as HTMLElement).style.getPropertyValue("--alloy-viewport-height"))
  ).toBe("");
  await page.evaluate(() =>
    (window as unknown as { qaKeyboardViewport: (height: number) => void }).qaKeyboardViewport(844)
  );
  await expect(input).toHaveValue("Keyboard simulation keeps active text");
  await expect(input).toBeFocused();
  await capture(page, "composer-visual-viewport-restored");
});

test("correction: wrapped options, disabled switch, failure recovery and accessibility", async ({
  page
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/alloy/communities/new");
  await page.getByRole("button", { name: /^Community / }).click();
  await page.getByRole("combobox", { name: "Purpose", exact: true }).click();
  const option = page.getByRole("option", {
    name: "Showcasing Work and Exchanging Feedback",
    exact: true
  });
  await expect(option).toBeVisible();
  const geometry = await option.evaluate(e => {
    const r = e.getBoundingClientRect(),
      range = document.createRange();
    range.selectNodeContents(e);
    const t = range.getBoundingClientRect();
    return { rect: r.toJSON(), text: t.toJSON() };
  });
  expect(geometry.text.height).toBeGreaterThan(20);
  expect(geometry.text.top).toBeGreaterThanOrEqual(geometry.rect.top + 5);
  expect(geometry.text.bottom).toBeLessThanOrEqual(geometry.rect.bottom - 5);
  await capture(page, "wrapped-select-options");
  await page.keyboard.press("Escape");
  await page.goto("/alloy/settings/notifications");
  const control = page.getByRole("checkbox", { name: "Messages", exact: true });
  await expect(control).toBeEnabled();
  const saved = await control.isChecked();
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route("**/api/alloy/preferences", async route => {
    if (route.request().method() !== "PATCH") return route.continue();
    await gate;
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: { message: "Controlled preference failure" } })
    });
  });
  await control.setChecked(!saved);
  await expect(control).toBeDisabled();
  await capture(page, "switch-saving-disabled");
  release();
  await expect(control).toBeEnabled();
  await expect(control).toBeChecked({ checked: saved });
  await expect(
    page.getByRole("alert").filter({ hasText: "Controlled preference failure" }).first()
  ).toBeVisible();
  await control.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(control).toBeFocused();
  await capture(page, "switch-failure-and-keyboard-focus");
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const result = await page.evaluate(
    async () =>
      await (
        window as unknown as {
          axe: {
            run: (
              context: object,
              options: object
            ) => Promise<{ violations: unknown[]; incomplete: unknown[] }>;
          };
        }
      ).axe.run(
        { include: ["#alloy-main"] },
        { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }
      )
  );
  writeFileSync(`${out}/data/corrections-accessibility.json`, JSON.stringify(result, null, 2));
  expect(result.violations).toEqual([]);
});
