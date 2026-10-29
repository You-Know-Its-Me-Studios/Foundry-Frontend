import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

// Browser-only contract fixture. Every API request is intercepted; no database,
// production account, email, or payment provider is contacted by this suite.
async function fixture(page: Page) {
  const person = {
    id: "alloy-test-person",
    name: "Isolated Test Member",
    handle: "isolated-test",
    avatar: "",
    moderator: false,
    blockedIds: [],
    notifications: { messages: true, recruitment: true, updates: true },
    onboardingComplete: true,
  };
  const peer = {
    id: "alloy-test-peer",
    name: "Fixture Collaborator",
    handle: "fixture-collaborator",
  };
  const permissions = {
    read: true,
    send: true,
    call: false,
    manageRooms: true,
    manageMembers: true,
    manageInvites: true,
    manageMessages: true,
    owner: true,
  };
  const conversation = {
    id: "alloy-test-room",
    kind: "group",
    subject: "Browser test worktable",
    participantIds: [person.id, peer.id],
    ownerId: person.id,
    readAt: {},
    permissions,
    unread: 1,
    lastMessage: "Ready to review the checklist.",
    updatedAt: "2026-10-28T12:00:00.000Z",
  };
  const messages = [
    {
      id: "alloy-test-message",
      conversationId: conversation.id,
      senderId: peer.id,
      body: "Ready to review the checklist.",
      mediaIds: [],
      createdAt: "2026-10-28T12:00:00.000Z",
    } as Record<string, unknown>,
  ];
  const artifact = {
    id: "alloy-test-artifact",
    conversationId: conversation.id,
    ownerId: person.id,
    title: "Review checklist",
    kind: "code",
    intent: "feedback",
    latestVersion: 1,
    createdAt: "2026-10-28T12:00:00.000Z",
  };
  const versions = [
    {
      id: "alloy-test-version",
      artifactId: artifact.id,
      version: 1,
      authorId: person.id,
      createdAt: "2026-10-28T12:00:00.000Z",
      notes: "A small test-only artifact for browser verification.",
      text: "function readyToReview(work) {\n  return work.hasContext && work.hasVersion;\n}\n",
    },
  ];
  const annotations: Record<string, unknown>[] = [];
  let draft = { body: "", mediaIds: [] as string[], revision: 0 };
  const view = {
    schemaVersion: 6,
    revision: 0,
    profiles: [person, peer],
    projects: [],
    roles: [],
    applications: [],
    expressionsOfInterest: [],
    savedSearches: [],
    invitations: [],
    offers: [],
    memberships: [],
    updates: [],
    milestones: [],
    saved: [],
    follows: [],
    notifications: [
      {
        id: "alloy-notification",
        profileId: person.id,
        title: "Fixture conversation update",
        body: "A private test notification.",
        href: `/alloy/messages/${conversation.id}`,
        read: false,
        createdAt: "2026-10-28T12:00:00.000Z",
      },
    ],
    media: [],
    reports: [],
    blockedPeople: [],
    session: { profileId: person.id },
    config: { latency: 0, failNext: null },
  };
  const home = () => ({
    profileId: person.id,
    conversations: [conversation],
    communities: [],
    requests: [],
    conversationRequests: [],
    profiles: [person, peer],
    invites: [],
    templates: [
      { id: "community", name: "Community" },
      { id: "project", name: "Project" },
      { id: "studio", name: "Studio" },
    ],
    cursor: 0,
    capabilities: { calls: false, advancedPreviews: false },
    messageNotificationsEnabled: true,
    preferences: {
      revision: 0,
      appearance: {
        theme: "graphite",
        accent: "gold",
        textSize: "standard",
        density: "comfortable",
        reducedMotion: false,
      },
      notifications: { messages: true, mentions: true, communities: {} },
    },
    joinedCommunities: [],
  });
  const requests: { path: string; method: string; body?: unknown }[] = [];
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname.replace(/^\/api/, ""),
      method = req.method(),
      body = req.postDataJSON();
    requests.push({ path, method, body });
    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
        headers: {
          "Access-Control-Allow-Origin": "http://127.0.0.1:4183",
          "Access-Control-Allow-Credentials": "true",
        },
      });
    if (method === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "http://127.0.0.1:4183",
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Headers": "Content-Type,X-CSRF-Token",
          "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
        },
      });
    if (path === "/auth/session")
      return json({
        profileId: person.id,
        csrfToken: "isolated-test-csrf",
        account: {
          email: "isolated@example.test",
          emailVerified: true,
          hasPassword: true,
          providers: [],
          emailNotifications: false,
        },
      });
    if (path === "/view") return json(view);
    if (path === "/workspace/summary")
      return json({
        profileId: person.id,
        areas: [],
        ownedProjectIds: [],
        stores: [],
        attention: [],
        counts: {
          projects: 0,
          resources: 0,
          sessions: 0,
          feedback: 0,
          submissions: 0,
          orders: 0,
        },
      });
    if (path === "/notifications/read") return json({ updated: true });
    if (path === "/auth/policy-notices") return json([]);
    if (path === "/alloy/home") return json(home());
    if (path === `/alloy/conversations/${conversation.id}`)
      return json({
        conversation,
        messages,
        artifacts: [artifact],
        requests: [],
        pins: [],
        members: [person, peer],
        presence: [],
        call: { available: false },
        nextBefore: null,
      });
    if (path === `/alloy/conversations/${conversation.id}/actions`) {
      if (body?.action === "read") conversation.unread = 0;
      return json({ updated: true });
    }
    if (path === `/alloy/conversations/${conversation.id}/draft`) {
      if (method === "PUT") draft = { ...body, revision: draft.revision + 1 };
      return json(draft);
    }
    if (path === `/alloy/conversations/${conversation.id}/messages`) {
      if (method === "POST") {
        const message = {
          ...body,
          id: `alloy-test-message-${messages.length}`,
          conversationId: conversation.id,
          senderId: person.id,
          createdAt: new Date().toISOString(),
        };
        messages.push(message);
        return json(message, 201);
      }
      return json({ messages, nextBefore: null });
    }
    if (path === `/alloy/artifacts/${artifact.id}`)
      return json({ artifact, versions, annotations, media: [] });
    if (path === `/alloy/artifacts/${artifact.id}/annotations`) {
      const annotation = {
        ...body,
        id: `alloy-test-annotation-${annotations.length}`,
        artifactId: artifact.id,
        conversationId: conversation.id,
        authorId: person.id,
        createdAt: new Date().toISOString(),
      };
      annotations.push(annotation);
      return json(annotation, 201);
    }
    return json(
      {
        error: {
          code: "NOT_FOUND",
          message: `No isolated test handler for ${method} ${path}.`,
        },
      },
      404,
    );
  });
  return { requests };
}
test("standalone conversation preserves draft across shared work and sends through the native API", async ({
  page,
}) => {
  const state = await fixture(page),
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/alloy/messages/alloy-test-room");
  await expect(page).toHaveURL(/\/alloy\/messages\/alloy-test-room$/);
  await expect(
    page.getByRole("heading", { name: "Browser test worktable", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".navigation-rail")).toHaveCount(0);
  await expect(page.locator(".site-footer")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("A draft that stays with my conversation.");
  await expect(page.getByText("Draft synced", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Review checklist", exact: false })
    .click();
  await expect(page.locator(".alloy-worktable")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("A draft that stays with my conversation.");
  await page.getByRole("button", { name: "Comment on line 2" }).click();
  await page
    .getByLabel("Leave feedback", { exact: true })
    .fill("The condition is clear in this version.");
  await page.getByRole("button", { name: "Post feedback" }).click();
  await expect(
    page.getByText("The condition is clear in this version.", { exact: true }),
  ).toBeVisible();
  await mkdir("artifacts/alloy", { recursive: true });
  await page.screenshot({
    path: "artifacts/alloy/worktable-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Close shared work" }).click();
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("A draft that stays with my conversation.");
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("A draft that stays with my conversation.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page
      .locator(".alloy-message-text")
      .filter({ hasText: "A draft that stays with my conversation." }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("");
  expect(
    state.requests.filter(
      (r) => r.method === "POST" && r.path.endsWith("/messages"),
    ),
  ).toHaveLength(1);
  expect(errors).toEqual([]);
});
test("mobile worktable wraps and the composer stays reachable", async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/alloy/messages/alloy-test-room?artifact=alloy-test-artifact",
  );
  await expect(page.locator(".alloy-worktable")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .scrollIntoViewIfNeeded();
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Mobile draft");
  await page.screenshot({
    path: "artifacts/alloy/worktable-mobile.png",
    fullPage: true,
  });
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toBeVisible();
});
test("Foundry navigation opens Alloy in a new tab below News without a duplicate workspace inbox", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/workspace/notifications");
  const nav = page.getByRole("navigation", { name: "Main Navigation" });
  const alloy = nav.getByRole("link", { name: /Alloy, opens in a new tab/ });
  await expect(alloy).toHaveAttribute("target", "_blank");
  await expect(alloy).toHaveAttribute("rel", "noopener noreferrer");
  await expect(alloy).toHaveAttribute("href", "/alloy");
  const texts = await nav.locator("a").allTextContents();
  expect(texts.findIndex((text) => text.startsWith("Alloy"))).toBe(
    texts.findIndex((text) => text === "News") + 1,
  );
  await expect(
    page
      .getByRole("navigation", { name: "Workspace", exact: true })
      .getByRole("link", { name: "Messages", exact: true }),
  ).toHaveCount(0);
});

test("a canonical conversation notification opens a secure new tab after its async read", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/workspace/notifications");
  const pendingPopup = page.waitForEvent("popup");
  await page
    .getByRole("button", {
      name: "Fixture conversation update (opens in a new tab)",
      exact: true,
    })
    .click();
  const popup = await pendingPopup;
  await expect(popup).toHaveURL(/\/alloy\/messages\/alloy-test-room$/);
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  expect(await popup.evaluate(() => document.referrer)).toBe("");
  await expect(page).toHaveURL(/\/workspace\/notifications$/);
  await popup.close();
});
