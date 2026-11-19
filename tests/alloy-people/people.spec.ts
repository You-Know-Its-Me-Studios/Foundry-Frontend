import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const api = "http://localhost:4319/api",
  headers = { "X-Foundry-App": "alloy" };
async function auth(context: BrowserContext) {
  const fixture = await (await context.request.get("http://localhost:4320/fixture")).json();
  expect(fixture.isolated).toBe(true);
  await context.request.post("http://localhost:4320/reset-auth", {
    data: { handle: "alice_alloy" }
  });
  const csrf = (await (await context.request.get(`${api}/auth/session`, { headers })).json())
    .csrfToken;
  const login = await context.request.post(`${api}/auth/login`, {
    headers: { ...headers, "X-CSRF-Token": csrf },
    data: { email: "alice@alloy.test", password: "Alloy browser test password 2026!" }
  });
  expect(login.status(), await login.text()).toBe(200);
  const session = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  if (session.account?.onboardingRequired) {
    let state = await (
      await context.request.get(`${api}/workspace/onboarding`, { headers })
    ).json();
    for (const [step, fields] of [
      ["goals", { goals: ["learn"] }],
      ["profile", { profile: { headline: "", bio: "", disciplines: [], visibility: "members" } }],
      ["finish", {}]
    ] as const) {
      const saved = await context.request.put(`${api}/workspace/onboarding`, {
        headers: { ...headers, "X-CSRF-Token": session.csrfToken },
        data: {
          revision: state.revision,
          requestId: crypto.randomUUID(),
          action: "continue",
          step,
          ...fields
        }
      });
      expect(saved.ok(), await saved.text()).toBe(true);
      state = await saved.json();
    }
    expect(state.complete).toBe(true);
  }
  return fixture;
}
async function post(context: BrowserContext, path: string, data: object) {
  const csrf = (await (await context.request.get(`${api}/auth/session`, { headers })).json())
    .csrfToken;
  const response = await context.request.post(`${api}/alloy${path}`, {
    headers: { ...headers, "X-CSRF-Token": csrf },
    data
  });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
}
const directory = (page: Page) => page.locator(".alloy-people-page");
const search = (page: Page) =>
  page.getByRole("searchbox", { name: "Search people by name or handle" });
async function searchFor(page: Page, query: string) {
  await search(page).fill(query);
  await page.getByRole("button", { name: "Search", exact: true }).click();
}

test("real initial directory, name/handle search, no results and responsive keyboard navigation", async ({
  page,
  context
}) => {
  await auth(context);
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route("**/api/alloy/people?directory=1*", async route => {
    const response = await route.fetch();
    await waiting;
    await route.fulfill({ response });
  });
  await page.goto("/alloy/people");
  await expect(directory(page).getByText("Loading people…", { exact: true })).toBeVisible();
  expect(await directory(page).getByText("No People Available").count()).toBe(0);
  release();
  await expect(directory(page).getByRole("link", { name: "Bob Chen", exact: true })).toBeVisible();
  await expect(
    directory(page).getByRole("link", { name: "Casey Park", exact: true })
  ).toBeVisible();
  await expect(page.locator('.alloy-workspace-nav a[href="/alloy/people"]')).toHaveAttribute(
    "aria-current",
    "page"
  );
  await expect(directory(page).getByRole("heading", { name: "People", level: 1 })).toBeVisible();
  await expect(directory(page).getByText("AI assistant · Private chat")).toBeVisible();
  await expect(directory(page).locator('input[type="checkbox"], textarea')).toHaveCount(0);
  await capture(page, "directory-desktop");
  await search(page).focus();
  expect(
    await page
      .locator(".alloy-directory-search-field")
      .evaluate(e => getComputedStyle(e).outlineStyle)
  ).not.toBe("none");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Search", exact: true })).toBeFocused();
  const outline = await page
    .getByRole("button", { name: "Search", exact: true })
    .evaluate(e => getComputedStyle(e).outlineStyle);
  expect(outline).not.toBe("none");
  await searchFor(page, "bob_alloy");
  await expect(directory(page).getByRole("link", { name: "Bob Chen", exact: true })).toBeVisible();
  await expect(directory(page).getByRole("link", { name: "Casey Park", exact: true })).toHaveCount(
    0
  );
  await capture(page, "directory-search-results");
  await searchFor(page, "nobody-matches-this-query");
  await expect(directory(page).getByRole("heading", { name: "No Matching People" })).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(
    directory(page).getByRole("button", { name: "Open Chat with Amity AI" })
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "directory-mobile");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(
    directory(page).getByRole("button", { name: "Open Chat with Amity AI" })
  ).toBeVisible();
});

