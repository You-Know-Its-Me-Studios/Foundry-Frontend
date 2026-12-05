import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

// Uses a disposable Mongo replica set and memory-only mail/blob adapters created
// by Backend/tests/alloy-browser-server.ts. No production network service runs.
async function signIn(page: Page, email: string) {
  await page.goto("/sign-in?app=alloy&next=%2Falloy");
  await page.getByLabel("Email", { exact: false }).fill(email);
  await page
    .getByLabel("Password", { exact: false })
    .fill("Alloy browser test password 2026!");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy$/);
  await expect(
    page.getByRole("heading", { name: "Dashboard", level: 1, exact: true }),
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
  // A new member's Dashboard has no conversations yet and offers to start one.
  const aliceHome = alice.locator("#alloy-main");
  await expect(
    aliceHome.getByText("No direct messages yet.", { exact: true }),
  ).toBeVisible();
  await expect(
    aliceHome.getByRole("link", { name: "New Conversation", exact: true }),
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
  // Message on a Foundry profile opens the Messages panel on that page; the started conversation
  // continues in Alloy in a new tab with no opener or referrer.
  await alice.goto(`/people/${bobId}`);
  await alice.getByRole("button", { name: "Message", exact: true }).click();
  const dock = alice.getByRole("dialog", { name: "Messages", exact: true });
  await dock
    .getByRole("textbox", { name: "Message Bob Chen", exact: true })
    .fill("A real direct request opened from Bob’s Foundry profile.");
  await dock.getByRole("button", { name: "Send", exact: true }).click();
  const dmTabReady = alice.waitForEvent("popup");
  await dock
    .locator(".messages-thread-head")
    .getByRole("link", { name: "Open in Alloy" })
    .click();
  const dmTab = await dmTabReady;
  dmTab.on("pageerror", (error) => errors.push(error.message));
  await expect(dmTab).toHaveURL(/\/alloy\/messages\/[^/?]+$/);
  expect(
    await dmTab.evaluate(
      () => window.opener === null && document.referrer === "",
    ),
  ).toBe(true);
  await expect(
    dmTab
      .locator("#alloy-main")
      .getByRole("heading", { name: "Bob Chen", level: 1, exact: true }),
  ).toBeVisible();
  await expect(
    dmTab.locator(".alloy-message-text").filter({
      hasText: "A real direct request opened from Bob’s Foundry profile.",
    }),
  ).toBeVisible();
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
  await bob.getByRole("button", { name: "Send", exact: true }).click();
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
    .getByRole("link", { name: "Create a Hub", exact: true });
  await createTrigger.click();
  await expect(alice).toHaveURL(/\/alloy\/communities\/new$/);
  await expect(alice.getByRole("dialog")).toHaveCount(0);
  const create = alice.locator("#alloy-main");
  // Create a Hub starts with the Hub type, then its name, purpose and joining.
  await create.getByRole("button", { name: /^Project Hub / }).click();
  await create
    .getByRole("textbox", { name: /^Name/ })
    .fill("Isolated browser studio");
  await create.getByRole("combobox", { name: "Purpose", exact: true }).click();
  await alice
    .getByRole("option", {
      name: "Ongoing Work across Multiple Projects",
      exact: true,
    })
    .click();
  // Leaving the page and coming back keeps the answers.
  await alice
    .getByRole("navigation", { name: "Current Location", exact: true })
    .getByRole("link", { name: "Hubs", exact: true })
    .click();
  await expect(alice).toHaveURL(/\/alloy\/communities$/);
  await alice.goBack();
  await expect(create.getByRole("textbox", { name: /^Name/ })).toHaveValue(
    "Isolated browser studio",
  );
  await expect(
    create.getByRole("combobox", { name: "Purpose", exact: true }),
  ).toHaveText("Ongoing Work across Multiple Projects");
  await create.getByRole("radio", { name: /^Invite Only/ }).check();
  await screenshot(alice, "community-setup", 1488);
  await create.getByRole("button", { name: "Create Hub", exact: true }).click();
  // A new Hub opens on its first starting room.
  await expect(alice).toHaveURL(/\/alloy\/messages\/alloy-room-[^/?]+$/);
  const aliceTree = alice.locator(".alloy-sidebar-space");
  await aliceTree.getByRole("link", { name: "Briefing", exact: true }).click();
  await expect(alice).toHaveURL(
    /\/alloy\/communities\/alloy-community-[^/?]+$/,
  );
  const communityURL = alice.url();
  await aliceTree
    .getByRole("link", { name: "Hub Settings", exact: true })
    .click();
  await alice
    .getByRole("navigation", { name: "Hub Settings", exact: true })
    .getByRole("link", { name: "Invitations", exact: true })
    .click();
  await alice
    .locator("#alloy-main")
    .getByRole("button", { name: "Create Invitation", exact: true })
    .click();
  const invitation = alice.getByRole("dialog", {
    name: "Create Invitation",
    exact: true,
  });
  await invitation
    .getByRole("button", { name: "Create Invitation", exact: true })
    .click();
  const inviteURL = await invitation
    .getByLabel("Invitation Link", { exact: true })
    .inputValue();
  await bob.goto(inviteURL);
  await bob.getByRole("button", { name: "Join Hub", exact: true }).click();
  await expect(bob).toHaveURL(communityURL);
  await bob
    .locator(".alloy-sidebar-space")
    .getByRole("link", { name: "Members & Info", exact: true })
    .click();
  await expect(
    bob.getByRole("heading", { name: "Members · 2", exact: true }),
  ).toBeVisible();
  await aliceTree
    .getByRole("link", { name: "open-floor", exact: true })
    .click();
  await expect(alice).toHaveURL(/\/alloy\/messages\/alloy-room-[^/?]+$/);
  const roomURL = alice.url();
  await bob.goto(roomURL);
  await alice
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("This message is saved by the isolated real backend.");
  await alice
    .getByRole("button", { name: "Send", exact: true })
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
  await bob.getByRole("button", { name: "Send", exact: true }).click();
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
    .getByRole("button", { name: "Send", exact: true })
    .click();
  await bob
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Bob’s unsent in-memory text.");
  await expect(bob.getByText("Draft synced", { exact: true })).toHaveCount(0);
  await bob.reload();
  await expect(
    bob.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("");
  await screenshot(alice, "ordinary-chat", 1488);
  // Add to Workbench is in the composer's Add Files and Tools menu and opens its own page.
  const editor = alice.locator(".alloy-contribution-editor");
  await alice
    .getByRole("button", { name: "Add Files and Tools", exact: true })
    .click();
  await alice
    .getByRole("menuitem", { name: "Add to Workbench", exact: true })
    .click();
  await editor.getByLabel("Title", { exact: true }).fill("Lighting notes");
  await editor
    .getByRole("combobox", { name: "Contribution Type", exact: true })
    .click();
  await alice.getByRole("option", { name: "Writing", exact: true }).click();
  await editor
    .getByLabel("Text", { exact: true })
    .fill(
      "Lighting review\nKeep the path readable.\nCompare the clearing with the surrounding trees.",
    );
  await editor
    .getByRole("button", { name: "Add to Workbench", exact: true })
    .click();
  // The new contribution opens in place of the room; its back button returns to the room.
  const backToRoom = alice
    .locator(".alloy-worktable")
    .getByRole("button", { name: "Back to Room", exact: true });
  await expect(backToRoom).toBeVisible();
  await backToRoom.click();
  await alice
    .getByRole("button", { name: "Add Files and Tools", exact: true })
    .click();
  await alice
    .getByRole("menuitem", { name: "Add to Workbench", exact: true })
    .click();
  await editor
    .getByLabel("Title", { exact: true })
    .fill("A shared woodland study");
  await editor
    .getByRole("combobox", { name: "Sharing Purpose", exact: true })
    .click();
  await alice
    .getByRole("option", { name: "Feedback Wanted", exact: true })
    .click();
  await editor.getByText("Upload File(s)", { exact: true }).click();
  const uploads = alice.getByRole("dialog", {
    name: "Upload File(s)",
    exact: true,
  });
  await uploads
    .locator('input[type="file"]')
    .setInputFiles(resolve("public/media/products/patchwork-component-inspector.webp"));
  await expect(
    uploads
      .locator(".upload-queue-row")
      .filter({ hasText: "patchwork-component-inspector.webp" })
      .getByText("Uploaded", { exact: true }),
  ).toBeVisible();
  await uploads.getByRole("button", { name: "Close Dialog", exact: true }).click();
  await expect(
    editor.getByText("patchwork-component-inspector.webp uploaded", { exact: true }),
  ).toBeVisible();
  await editor
    .getByRole("button", { name: "Add to Workbench", exact: true })
    .click();
  await expect(alice.locator(".alloy-image-canvas img")).toBeVisible();
  const artifactURL = alice.url();
  await bob.goto(artifactURL);
  const image = bob.locator(".alloy-image-canvas img");
  await expect(image).toBeVisible();
  await image.click({ position: { x: 160, y: 110 } });
  await bob
    .getByLabel("Observation", { exact: true })
    .fill("A real point comment, attached to this image version.");
  await bob
    .getByRole("button", { name: "Add an Observation", exact: true })
    .click();
  await expect(
    bob.getByText("A real point comment, attached to this image version.", {
      exact: true,
    }),
  ).toBeVisible();
  // The observation never lands in the room's message composer.
  await bob
    .locator(".alloy-worktable")
    .getByRole("button", { name: "Back to Room", exact: true })
    .click();
  await expect(
    bob.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("");
  await bob.goto(artifactURL);
  await expect(image).toBeVisible();
  await expect(
    alice.getByText("A real point comment, attached to this image version.", {
      exact: true,
    }),
  ).toBeVisible();
  await alice.getByRole("button", { name: "Zoom In", exact: true }).click();
  await expect(alice.getByText("125%", { exact: true })).toBeVisible();
  await alice.getByRole("button", { name: "Zoom Out", exact: true }).click();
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
  // The message composer belongs to the room page, which the contribution replaces.
  await zoomPage.goto(roomURL);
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
  await backToRoom.click();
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
    .getByRole("button", { name: "Conversation Tools", exact: true })
    .click();
  await alice
    .getByRole("menuitem", { name: "Room Settings", exact: true })
    .click();
  await alice
    .getByRole("button", { name: "Room Permissions", exact: true })
    .click();
  await alice
    .getByRole("group", { name: "Deny Access Entirely", exact: true })
    .getByLabel("Member", { exact: true })
    .check();
  await alice
    .getByRole("button", { name: "Save Room Permissions", exact: true })
    .click();
  await expect(bob.getByRole("alert").first()).toBeVisible();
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
