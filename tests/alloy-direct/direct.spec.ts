import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const api = "http://localhost:4319/api", control = "http://localhost:4320", headers = { "X-Foundry-App": "alloy" };
type Fixture = { isolated: boolean; marker: string; dm: string; group: string; amity: string; hub: string; room: string; project: string; support: string; directInvitation: string; contextInvitationIds: string[]; directIds: string[]; contextIds: string[]; users: { id: string; name: string; handle: string }[] };
async function fixture(context: BrowserContext): Promise<Fixture> {
  const response = await context.request.post(`${control}/qa-direct-fixture`);
  expect(response.ok(), await response.text()).toBe(true);
  const data = await response.json(); expect(data.isolated).toBe(true); return data;
}
async function login(context: BrowserContext, handle = "alice_alloy") {
  const fixtures = await (await context.request.get(`${control}/fixture`)).json(), user = fixtures.users.find((value: { handle: string }) => value.handle === handle);
  expect(fixtures.isolated).toBe(true); expect(user).toBeTruthy();
  await context.request.post(`${control}/reset-auth`, { data: { handle } });
  const session = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  const result = await context.request.post(`${api}/auth/login`, { headers: { ...headers, "X-CSRF-Token": session.csrfToken }, data: { email: user.email, password: user.password } });
  expect(result.status(), await result.text()).toBe(200);
  const current = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  if (current.account?.onboardingRequired) {
    let state = await (await context.request.get(`${api}/workspace/onboarding`, { headers })).json();
    for (const [step, fields] of [["goals", { goals: ["learn"] }], ["profile", { profile: { headline: "", bio: "", disciplines: [], visibility: "members" } }], ["finish", {}]] as const) {
      const saved = await context.request.put(`${api}/workspace/onboarding`, { headers: { ...headers, "X-CSRF-Token": current.csrfToken }, data: { revision: state.revision, requestId: crypto.randomUUID(), action: "continue", step, ...fields } });
      expect(saved.ok(), await saved.text()).toBe(true); state = await saved.json();
    }
  }
  return user;
}
async function read(context: BrowserContext, path: string) {
  const response = await context.request.get(`${api}/alloy${path}`, { headers }); expect(response.ok(), await response.text()).toBe(true); return response.json();
}
async function post(context: BrowserContext, path: string, data: object) {
  const { csrfToken } = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  const response = await context.request.post(`${api}/alloy${path}`, { headers: { ...headers, "X-CSRF-Token": csrfToken }, data }); expect(response.ok(), await response.text()).toBe(true); return response.json();
}
const directList = (page: Page) => page.locator(".alloy-conversation-list");
async function screenshot(page: Page, name: string) { await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true }); }
async function expectOnlyDirect(page: Page, data: Fixture) {
  await expect(directList(page).locator("a[href]").first()).toBeVisible();
  const hrefs = await directList(page).locator("a[href]").evaluateAll(nodes => nodes.map(node => node.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) expect(data.contextIds.some(id => href === `/alloy/messages/${id}`)).toBe(false);
}

test("real six-context list, selected context and search stay direct before pagination", async ({ context }) => {
  const data = await fixture(context); await login(context);
  const all: string[] = []; let expectedDirectUnread = 0;
  let after: string | undefined;
  do {
    const page = await read(context, `/navigation?${new URLSearchParams({ scope: "direct", ...(after ? { after } : {}) })}`);
    expect(page.conversations.length).toBeLessThanOrEqual(50); all.push(...page.conversations.map((row: { id: string }) => row.id)); expectedDirectUnread += page.conversations.reduce((sum: number, row: { unread: number }) => sum + row.unread, 0); after = page.next;
  } while (after);
  expect(new Set(all).size).toBe(all.length); expect(new Set(all)).toEqual(new Set(data.directIds));
  const invitations = await read(context, "/navigation?scope=invitations");
  expect(invitations.conversationRequests.map((row: { id: string }) => row.id)).toEqual([data.directInvitation]);
  const activity = await read(context, "/activity");
  expect(activity.conversationRequests.map((row: { id: string }) => row.id)).toEqual(expect.arrayContaining([data.directInvitation, ...data.contextInvitationIds]));
  for (const id of data.contextIds) {
    const selected = await read(context, `/navigation?scope=direct&conversationId=${encodeURIComponent(id)}`);
    expect(selected.conversations.some((row: { id: string }) => row.id === id)).toBe(false);
    expect((await read(context, `/conversations/${id}/summary`)).id).toBe(id);
  }
  const found: string[] = []; after = undefined;
  do {
    const page = await read(context, `/search?${new URLSearchParams({ q: data.marker, scope: "messages", ...(after ? { after } : {}) })}`);
    for (const row of [...page.conversations, ...page.messages, ...page.artifacts]) expect(data.contextIds).not.toContain(row.conversationId || row.id);
    expect(page.communities).toEqual([]); expect(page.people).toEqual([]);
    found.push(...page.messages.map((row: { id: string }) => row.id)); after = page.next;
  } while (after);
  expect(found.length).toBeGreaterThan(50); expect(new Set(found).size).toBe(found.length);
  const broad = await read(context, `/search?q=${data.marker}`);
  expect(broad.messages.some((row: { conversationId: string }) => data.contextIds.includes(row.conversationId))).toBe(true);
  expect(broad.communities.some((row: { id: string }) => row.id === data.hub)).toBe(true);
  const summary = await read(context, "/summary"); expect(summary.directUnread).toBe(expectedDirectUnread); expect(summary.unread).toBeGreaterThanOrEqual(summary.directUnread);
});

test("desktop and narrow Direct Messages labels, paging, refresh and Back/Forward preserve identity", async ({ page, context }) => {
  const data = await fixture(context); await login(context);
  await page.goto("/alloy/messages");
  await expect(page.getByRole("heading", { name: "Direct Messages", level: 1, exact: true })).toBeVisible();
  await expect(page.locator('.alloy-workspace-nav a[href="/alloy/messages"]')).toContainText("Direct Messages");
  await expect(page.locator('.alloy-workspace-nav a[href="/alloy/messages"]')).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#alloy-sidebar-people")).toContainText(`${data.marker} Direct Invitation`);
  await expect(page.locator("#alloy-sidebar-people")).not.toContainText(`${data.marker} Context Invitation`);
  await expectOnlyDirect(page, data); await screenshot(page, "direct-messages-desktop");
  await page.getByRole("button", { name: "Load More Direct Messages", exact: true }).click();
  await expect(page.getByRole("button", { name: "Load More Direct Messages", exact: true })).toHaveCount(0);
  await expect(directList(page).locator("a[href]")).toHaveCount(data.directIds.length);
  await expect(directList(page).locator(`a[href="/alloy/messages/${data.group}"]`)).toBeVisible();
  await expect(directList(page).locator(`a[href="/alloy/messages/${data.amity}"]`)).toBeVisible();
  await expectOnlyDirect(page, data);
  await page.getByRole("link", { name: "Search Direct Messages", exact: true }).click();
  await expect(page).toHaveURL("/alloy/search?scope=messages");
  await expect(page.getByRole("heading", { name: "Search Direct Messages", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Search Direct Messages", exact: true }).fill(data.marker);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`q=${data.marker}`));
  await expect(page.locator(".alloy-search-results")).toBeVisible();
  const messages = page.locator(".alloy-search-results section").filter({ has: page.getByRole("heading", { name: "Messages", exact: true }) });
  await expect(messages.getByText(`${data.marker} direct message 54`, { exact: true })).toBeVisible();
  await expect(page.getByText(`${data.marker} Hub-only message 0`, { exact: true })).toHaveCount(0);
  let releasePage!: () => void, pageStarted!: () => void;
  const heldPage = new Promise<void>(resolve => { releasePage = resolve; }), pendingPage = new Promise<void>(resolve => { pageStarted = resolve; });
  await page.route(url => url.pathname === "/api/alloy/search" && url.searchParams.get("after") === "1", async route => {
    pageStarted(); await heldPage;
    try { await route.continue(); } catch (error) { if (!route.request().failure()) throw error; }
  });
  await page.getByRole("button", { name: "More Results", exact: true }).click();
  await pendingPage;
  const reconciled = page.waitForResponse(response => new URL(response.url()).pathname === "/api/alloy/reconcile"), summary = page.waitForResponse(response => new URL(response.url()).pathname === "/api/alloy/summary");
  try {
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await (await reconciled).finished(); await (await summary).finished();
  } finally { releasePage(); }
  await expect(messages.getByText(`${data.marker} direct message 0`, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "More Results", exact: true })).toHaveCount(0);
  await screenshot(page, "direct-search-desktop");
  await page.setViewportSize({ width: 390, height: 844 }); await screenshot(page, "direct-search-mobile");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload(); await expect(page.getByRole("heading", { name: "Search Direct Messages", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Search Direct Messages", exact: true })).toHaveValue(data.marker);
  await page.goBack(); await expect(page).toHaveURL("/alloy/search?scope=messages");
  await page.goForward(); await expect(page.getByRole("textbox", { name: "Search Direct Messages", exact: true })).toHaveValue(data.marker);
  await page.goto("/alloy/messages"); await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Direct Messages", level: 1, exact: true })).toBeVisible();
  await expect(page.locator(".alloy-context-path")).toContainText("Direct Messages");
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await expect(page.locator('.alloy-workspace-nav a[href="/alloy/messages"]')).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click(); await expect(page.getByRole("button", { name: "Navigation", exact: true })).toBeFocused();
  await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  expect(await page.getByRole("button", { name: "Navigation", exact: true }).evaluate(node => getComputedStyle(node).outlineStyle)).not.toBe("none");
  await screenshot(page, "direct-messages-mobile"); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("authorized contextual deep links remain outside the direct list and live Hub messages do not change its badge/order", async ({ browser, page, context }) => {
  const data = await fixture(context); await login(context);
  for (const id of data.contextIds) {
    await page.goto(`/alloy/messages/${id}`); await expect(page.locator("#alloy-main")).toContainText(id === data.room ? "welcome-mat" : id === data.project ? "Recruitment Context" : "Purchase Support");
    expect(await page.locator(`#alloy-sidebar-people a[href="/alloy/messages/${id}"]`).count()).toBe(0);
  }
  await page.goto("/alloy/messages"); await expectOnlyDirect(page, data);
  const beforeOrder = await directList(page).locator("a[href]").evaluateAll(nodes => nodes.map(node => node.getAttribute("href")));
  const nav = page.locator('.alloy-workspace-nav a[href="/alloy/messages"]'); const beforeBadge = await nav.locator(".alloy-sidebar-unread").textContent();
  const before = await read(context, "/summary");
  const hubs = await read(context, "/navigation?scope=hubs"), beforeHubUnread = hubs.communities.find((hub: { id: string }) => hub.id === data.hub)?.unread || 0;
  await page.evaluate(() => {
    const state = window as Window & { directQaLiveEvents: number }; state.directQaLiveEvents = 0;
    window.addEventListener("foundry-data-mutated", event => { if ((event as CustomEvent<{ path?: string }>).detail?.path === "/notifications/live") state.directQaLiveEvents++; });
  });
  const sender = await browser.newContext(); await login(sender, "bob_alloy");
  const sent = await post(sender, `/conversations/${data.room}/messages`, { clientId: crypto.randomUUID(), body: `${data.marker} live Hub-only ${crypto.randomUUID()}`, mediaIds: [] });
  await expect.poll(async () => (await read(context, "/summary")).unread).toBe(before.unread + 1);
  await expect.poll(() => page.evaluate(() => (window as Window & { directQaLiveEvents: number }).directQaLiveEvents)).toBeGreaterThan(0);
  await expect(page.locator(`#alloy-sidebar-people a[href="/alloy/messages/${data.room}"]`)).toHaveCount(0);
  expect(await directList(page).locator("a[href]").evaluateAll(nodes => nodes.map(node => node.getAttribute("href")))).toEqual(beforeOrder);
  expect(await nav.locator(".alloy-sidebar-unread").textContent()).toBe(beforeBadge);
  expect((await read(context, "/summary")).directUnread).toBe(before.directUnread);
  await page.getByRole("button", { name: "Switch Hub", exact: true }).click();
  await expect(page.getByRole("menuitem").filter({ hasText: `${data.marker} Hub` }).locator(".alloy-hub-unread")).toHaveAttribute("aria-label", `${beforeHubUnread + 1} Unread`);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expectOnlyDirect(page, data); expect(await nav.locator(".alloy-sidebar-unread").textContent()).toBe(beforeBadge);
  await sender.close(); expect(sent.id).toBeTruthy();
});

test("People actions and New Conversation remain explicit while account replacement clears prior private identities", async ({ browser, page, context }) => {
  const data = await fixture(context); await login(context);
  const preparation = await browser.newContext(); await login(preparation, "casey_alloy"); await preparation.close();
  await page.goto("/alloy/people"); await expect(page.getByRole("heading", { name: "People", exact: true })).toBeVisible();
  await expect(page.locator(".alloy-people-page").getByRole("link", { name: "Message Bob Chen", exact: true })).toHaveAttribute("href", `/alloy/messages/${data.dm}`);
  await page.locator(".alloy-people-page").getByRole("link", { name: "Message Bob Chen", exact: true }).click(); await expect(page).toHaveURL(`/alloy/messages/${data.dm}`);
  await page.goto("/alloy/messages"); await page.getByRole("link", { name: "New Conversation", exact: true }).first().click();
  await expect(page).toHaveURL("/alloy/messages/new"); await expect(page.getByRole("link", { name: "Back to Direct Messages", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Select Recipients", exact: true })).toBeDisabled();
  await page.goto("/alloy/settings/account"); await page.getByRole("button", { name: "Sign Out", exact: true }).click();
  await page.getByRole("link", { name: "Sign In to Alloy", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign In to Alloy", exact: true })).toBeVisible();
  const credentials = await (await context.request.get(`${control}/fixture`)).json(), casey = credentials.users.find((user: { handle: string }) => user.handle === "casey_alloy");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(casey.email); await page.getByLabel("Password", { exact: true }).fill(casey.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.locator('.alloy-workspace-nav a[href="/alloy/messages"]')).toBeVisible();
  await page.locator('.alloy-workspace-nav a[href="/alloy/messages"]').click();
  await expect(page.getByRole("heading", { name: "Direct Messages", level: 1, exact: true })).toBeVisible();
  await expect(directList(page).locator(`a[href="/alloy/messages/${data.dm}"]`)).toHaveCount(0);
  await expect(directList(page).locator(`a[href="/alloy/messages/${data.amity}"]`)).toHaveCount(0);
  const forbidden = await context.request.get(`${api}/alloy/conversations/${data.dm}/summary`, { headers }); expect([403, 404]).toContain(forbidden.status());
});

test("pending, failed, retried-empty and no-match direct views use truthful distinct presentation", async ({ page, context }) => {
  await fixture(context); await login(context);
  let mode: "failed" | "empty" = "failed", release!: () => void, started!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const pending = new Promise<void>(resolve => { started = resolve; });
  await page.route(url => url.pathname === "/api/alloy/summary", async route => {
    const response = await route.fetch(); const value = await response.json(); await route.fulfill({ response, json: { ...value, directUnread: 0 } });
  });
  await page.route(url => url.pathname === "/api/alloy/navigation" && url.searchParams.get("scope") === "direct", async route => {
    started();
    await held;
    await route.fulfill(mode === "failed" ? { status: 500, json: { error: { code: "STORAGE", message: "Isolated direct inbox read failed." } } } : { json: { conversations: [], communities: [] } });
  });
  await page.goto("/alloy/messages");
  await pending;
  await expect(page.getByRole("heading", { name: "No Direct Messages Yet", exact: true })).toHaveCount(0);
  release(); await expect(page.getByRole("alert").filter({ hasText: "Isolated direct inbox read failed." }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "No Direct Messages Yet", exact: true })).toHaveCount(0);
  mode = "empty"; await page.getByRole("button", { name: "Retry", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Direct Messages", level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No Direct Messages Yet", exact: true })).toBeVisible();
  await screenshot(page, "direct-messages-empty");
  await page.getByRole("link", { name: "Search Direct Messages", exact: true }).click();
  await page.getByRole("textbox", { name: "Search Direct Messages", exact: true }).fill("nonexistent-direct-fixture-result");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No Matches Yet", exact: true })).toBeVisible();
});