test("explicit user actions reuse a DM or select a new recipient without sending or checkbox navigation", async ({
  page,
  context
}) => {
  const fixture = await auth(context),
    bob = fixture.users.find((u: { handle: string }) => u.handle === "bob_alloy"),
    casey = fixture.users.find((u: { handle: string }) => u.handle === "casey_alloy");
  const existing = await post(context, "/conversations", {
    kind: "dm",
    participantIds: [bob.id],
    clientId: crypto.randomUUID()
  });
  let sends = 0;
  page.on("request", request => {
    if (
      request.method() === "POST" &&
      /\/alloy\/(?:direct-messages|conversations)$/.test(new URL(request.url()).pathname)
    )
      sends++;
  });
  await page.goto("/alloy/people");
  await expect(directory(page).getByRole("link", { name: "Message Bob Chen" })).toHaveAttribute(
    "href",
    `/alloy/messages/${existing.id}`
  );
  await expect(
    directory(page).getByRole("link", { name: "Bob Chen", exact: true })
  ).toHaveAttribute("href", `/people/${bob.id}`);
  await directory(page).getByRole("link", { name: "Message Casey Park" }).click();
  await expect(page).toHaveURL(`/alloy/messages/new?to=${casey.id}`);
  await expect(page.getByRole("heading", { name: "New Conversation", exact: true })).toBeVisible();
  const checkbox = page.locator("label").filter({ hasText: "Casey Park" }).getByRole("checkbox");
  await expect(checkbox).toBeChecked();
  await checkbox.uncheck();
  await expect(page).toHaveURL(`/alloy/messages/new?to=${casey.id}`);
  await expect(page.getByRole("button", { name: "Select Recipients", exact: true })).toBeDisabled();
  await checkbox.check();
  await expect(page.getByRole("textbox", { name: "Message Casey Park" })).toBeVisible();
  expect(sends).toBe(0);
  await page.getByRole("link", { name: "Back to Direct Messages", exact: true }).click();
  await page.getByRole("link", { name: "New Conversation", exact: true }).first().click();
  await expect(page).toHaveURL("/alloy/messages/new");
  expect(sends).toBe(0);
});

test("Amity opens only explicitly, retains private history and supports its existing deep link", async ({
  page,
  context
}) => {
  await auth(context);
  const seeded = await (await context.request.post("http://localhost:4320/qa-amity-fixture")).json();
  expect(seeded.conversationId).toBeTruthy();
  let opens = 0,
    prompts = 0;
  page.on("request", request => {
    if (request.method() !== "POST") return;
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/amity/conversation")) opens++;
    if (/\/messages$/.test(path) || /\/amity\/requests/.test(path)) prompts++;
  });
  await page.goto("/alloy/people");
  const open = directory(page).getByRole("button", { name: "Open Chat with Amity AI" });
  await expect(open).toBeVisible();
  expect(opens).toBe(0);
  expect(prompts).toBe(0);
  await capture(page, "directory-amity-entry");
  await open.evaluate(button => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(page).toHaveURL(`/alloy/messages/${seeded.conversationId}`);
  await expect(
    page
      .getByText("Synthetic browser fixture response. No AI generation was performed.", {
        exact: true
      })
      .first()
  ).toBeVisible();
  expect(opens).toBe(1);
  expect(prompts).toBe(0);
  await page.goto("/alloy/messages/new?to=amity-ai");
  await expect(page).toHaveURL(`/alloy/messages/${seeded.conversationId}`);
  expect(prompts).toBe(0);
});

test("directory read failures retry, and successful empty results are distinct", async ({
  page,
  context
}) => {
  await auth(context);
  let failed = true;
  await page.route("**/api/alloy/people?directory=1*", route =>
    failed
      ? route.fulfill({
          status: 500,
          json: { error: { code: "STORAGE", message: "Directory is temporarily unavailable." } }
        })
      : route.continue()
  );
  await page.goto("/alloy/people");
  await expect(directory(page).getByRole("alert")).toContainText(
    "Directory is temporarily unavailable."
  );
  await expect(directory(page).getByRole("heading", { name: "No People Available" })).toHaveCount(
    0
  );
  failed = false;
  await directory(page).getByRole("button", { name: "Retry" }).click();
  await expect(directory(page).getByRole("link", { name: "Bob Chen", exact: true })).toBeVisible();
  await page.unroute("**/api/alloy/people?directory=1*");
  await page.route("**/api/alloy/people?directory=1*", route =>
    route.fulfill({ json: { people: [], bots: [] } })
  );
  await searchFor(page, "empty-fixture");
  await expect(directory(page).getByRole("heading", { name: "No Matching People" })).toBeVisible();
  await page.goto("/alloy/people");
  await expect(directory(page).getByRole("heading", { name: "No People Available" })).toBeVisible();
});

test("bounded page merging and superseded search responses respect the current query", async ({
  page,
  context
}) => {
  await auth(context);
  const names = Array.from({ length: 31 }, (_, n) => ({
    id: `fixture-person-${n}`,
    name: `Directory Person ${n}`,
    handle: `person_${n}`,
    kind: "user"
  }));
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route("**/api/alloy/people?directory=1*", async route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get("q") === "old-query") {
      await waiting;
      await route.fulfill({
        json: { people: [{ ...names[0], name: "Obsolete Result" }], bots: [] }
      });
      return;
    }
    if (params.get("q") === "current-query") {
      await route.fulfill({
        json: { people: [{ ...names[1], name: "Current Result" }], bots: [] }
      });
      return;
    }
    await route.fulfill({
      json: params.get("after")
        ? { people: [names[30]], bots: [] }
        : { people: names.slice(0, 30), bots: [], next: "1" }
    });
  });
  await page.goto("/alloy/people");
  await expect(directory(page).locator(".alloy-directory-row")).toHaveCount(30);
  await page.getByRole("button", { name: "Load More People", exact: true }).click();
  await expect(directory(page).locator(".alloy-directory-row")).toHaveCount(31);
  await expect(page.getByRole("button", { name: "Load More People", exact: true })).toHaveCount(0);
  await searchFor(page, "old-query");
  await expect(directory(page).getByText("Searching people…", { exact: true })).toBeVisible();
  await searchFor(page, "current-query");
  await expect(
    directory(page).getByRole("link", { name: "Current Result", exact: true })
  ).toBeVisible();
  release();
  await expect(
    directory(page).getByRole("link", { name: "Obsolete Result", exact: true })
  ).toHaveCount(0);
});
