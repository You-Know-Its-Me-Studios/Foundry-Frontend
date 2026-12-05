import { test, expect } from "@playwright/test";
import {
  api,
  control,
  headers,
  login,
  fixture,
  read,
  post,
  capture,
  reserveReadBudget
} from "./helpers";
import { mkdirSync } from "node:fs";

test("personal, direct, Room, anchors, request, Search and Amity reference states", async ({
  page,
  context
}) => {
  test.setTimeout(180000);
  const data = await fixture(context);
  await login(context);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/alloy");
  await expect(page.getByRole("heading", { name: "Home Base", exact: true })).toBeVisible();
  const shell = page.locator(".alloy-layout");
  await shell.evaluate(
    node => ((node as HTMLElement & { referenceMarker?: string }).referenceMarker = "persistent")
  );
  await capture(page, "01-Home-Base.png");
  await page.locator('.alloy-workspace-nav a[href="/alloy/messages"]').click();
  await expect(page.getByRole("heading", { name: "Direct Messages", level: 1 })).toBeVisible();
  expect(
    await shell.evaluate(
      node => (node as HTMLElement & { referenceMarker?: string }).referenceMarker
    )
  ).toBe("persistent");
  await capture(page, "02-Direct-Messages-Inbox.png");
  const direct = await read(context, "/navigation?scope=direct");
  expect(direct.conversations.some((row: { id: string }) => row.id === data.dm)).toBe(true);
  expect(direct.conversations.some((row: { id: string }) => row.id === data.room)).toBe(false);
  await page.goto(`/alloy/messages/${data.dm}`);
  // A direct conversation keeps the Direct Messages tree beside it.
  await expect(page.getByRole("navigation", { name: "Direct Messages", exact: true })).toBeVisible();
  await expect(page.getByRole("log", { name: "Message History" })).toContainText(
    "smallest example"
  );
  await capture(page, "03-Direct-Conversation.png");
  const before = (await read(context, `/conversations/${data.dm}`)).messages.length;
  await page.goto("/alloy/messages/new");
  await expect(page.getByRole("heading", { name: "New Conversation", level: 1 })).toBeVisible();
  const recipient = page.locator(".alloy-recipient-row").filter({ hasText: "Jules Chen" });
  await recipient.getByRole("checkbox").check();
  expect(new URL(page.url()).pathname).toBe("/alloy/messages/new");
  await capture(page, "04-New-Conversation.png");
  await page.getByRole("button", { name: "Open Conversation", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/alloy/messages/${data.dm}$`));
  expect((await read(context, `/conversations/${data.dm}`)).messages.length).toBe(before);
  await page.goto("/alloy/messages?tab=requests");
  await expect(page.locator(".alloy-dm-requests")).toContainText("Alex Morgan");
  await capture(page, "05-Direct-Message-Requests.png");
  await page.goto("/alloy/people");
  await expect(page.getByRole("heading", { name: "System Assistants" })).toBeVisible();
  await expect(page.locator(".alloy-directory-row")).toHaveCount(6);
  await capture(page, "06-People.png");
  await page.getByRole("searchbox", { name: "Search people by name or handle" }).fill("Jules");
  await page.getByRole("button", { name: "Search People", exact: true }).click();
  await expect(page.locator(".alloy-directory-row")).toHaveCount(1);
  await page.goBack();
  await expect(page.locator(".alloy-directory-row")).toHaveCount(6);
  await page.goto(`/alloy/messages/${data.room}?thread=${data.thread}`);
  await expect(page.locator(".alloy-thread-panel")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Reply in Thread", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message", exact: true })).toBeVisible();
  await capture(page, "10-Room-Discussion-and-Thread.png");
  const contentBefore = await page
    .locator(".alloy-conversation-workspace")
    .evaluate(node => node.getBoundingClientRect().width);
  await page.getByRole("button", { name: "Close Thread", exact: true }).click();
  await expect(page.locator(".alloy-thread-panel")).toHaveCount(0);
  expect(
    await page
      .locator(".alloy-conversation-workspace")
      .evaluate(node => node.getBoundingClientRect().width)
  ).toBe(contentBefore);
  // A room's Anchors open in its context rail; Anchors are added from the messages themselves.
  await page.getByRole("button", { name: "Anchors", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Anchors", exact: true })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await capture(page, "11-Room-Anchors.png");
  await page.goto(`/alloy/messages/${data.room}?panel=request&request=${data.request}`);
  await expect(
    page.getByRole("heading", { name: "Review save compatibility", level: 1 })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Contribution" })).toBeVisible();
  await capture(page, "12-Work-Request.png");
  await page.getByRole("link", { name: "Open Contribution" }).click();
  await expect(page.getByRole("heading", { name: "Working Reference", level: 1 })).toBeVisible();
  await expect(page.locator(".alloy-work-request-detail")).toHaveCount(0);
  await page.goto("/alloy/search?q=save%20compatibility&type=messages");
  await expect(page.locator(".alloy-search-message-row").first()).toBeVisible();
  await page.getByRole("heading", { name: "Search Alloy", level: 1, exact: true }).click();
  await capture(page, "20-Global-Search.png");
  await page.goto(`/alloy/messages/${data.amity}`);
  await expect(page.locator(".alloy-amity-conversation")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Direct Messages", exact: true })).toHaveCount(0);
  await capture(page, "32-Amity-AI-Conversation.png");
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await reserveReadBudget(context, 400);
    await context.request.post(`${control}/qa-reset-limits`);
    await page.setViewportSize({ width, height: 992 });
    for (const path of [
      "/alloy",
      "/alloy/messages",
      "/alloy/people",
      `/alloy/messages/${data.dm}`,
      `/alloy/messages/${data.room}?thread=${data.thread}`,
      `/alloy/messages/${data.room}?panel=request&request=${data.request}`,
      "/alloy/search?q=save&type=messages",
      `/alloy/messages/${data.amity}`
    ]) {
      await page.goto(path);
      await expect(page.locator(".alloy-layout")).toBeVisible();
      await expect(page.locator(".foundry-loader")).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${path} at ${width}`
      ).toBeLessThanOrEqual(width);
    }
    if (width === 390) {
      // The last page is the Amity AI conversation, whose tree is Alloy's Home navigation.
      await page.getByRole("button", { name: "Show Navigation", exact: true }).click();
      await expect(page.getByRole("navigation", { name: "Home", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Back to Amity AI", exact: true }).click();
      await expect(page.getByRole("button", { name: "Show Navigation", exact: true })).toBeFocused();
    }
  }
  expect(errors).toEqual([]);
});

test("direct/Room composers, message requests and contextual controls preserve operations", async ({
  page,
  context,
  browser
}) => {
  const data = await fixture(context);
  await login(context);
  await page.goto(`/alloy/messages/${data.room}?thread=${data.thread}`);
  const body = `Isolated thread reply ${crypto.randomUUID()}`;
  await page.getByRole("textbox", { name: "Reply in Thread", exact: true }).fill(body);
  await page.getByRole("button", { name: "Send Reply", exact: true }).click();
  await expect(page.locator(".alloy-thread-panel")).toContainText(body);
  await expect
    .poll(async () => {
      const detail = await read(context, `/conversations/${data.room}`);
      return detail.messages.find((row: { body: string }) => row.body === body)?.threadId;
    })
    .toBe(data.thread);
  const detail = await read(context, `/conversations/${data.room}`),
    message = detail.messages.find((row: { body: string }) => row.body === body);
  const { csrfToken } = await (
    await context.request.get(`${api}/auth/session`, { headers })
  ).json();
  const removed = await context.request.delete(`${api}/alloy/messages/${message.id}`, {
    headers: { ...headers, "X-CSRF-Token": csrfToken }
  });
  expect(removed.ok()).toBe(true);
  await page.getByRole("button", { name: "Close Thread", exact: true }).click();
  const root = page.locator(`#alloy-message-${data.thread}`);
  await root.hover();
  const reaction = root.getByRole("button", { name: /^(Like|Unlike)$/ }).first(),
    wasLiked = (await reaction.getAttribute("aria-label")) === "Unlike";
  await reaction.click();
  await expect(
    root.getByRole("button", { name: wasLiked ? "Like" : "Unlike", exact: true }).first()
  ).toBeVisible();
  await root
    .getByRole("button", { name: wasLiked ? "Like" : "Unlike", exact: true })
    .first()
    .click();
  await expect(
    root.getByRole("button", { name: wasLiked ? "Unlike" : "Like", exact: true }).first()
  ).toBeVisible();
  await page.goto(`/alloy/messages/${data.room}?panel=request&request=${data.request}`);
  await page.getByRole("button", { name: "Count Me In", exact: true }).click();
  await expect(page.getByRole("button", { name: "Step Back", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Step Back", exact: true }).click();
  await expect(page.getByRole("button", { name: "Count Me In", exact: true })).toBeVisible();
  const other = await browser.newContext();
  await login(other, "casey");
  const invitation = await post(other, "/conversations", {
    kind: "group",
    participantIds: [data.users[0].id],
    subject: `Isolated invitation ${Date.now()}`,
    clientId: crypto.randomUUID()
  });
  await page.goto("/alloy/messages?tab=requests");
  const request = page.locator(".alloy-dm-request").filter({ hasText: invitation.subject });
  await request.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(request).toHaveCount(0);
  expect(
    (await read(context, `/conversations/${invitation.id}`)).conversation.participantIds
  ).toContain(data.users[0].id);
  await other.close();
});
