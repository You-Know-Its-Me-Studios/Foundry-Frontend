import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

// Uses a disposable Mongo replica set and memory-only mail/blob adapters created
// by Backend/tests/alloy-browser-server.ts. No production network service runs.
async function signIn(page: Page, email: string) {
  await page.goto("/sign-in?next=%2Falloy");
  await page.getByLabel("Email", { exact: false }).fill(email);
  await page
    .getByLabel("Password", { exact: false })
    .fill("Alloy browser test password 2026!");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy$/);
  await expect(
    page.getByRole("heading", { name: /Good to see you/ }),
  ).toBeVisible();
}
async function screenshot(
  page: Page,
  name: string,
  width: number,
  height = 1058,
) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  if (!name.includes("focused") && !name.includes("zoom-"))
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await mkdir("artifacts/alloy-layout", { recursive: true });
  await page.screenshot({
    path: `artifacts/alloy-layout/${name}-${width}.png`,
    fullPage: true,
  });
  if (width === 1488 || width === 390)
    await page.screenshot({
      path: `artifacts/alloy-layout/${name}-${width}-viewport.png`,
    });
}
test("real membership, message, draft, worktable, and room revocation journey", async ({
  browser,
  page: alice,
  request,
}) => {
  const readiness = await request.get("http://localhost:4320/fixture");
  const fixture = await readiness.json();
  expect(fixture.isolated).toBe(true);
  const bobContext = await browser.newContext({
      baseURL: "http://localhost:5179",
      viewport: { width: 1440, height: 1000 },
    }),
    bob = await bobContext.newPage();
  const errors: string[] = [];
  alice.on("pageerror", (e) => errors.push(e.message));
  bob.on("pageerror", (e) => errors.push(e.message));
  await signIn(alice, "alice@alloy.test");
  await signIn(bob, "bob@alloy.test");
  await expect(
    alice.getByRole("heading", {
      name: "Start with a conversation",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    alice
      .getByRole("navigation", { name: "Alloy", exact: true })
      .getByRole("link", { name: "Live", exact: true }),
  ).toHaveCount(0);
  await screenshot(alice, "empty-home", 1488);
  const bobId = fixture.users.find(
    (user: { email: string }) => user.email === "bob@alloy.test",
  ).id;
  await alice.goto(`/people/${bobId}`);
  const dmTabReady = alice.waitForEvent("popup");
  await alice
    .getByRole("link", {
      name: "Message Bob Chen in Alloy (opens in a new tab)",
      exact: true,
    })
    .click();
  const dmTab = await dmTabReady;
  dmTab.on("pageerror", (error) => errors.push(error.message));
  await expect(dmTab).toHaveURL(
    new RegExp(`/alloy/messages/new\\?to=${bobId}$`),
  );
  expect(
    await dmTab.evaluate(
      () => window.opener === null && document.referrer === "",
    ),
  ).toBe(true);
  await expect(
    dmTab.locator("#alloy-main").getByText("Bob Chen", { exact: true }),
  ).toBeVisible();
  await dmTab
    .locator("#alloy-main")
    .getByRole("button", { name: "Open conversation", exact: true })
    .click();
  await expect(dmTab).toHaveURL(/\/alloy\/messages\/[^/?]+$/);
  await dmTab
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("A real direct request opened from Bob’s Foundry profile.");
  await dmTab
    .getByRole("button", { name: "Send message", exact: true })
    .click();
  await bob.goto(dmTab.url());
  await expect(
    bob.locator(".alloy-message-text").filter({
      hasText: "A real direct request opened from Bob’s Foundry profile.",
    }),
  ).toBeVisible();
  await bob.getByRole("button", { name: "Accept", exact: true }).click();
  await bob
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Accepted and replying through Alloy.");
  await bob.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    dmTab
      .locator(".alloy-message-text")
      .filter({ hasText: "Accepted and replying through Alloy." }),
  ).toBeVisible();
  await dmTab.close();
  await expect(alice).toHaveURL(new RegExp(`/people/${bobId}$`));
  await alice.goto("/alloy/communities");
  const createTrigger = alice
    .locator("#alloy-main")
    .getByRole("link", { name: "Create community", exact: true });
  await createTrigger.click();
  await expect(alice).toHaveURL(/\/alloy\/communities\/new$/);
  await expect(alice.getByRole("dialog")).toHaveCount(0);
  const create = alice.locator("#alloy-main");
  await create
    .getByLabel("Name", { exact: true })
    .fill("Isolated browser studio");
  await create
    .getByLabel("What brings you together?")
    .fill("A disposable test community for persistent collaboration checks.");
  await alice.locator(".alloy-back").click();
  await expect(alice).toHaveURL(/\/alloy\/communities$/);
  await alice.goBack();
  await expect(create.getByLabel("Name", { exact: true })).toHaveValue(
    "Isolated browser studio",
  );
  await expect(create.getByLabel("What brings you together?")).toHaveValue(
    "A disposable test community for persistent collaboration checks.",
  );
  await create.getByRole("combobox", { name: "Start with" }).click();
  await alice.getByRole("option", { name: "Project", exact: true }).click();
  await create
    .getByLabel("Community artwork")
    .setInputFiles(resolve("public/media/woodland.webp"));
  await expect(
    create.getByText("woodland.webp", { exact: false }).first(),
  ).toBeVisible();
  await expect(alice.locator(".alloy-community-preview img")).toBeVisible();
  await screenshot(alice, "community-setup", 1488);
  await create
    .getByRole("button", { name: "Create community", exact: true })
    .click();
  await expect(alice).toHaveURL(/\/alloy\/communities\/alloy-community-/);
  const communityURL = alice.url();
  await alice.getByRole("link", { name: "Invite", exact: true }).click();
  await alice
    .locator("#alloy-main")
    .getByRole("button", { name: "Create invitation", exact: true })
    .click();
  const inviteURL = await alice
    .getByLabel("Invitation link", { exact: true })
    .inputValue();
  await alice.goto(communityURL);
  await bob.goto(inviteURL);
  await bob
    .getByRole("button", { name: "Accept invitation", exact: true })
    .click();
  await expect(bob).toHaveURL(communityURL);
  await expect(
    bob
      .locator(".alloy-community-heading")
      .getByText("2 members", { exact: true }),
  ).toBeVisible();
  await alice
    .locator("#alloy-main")
    .getByRole("link")
    .filter({
      has: alice.getByRole("heading", { name: "general", exact: true }),
    })
    .click();
  const roomURL = alice.url();
  await bob.goto(roomURL);
  await alice
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("This message is saved by the isolated real backend.");
  await alice
    .getByRole("button", { name: "Send message", exact: true })
    .click();
  await expect(
    bob.locator(".alloy-message-text").filter({
      hasText: "This message is saved by the isolated real backend.",
    }),
  ).toBeVisible();
  await bob.reload();
  await expect(
    bob.locator(".alloy-message-text").filter({
      hasText: "This message is saved by the isolated real backend.",
    }),
  ).toBeVisible();
  await bob
    .getByRole("textbox", { name: "Message", exact: true })
    .fill(
      "The forest composition is ready for feedback. I will look at the lighting next.",
    );
  await bob.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    alice.getByText(
      "The forest composition is ready for feedback. I will look at the lighting next.",
      { exact: true },
    ),
  ).toBeVisible();
  await alice
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Thanks. The notes and image below describe the current revision.");
  await alice
    .getByRole("button", { name: "Send message", exact: true })
    .click();
  await bob
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Bob’s unfinished persisted draft.");
  await expect(bob.getByText("Draft synced", { exact: true })).toBeVisible();
  await bob.reload();
  await expect(
    bob.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("Bob’s unfinished persisted draft.");
  await screenshot(alice, "ordinary-chat", 1488);
  await alice.getByRole("button", { name: "Share work", exact: true }).click();
  await alice
    .locator("#alloy-main")
    .getByLabel("Title", { exact: true })
    .fill("Lighting notes");
  await alice
    .locator("#alloy-main")
    .getByRole("combobox", { name: "Work type" })
    .click();
  await alice.getByRole("option", { name: "Writing", exact: true }).click();
  await alice
    .getByLabel("Text", { exact: true })
    .fill(
      "Lighting review\nKeep the path readable.\nCompare the clearing with the surrounding trees.",
    );
  await alice
    .locator("#alloy-main")
    .getByRole("button", { name: "Share work", exact: true })
    .click();
  await expect(
    alice.getByRole("button", { name: "Close shared work", exact: true }),
  ).toBeVisible();
  await alice
    .getByRole("button", { name: "Close shared work", exact: true })
    .click();
  await alice.getByRole("button", { name: "Share work", exact: true }).click();
  await alice
    .locator("#alloy-main")
    .getByLabel("Title", { exact: true })
    .fill("A shared woodland study");
  await alice
    .locator("#alloy-main")
    .getByRole("combobox", { name: "Sharing intent" })
    .click();
  await alice
    .getByRole("option", { name: "Looking for feedback", exact: true })
    .click();
  await alice
    .locator("#alloy-main")
    .locator('input[type="file"]')
    .setInputFiles(resolve("public/media/woodland.webp"));
  await alice
    .locator("#alloy-main")
    .getByRole("button", { name: "Share work", exact: true })
    .click();
  await expect(alice.locator(".alloy-image-canvas img")).toBeVisible();
  const artifactURL = alice.url();
  await bob.goto(artifactURL);
  const image = bob.locator(".alloy-image-canvas img");
  await expect(image).toBeVisible();
  await image.click({ position: { x: 160, y: 110 } });
  await bob
    .getByLabel("Leave feedback", { exact: true })
    .fill("A real point comment, attached to this image version.");
  await bob.getByRole("button", { name: "Post feedback", exact: true }).click();
  await expect(
    bob.getByText("A real point comment, attached to this image version.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    bob.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("Bob’s unfinished persisted draft.");
  await expect(
    alice.getByText("A real point comment, attached to this image version.", {
      exact: true,
    }),
  ).toBeVisible();
  await alice.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(alice.getByText("125%", { exact: true })).toBeVisible();
  await alice.getByRole("button", { name: "Zoom out", exact: true }).click();
  await screenshot(alice, "image-worktable", 1488);
  await screenshot(alice, "image-worktable-wide", 1920, 1080);
  await alice.setViewportSize({ width: 1488, height: 1058 });
  // 744 CSS pixels at DPR 2 exercise the layout equivalent of a 1488-pixel
  // desktop at 200% browser zoom; this is not native browser zoom automation.
  const zoomContext = await browser.newContext({
    baseURL: "http://localhost:5179",
    storageState: await alice.context().storageState(),
    viewport: { width: 744, height: 529 },
    deviceScaleFactor: 2,
  });
  const zoomPage = await zoomContext.newPage();
  await zoomPage.goto(artifactURL);
  await expect(zoomPage.locator(".alloy-image-canvas img")).toBeVisible();
  await zoomPage
    .getByRole("textbox", { name: "Message", exact: true })
    .scrollIntoViewIfNeeded();
  await zoomPage.getByRole("textbox", { name: "Message", exact: true }).focus();
  await expect(
    zoomPage.getByRole("textbox", { name: "Message", exact: true }),
  ).toBeFocused();
  await screenshot(zoomPage, "zoom-200-equivalent", 744, 529);
  await zoomContext.close();
  await screenshot(alice, "image-worktable-tablet", 820, 1180);
  await screenshot(alice, "image-worktable-mobile", 390, 844);
  await alice
    .getByRole("textbox", { name: "Message", exact: true })
    .scrollIntoViewIfNeeded();
  await alice.getByRole("textbox", { name: "Message", exact: true }).focus();
  await expect(
    alice.getByRole("textbox", { name: "Message", exact: true }),
  ).toBeFocused();
  await screenshot(alice, "composer-focused-mobile", 390, 844);
  await alice.setViewportSize({ width: 1488, height: 1058 });
  await alice
    .getByRole("button", { name: "Close shared work", exact: true })
    .click();
  await alice
    .getByRole("button", { name: "Conversation settings", exact: true })
    .click();
  await alice
    .getByRole("button", { name: "Room access and permissions", exact: true })
    .click();
  await alice
    .getByRole("group", { name: "Deny access entirely", exact: true })
    .getByLabel("Member", { exact: true })
    .check();
  await alice
    .getByRole("button", { name: "Save room permissions", exact: true })
    .click();
  await expect(bob.getByRole("alert")).toBeVisible();
  await expect(bob.locator(".alloy-image-canvas img")).toHaveCount(0);
  await expect(bob.locator(".alloy-message-text")).toHaveCount(0);
  await expect(
    bob.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveCount(0);
  const roomId = new URL(roomURL).pathname.split("/").at(-1)!;
  const denied = await bob.request.get(
    `http://localhost:4319/api/alloy/conversations/${roomId}`,
  );
  expect([403, 404]).toContain(denied.status());
  await screenshot(bob, "permission-revoked", 820, 1180);
  expect(errors).toEqual([]);
  await bobContext.close();
});
