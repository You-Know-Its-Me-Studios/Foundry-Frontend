import { test, expect, type Page } from "@playwright/test";
import { login, fixture, read, post, capture, control } from "./helpers";

async function choose(page: Page, name: string, value: string) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

test("Hub reference compositions, real settings mutations and contextual drawers", async ({
  page,
  context
}) => {
  test.setTimeout(180_000);
  const data = await fixture(context);
  await login(context);
  const baseline = await read(context, `/communities/${data.hub}`);
  if (baseline.community.name !== "Moss & Mechanics")
    await post(context, `/communities/${data.hub}/actions`, {
      action: "update",
      name: "Moss & Mechanics"
    });
  const previous = baseline.community.roles.find(
    (role: { name: string }) => role.name === "Reviewer updated"
  );
  if (previous)
    await post(context, `/communities/${data.hub}/roles`, { ...previous, name: "Reviewer" });
  const settings = `/alloy/communities/${data.hub}/settings`;
  await page.goto("/alloy/communities");
  await expect(page.locator(".alloy-hub-card")).toHaveCount(6);
  await capture(page, "07-Explore-Hubs.png");
  await page.getByRole("textbox", { name: "Search Hubs", exact: true }).fill("Moss");
  await page.getByRole("textbox", { name: "Search Hubs", exact: true }).press("Enter");
  await expect(page.locator(".alloy-hub-card")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".alloy-hub-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear Hub Search" }).click();
  await expect(page.locator(".alloy-hub-card")).toHaveCount(6);

  await page.goto("/alloy/communities/new");
  await page.getByRole("button", { name: /^Team/ }).click();
  await page.getByRole("textbox", { name: /^Name/ }).fill("Moss & Mechanics");
  const purpose = page.getByRole("combobox", { name: "Purpose", exact: true });
  await purpose.click();
  const option = page.getByRole("option").filter({ hasNotText: "Select a Purpose" }).first();
  await option.click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: /^Invite Only/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: /^Unlisted/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Review your Hub", exact: true })).toBeVisible();
  await expect(page.locator(".alloy-space-review-channels li")).toHaveCount(4);
  await capture(page, "08-Create-a-Hub.png");

  await page.goto(settings);
  await expect(page.getByRole("heading", { name: "Appearance", exact: true })).toBeVisible();
  await capture(page, "25-Hub-Settings.png");

  await page.goto(`${settings}/members`);
  await expect(page.getByRole("heading", { name: "Members", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Member Actions: Imani Chen", exact: true }).click();
  await page.getByRole("menuitem", { name: "Edit Roles", exact: true }).click();
  await capture(page, "26-Hub-Members.png");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".alloy-hub-member-role-editor")).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search Members", exact: true }).fill("Imani");
  await page.getByRole("searchbox", { name: "Search Members", exact: true }).press("Enter");
  await expect(page.locator(".alloy-hub-member-list > .alloy-hub-member-row")).toHaveCount(1);
  await expect(page.locator(".alloy-hub-member-list")).toContainText("Imani Chen");
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search Members", exact: true })).toHaveValue(
    "Imani"
  );
  await expect(page.locator(".alloy-hub-member-list > .alloy-hub-member-row")).toHaveCount(1);
  await page
    .getByRole("searchbox", { name: "Search Members", exact: true })
    .fill("No controlled member result");
  await page.getByRole("searchbox", { name: "Search Members", exact: true }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "No Members Match This Search", exact: true })
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox", { name: "Search Members", exact: true })).toHaveValue(
    "Imani"
  );
  await page.getByRole("button", { name: "Clear Member Search", exact: true }).click();
  await expect(page.locator(".alloy-hub-member-list > .alloy-hub-member-row")).toHaveCount(5);

  await page.goto(`${settings}/roles`);
  await page.getByRole("button", { name: "Reviewer", exact: true }).click();
  await capture(page, "27-Hub-Roles.png");

  await page.goto(`${settings}/invitations?create=invitation`);
  await expect(page.getByRole("dialog", { name: "Create Invitation", exact: true })).toBeVisible();
  await capture(page, "28-Hub-Invitations.png");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Create Invitation", exact: true })).toHaveCount(0);

  await page.goto(`${settings}/rooms?create=room`);
  await page.getByRole("textbox", { name: "Room Name", exact: true }).fill("save-testing");
  await choose(page, "Send Access", "Selected Roles");
  await page
    .getByRole("group", { name: "Send Roles", exact: true })
    .getByRole("checkbox", { name: "Reviewer", exact: true })
    .check();
  await capture(page, "29-Room-Management.png");
  await page.getByRole("button", { name: "Close Create a Room", exact: true }).click();
  await page.getByRole("button", { name: "Create a Room", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Room Name", exact: true })).toHaveValue(
    "save-testing"
  );
  await expect(
    page
      .getByRole("group", { name: "Send Roles", exact: true })
      .getByRole("checkbox", { name: "Reviewer", exact: true })
  ).toBeChecked();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.goto(`${settings}/ownership`);
  await choose(
    page,
    "New Owner",
    `Imani Chen (@${data.users.find((user: { name: string }) => user.name === "Imani Chen").handle})`
  );
  await page.getByRole("button", { name: "Review Transfer", exact: true }).click();
  await capture(page, "30-Transfer-Ownership.png");
  await page.getByRole("button", { name: "Change Member", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "New Owner", exact: true })).toBeEnabled();
  expect((await read(context, `/communities/${data.hub}`)).community.ownerId).toBe(
    data.users[0].id
  );

  await page.goto(`/alloy/invites/${data.invite}`);
  await expect(page.getByRole("heading", { name: /You’re invited to/ })).toBeVisible();
  await capture(page, "31-Accept-Hub-Invitation.png");
  await expect(page.locator(".alloy-hub-invite")).toContainText("Read Rooms");
  await expect(page.locator(".alloy-hub-invite")).toContainText("Send Messages");

  await page.goto(settings);
  const name = page.getByRole("textbox", { name: /^Hub Name/ });
  const initialAppearance = (await read(context, `/communities/${data.hub}`)).community;
  const originalName = await name.elementHandle();
  await name.fill("Moss & Mechanics updated");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".alloy-hub-edit .alloy-form-feedback")).toContainText(
    "Hub changes saved"
  );
  expect(await originalName!.evaluate(node => node.isConnected)).toBe(true);
  await expect(page.getByRole("button", { name: "Save Changes", exact: true })).toBeEnabled();
  const appearanceRead = (url: URL) =>
    url.pathname === `/api/alloy/communities/${data.hub}` &&
    url.searchParams.get("section") === "appearance";
  const network = await context.newCDPSession(page);
  await network.send("Network.enable");
  await network.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 1500,
    downloadThroughput: -1,
    uploadThroughput: -1
  });
  let refreshed = false;
  const refreshRead = page.waitForRequest(request => appearanceRead(new URL(request.url())));
  const refreshResponse = page
    .waitForResponse(response => appearanceRead(new URL(response.url())))
    .then(() => {
      refreshed = true;
    });
  try {
    await post(context, `/communities/${data.hub}/actions`, {
      action: "update",
      name: "Moss & Mechanics updated"
    });
    await refreshRead;
    await expect(page.locator(".alloy-hub-edit .alloy-form-feedback")).toContainText(
      "Hub changes saved"
    );
    expect(await originalName!.evaluate(node => node.isConnected)).toBe(true);
    await expect(name).toHaveValue("Moss & Mechanics updated");
    expect(refreshed).toBe(false);
  } finally {
    await network.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1
    });
    await network.detach();
  }
  await refreshResponse;
  await expect
    .poll(async () => (await read(context, `/communities/${data.hub}`)).community.name)
    .toBe("Moss & Mechanics updated");
  expect((await read(context, `/communities/${data.hub}`)).community.accent).toBe(
    initialAppearance.accent
  );
  await name.fill("Moss & Mechanics");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect
    .poll(async () => (await read(context, `/communities/${data.hub}`)).community.name)
    .toBe("Moss & Mechanics");

  await page.goto(`${settings}/roles`);
  await page.getByRole("button", { name: "Reviewer", exact: true }).click();
  const roleName = page.getByRole("textbox", { name: "Role Name", exact: true });
  await roleName.fill("Reviewer updated");
  await page.getByRole("button", { name: "Save Role", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reviewer updated", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await roleName.fill("Reviewer");
  await page.getByRole("button", { name: "Save Role", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reviewer", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.goto(`${settings}/invitations`);
  await page.getByRole("button", { name: "Create Invitation", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Create Invitation", exact: true })
    .getByRole("button", { name: "Create Invitation", exact: true })
    .click();
  await expect(page.getByRole("textbox", { name: "Invitation Link", exact: true })).toHaveValue(
    /\/alloy\/invites\//
  );
  await page.getByRole("button", { name: "Done", exact: true }).click();

  for (const width of [390, 768, 1024, 1440, 1920]) {
    expect((await context.request.post(`${control}/qa-reset-limits`)).ok()).toBe(true);
    await page.setViewportSize({ width, height: 992 });
    for (const path of [
      "/alloy/communities",
      settings,
      `${settings}/members`,
      `${settings}/roles`,
      `${settings}/rooms?create=room`,
      `/alloy/invites/${data.invite}`
    ]) {
      await page.goto(path);
      await expect(page.locator(".alloy-layout")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${path} overflow at ${width}`
      ).toBeLessThanOrEqual(width);
    }
  }
});

test("Hub creation, requests, Room permissions, failed saves and ownership review use real services", async ({
  page,
  context,
  browser
}) => {
  test.setTimeout(180_000);
  const data = await fixture(context);
  await login(context, "bob");
  await page.goto("/alloy/communities/new");
  await page.getByRole("button", { name: /^Community/ }).click();
  const hubName = `Functional Hub ${Date.now()}`;
  await page.getByRole("textbox", { name: /^Name/ }).fill(hubName);
  await page.getByRole("combobox", { name: "Purpose", exact: true }).click();
  await page.getByRole("option").filter({ hasNotText: "Select a Purpose" }).first().click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: /^Request to Join/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: /^Unlisted/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const creation = page.waitForResponse(
    response =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/alloy/communities"
  );
  await page.getByRole("button", { name: "Create Hub", exact: true }).click();
  const created = await (await creation).json();
  await expect(page).toHaveURL(/\/alloy\/messages\//);
  const settings = `/alloy/communities/${created.id}/settings`;
  const readHub = await read(context, `/communities/${created.id}?section=rooms`);
  expect(readHub.rooms.map((room: { subject: string }) => room.subject)).toEqual(
    expect.arrayContaining(["welcome-mat", "open-floor", "show-and-tell", "help"])
  );
  await page.goto(settings);
  const name = page.getByRole("textbox", { name: /^Hub Name/ });
  await page.route(
    url => url.pathname === `/api/alloy/communities/${created.id}/actions`,
    route =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({
              error: { code: "UNAVAILABLE", message: "Controlled Hub save failure" }
            })
          })
        : route.continue()
  );
  await name.fill(`${hubName} retained`);
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Controlled Hub save failure");
  await expect(name).toHaveValue(`${hubName} retained`);
  expect((await read(context, `/communities/${created.id}`)).community.name).toBe(hubName);
  await page.unrouteAll({ behavior: "wait" });
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect
    .poll(async () => (await read(context, `/communities/${created.id}`)).community.name)
    .toBe(`${hubName} retained`);

  const requester = await browser.newContext({ baseURL: "http://localhost:5179" });
  await login(requester, "alex");
  const joined = await post(requester, `/communities/${created.id}/actions`, { action: "join" });
  expect(joined.requested).toBe(true);
  await page.goto(`${settings}/members`);
  const request = page.locator(".alloy-hub-member-requests");
  await expect(request).toContainText("Alex Morgan");
  await request.getByRole("button", { name: "Approve", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await read(context, `/communities/${created.id}`)).members.find(
          (member: { profileId: string }) =>
            member.profileId ===
            data.users.find((user: { name: string }) => user.name === "Alex Morgan").id
        )?.state
    )
    .toBe("active");
  const declined = await browser.newContext({ baseURL: "http://localhost:5179" });
  await login(declined, "casey");
  expect(
    (await post(declined, `/communities/${created.id}/actions`, { action: "join" })).requested
  ).toBe(true);
  await page.reload();
  await expect(page.locator(".alloy-hub-member-requests")).toContainText("Imani Chen");
  await page
    .locator(".alloy-hub-member-requests")
    .getByRole("button", { name: "Decline", exact: true })
    .click();
  await expect
    .poll(async () => (await read(declined, `/communities/${created.id}`)).requested)
    .toBe(false);

  await page.goto(`${settings}/rooms?create=room`);
  await page.getByRole("textbox", { name: "Room Name", exact: true }).fill("controlled-room");
  await choose(page, "Send Access", "Selected Roles");
  await page
    .getByRole("group", { name: "Send Roles", exact: true })
    .getByRole("checkbox", { name: "Member", exact: true })
    .check();
  await page.getByRole("switch", { name: /Allow Amity AI/ }).check();
  const roomCreation = page.waitForResponse(
    response =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === `/api/alloy/communities/${created.id}/rooms`
  );
  await page.getByRole("button", { name: "Create Room", exact: true }).click();
  const room = await (await roomCreation).json();
  expect(room.roomPermissions?.send || room.permissions?.send).toEqual(["member"]);
  expect(room.amityEnabled).toBe(true);
  await expect(page).toHaveURL(`/alloy/messages/${room.id}`);

  await page.goto(`${settings}/ownership`);
  const newOwner = data.users.find((user: { name: string }) => user.name === "Alex Morgan");
  await choose(page, "New Owner", `${newOwner.name} (@${newOwner.handle})`);
  await page.getByRole("button", { name: "Review Transfer", exact: true }).click();
  expect((await read(context, `/communities/${created.id}`)).community.ownerId).not.toBe(
    newOwner.id
  );
  await expect(
    page.getByRole("region", { name: "Confirm Ownership Transfer", exact: true })
  ).toContainText(newOwner.name);
  await page.getByRole("button", { name: "Transfer Ownership", exact: true }).click();
  await expect
    .poll(async () => (await read(requester, `/communities/${created.id}`)).community.ownerId)
    .toBe(newOwner.id);
  expect((await read(context, `/communities/${created.id}`)).permissions.owner).toBe(false);
  const invitation = await post(requester, `/communities/${created.id}/invites`, {
    expiresInHours: 24,
    maxUses: 1,
    roleIds: ["member"]
  });
  const invitationPage = await declined.newPage();
  await invitationPage.goto(`/alloy/invites/${invitation.token}`);
  await expect(invitationPage.locator(".alloy-hub-invite")).toContainText("Read Rooms");
  await invitationPage.getByRole("button", { name: "Join Hub", exact: true }).click();
  await expect(invitationPage).toHaveURL(`/alloy/communities/${created.id}`);
  expect((await read(declined, `/communities/${created.id}`)).joined).toBe(true);
  await declined.close();
  await requester.close();
});
