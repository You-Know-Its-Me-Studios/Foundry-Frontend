import {
  test,
  expect,
  type Page,
  type Route,
  type APIRequestContext,
} from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { defaultTerms } from "../../src/domain/validation";
import { signUp } from "../ux/sign-up";
const api = "http://localhost:3001/api",
  // Backend tests/browser-server.ts serves the captured mail rows on 3002 and clears the isolated
  // database's rate limits on POST /begin-isolated-journey.
  mailbox = "http://localhost:3002";
let serial = 0;
async function user(page: Page) {
  const handle = `ux${Date.now()}${++serial}`,
    name = "UX Test Member " + handle.slice(-6);
  // Every scripted member signs up from the same loopback IP, past the hourly sign-up limit.
  expect((await page.request.post(`${mailbox}/begin-isolated-journey`)).ok()).toBe(true);
  const profile = await signUp(page, api, mailbox, {
    name,
    handle,
    email: handle + "@example.test",
    password: "A sufficiently long browser-test password 2026",
  });
  const session = await (await page.request.get(api + "/auth/session")).json();
  return { profile: { ...profile, name }, csrf: session.csrfToken as string };
}
async function send(
  request: APIRequestContext,
  csrf: string,
  path: string,
  data: unknown,
  method = "POST",
) {
  const r = await request.fetch(api + path, {
    method,
    headers: { "X-CSRF-Token": csrf },
    data,
  });
  expect(r.ok(), await r.text()).toBeTruthy();
  return r.status() === 204 ? undefined : r.json();
}
async function screen(page: Page, name: string, width = 1440) {
  await mkdir("artifacts/live-ux/local", { recursive: true });
  await page.locator("main").waitFor({ state: "visible" });
  await page.locator("h1").first().waitFor({ state: "visible" });
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: `artifacts/live-ux/local/${name}-${width}.png`,
    fullPage: true,
  });
}
const legal = {
  ...defaultTerms(),
  deliverables: "Deliver a reviewed settings interface.",
  hours: 6,
  weeklyCommitment: { min: 6, max: 10, flexible: false },
};
function projectInput(name: string) {
  return {
    name,
    category: "software",
    categories: ["web-apps"],
    tagline: "An implemented planning workspace ready for a contributor.",
    overview:
      "A small planning application with a working interface, a tested data model, and a clear next contribution. The next release needs accessible settings and review.",
    stage: "prototype",
    recruitment: "active",
    applicationAccess: "open-applications",
    recruitmentType: "fixed",
    funding: "self-funded",
    status: "draft",
    visibility: "public",
    stack: ["TypeScript"],
    platforms: "Web",
    cover: "",
    preview: "software",
    nextMilestone: legal.deliverables,
    aiTools: "AI-assisted code drafts",
    aiResponsibilities: "The owner reviews generated code and assigns tasks.",
    humanReview: "Changes are reviewed and tested before merging.",
    expectations: "Asynchronous progress notes.",
    evidence: [
      {
        id: crypto.randomUUID(),
        title: "Working Interface",
        kind: "implemented interface",
        description:
          "The implemented planning interface and its settings flow can be inspected.",
        visibility: "public",
        url: "https://example.test/preview",
      },
    ],
    terms: legal,
  };
}
const roleInput = {
  title: "Interface Contributor",
  discipline: "Programming",
  disciplines: ["Programming"],
  skills: ["TypeScript"],
  description: "Implement the accessible settings interface.",
  responsibilities: "Own the interface, tests, and review handover.",
  relationship: "scoped contributor",
  status: "open",
  compensation: {
    kinds: ["unpaid"],
    currency: "USD",
    negotiable: false,
    unpaidCredit: "Named project credit",
  },
  terms: legal,
  seats: 2,
  opportunities: [],
};
async function project(request: APIRequestContext, csrf: string, name: string) {
  return send(request, csrf, "/projects", {
    input: projectInput(name),
    roles: [roleInput],
  });
}
test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => void d.accept());
});
test("live catalogue language, home fallback and headings stay coherent", async ({
  page,
}) => {
  // Deterministic empty-catalogue presentation; all other cases use the real isolated API.
  const emptyCatalogue = async (route: Route) => {
    const response = await route.fetch();
    const view = await response.json();
    await route.fulfill({
      response,
      json: { ...view, projects: [], roles: [] },
    });
  };
  await page.route(api + "/view", emptyCatalogue);
  // The front page reads its recruiting projects and roles from its own route data.
  await page.route(
    (url) => url.href.startsWith(api + "/data/home?"),
    emptyCatalogue,
  );
  await page.route(api + "/catalog/projects", (route) =>
    route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 6 } }),
  );
  await page.goto("/projects");
  await expect(
    page.getByRole("heading", { name: "No Public Projects Yet" }),
  ).toBeVisible();
  await page.goto("/people");
  await page.goto("/");
  await expect(
    page.getByText(
      "No open roles yet. Post a project to list the first role here.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "On Foundry today", exact: true })
      .getByRole("link", { name: "Learning" }),
  ).toBeVisible();
  for (const width of [375, 768, 1280, 1440]) await screen(page, "home", width);
});
test("live recruitment still creates membership and two-way conversations", async ({
  page,
  browser,
}) => {
  const owner = await user(page),
    p = await project(page.request, owner.csrf, "UX Recruitment Project");
  await send(page.request, owner.csrf, `/projects/${p.id}/publish`, {});
  const ownerView = await (
      await page.request.get(api + `/data/project?targetId=${p.id}`)
    ).json(),
    role = ownerView.roles.find((r: any) => r.projectId === p.id);
  const contributorContext = await browser.newContext(),
    contributor = await contributorContext.newPage();
  const member = await user(contributor);
  await send(
    contributor.request,
    member.csrf,
    "/profiles/me",
    {
      portfolio: [
        {
          id: crypto.randomUUID(),
          title: "Settings Interface",
          description:
            "I implemented and tested the interface and its keyboard behavior.",
          url: "https://example.test/work",
        },
      ],
    },
    "PATCH",
  );
  await contributor.goto(
    `http://localhost:5174/projects/${p.id}/roles/${role.id}`,
  );
  await contributor
    .getByLabel("Your Written Approach", { exact: true })
    .fill(
      "I can implement the accessible settings and review the keyboard flow against the existing interface.",
    );
  await contributor
    .getByLabel("Working Availability", { exact: true })
    .fill("Six to ten hours each week with an asynchronous review.");
  await contributor.getByRole("button", { name: "Submit Application" }).click();
  await expect(contributor).toHaveURL(/workspace\/applications\//);
  const applicationPath = new URL(contributor.url()).pathname;
  await page.goto(applicationPath);
  await page.getByRole("button", { name: "Shortlist", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("shortlisted");
  await page.getByRole("button", { name: "Send Offer", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Send Offer", exact: true })
    .click();
  await expect(page).toHaveURL(/workspace\/offers\//);
  const offerPath = new URL(page.url()).pathname;
  await contributor.goto("http://localhost:5174" + offerPath);
  await contributor
    .getByRole("checkbox", { name: /I’ve reviewed revision 1/ })
    .check();
  await contributor
    .getByRole("button", { name: "Accept Revision 1", exact: true })
    .click();
  await expect(contributor.locator(".toast")).toContainText("Offer accepted");
  const joined = await (
    await contributor.request.get(api + `/data/project?targetId=${p.id}`)
  ).json();
  expect(
    joined.memberships.some(
      (m: any) => m.projectId === p.id && m.profileId === member.profile.id,
    ),
  ).toBe(true);
  const notices = await (
    await contributor.request.get(api + "/data/notifications")
  ).json();
  expect(
    notices.notifications.some((n: any) => n.recipientId === member.profile.id),
  ).toBe(true);
  // Opening the project conversation with the owner returns the one the accepted offer created.
  const thread = await send(contributor.request, member.csrf, "/conversations", {
    projectId: p.id,
    personId: owner.profile.id,
    roleId: role.id,
  });
  expect(thread.participantIds).toEqual(
    expect.arrayContaining([member.profile.id, owner.profile.id]),
  );
  const sent = await send(
    contributor.request,
    member.csrf,
    `/recruitment/conversations/${thread.id}/messages`,
    {
      clientId: crypto.randomUUID(),
      body: "The first deliverable is ready for an interface review.",
      mediaIds: [],
    },
  );
  const conversation = await (
    await page.request.get(api + `/recruitment/conversations/${thread.id}`)
  ).json();
  expect(conversation.messages).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: sent.id,
        body: "The first deliverable is ready for an interface review.",
      }),
    ]),
  );
  await contributor.goto(
    `http://localhost:5174/manage/${p.id}/work?tab=rolePlans`,
  );
  await expect(
    contributor.getByRole("link", {
      name: "Create Recruitment Plan",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    contributor.getByRole("link", { name: "View the Team", exact: true }),
  ).toBeVisible();
  await contributorContext.close();
});
test("new live roles stay blank, incomplete drafts survive reload, and publication requirements are listed", async ({
  page,
}) => {
  await user(page);
  await page.goto("/projects/new");
  await page
    .getByLabel("Project Name", { exact: true })
    .fill("UX Resumable Private Draft");
  await page
    .getByRole("radiogroup", { name: "Project Mode", exact: true })
    .getByRole("radio", { name: "Recruiting", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Add an Open Role", exact: true })
    .getByRole("button", { name: "Start From Blank", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Cash", exact: true }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "Programming", exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Commitment Format" }),
  ).toHaveValue("unspecified");
  await page.getByRole("button", { name: "Keep Private", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Draft saved");
  await expect(page).toHaveURL(/\/projects\/[^/]+\/edit$/);
  const draftUrl = page.url();
  await page.reload();
  // Roles that are already saved open folded.
  await page.locator(".project-role-card summary").click();
  await expect(
    page.getByRole("combobox", { name: "Commitment Format" }),
  ).toHaveValue("unspecified");
  await expect(
    page.getByRole("button", { name: "Publish & Open Recruiting", exact: true }),
  ).toBeDisabled();
  await expect(
    page
      .getByRole("list", { name: "Recruiting Readiness", exact: true })
      .getByRole("listitem")
      .filter({ hasText: "Evidence / Media" }),
  ).toHaveAttribute("data-complete", "false");
  await page.goto(draftUrl);
  await screen(page, "blank-role");
});
test("project creation, publication and public discovery use explicit role terms", async ({
  page,
}) => {
  const actor = await user(page);
  const p = await project(
    page.request,
    actor.csrf,
    "UX Publication Project " + actor.profile.handle,
  );
  await page.goto(`/projects/${p.id}/edit`);
  await expect(
    page.getByText("Ready to publish and recruit", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Publish & Open Recruiting", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/projects/${p.id}$`));
  await expect(
    page.getByRole("heading", { name: p.name, exact: true }),
  ).toBeVisible();
  await page.goto("/projects?search=" + encodeURIComponent(p.name));
  await expect(
    page.getByRole("list", { name: "Projects", exact: true }),
  ).toContainText(p.name);
  await screen(page, "published-project-results");
});
test("mobile navigation, filter dialog, chips, history, reset and focus", async ({
  page,
}) => {
  await user(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/workspace/settings?tab=preferences");
  const more = page
    .getByRole("navigation", { name: "Foundry tabs", exact: true })
    .getByRole("button", { name: "More", exact: true });
  const drawer = page.getByRole("dialog", { name: "More", exact: true });
  await more.click();
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: "Close More", exact: true }).click();
  await expect(drawer).toBeHidden();
  await more.click();
  await expect(
    drawer.getByRole("link", { name: "Profile & Privacy", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(more).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "Profile Visibility", exact: true }),
  ).toBeVisible();
  await screen(page, "settings", 375);
  await page.goto("/projects");
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await toggle.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: "Games", exact: true }).check();
  await dialog.getByRole("checkbox", { name: "Web Apps", exact: true }).check();
  await screen(page, "filters-dialog", 375);
  await dialog.getByRole("button", { name: "Show Results" }).click();
  await expect(toggle).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Remove Filter Games", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Remove Filter Games", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Remove Filter Games", exact: true })
    .click();
  await expect(page).not.toHaveURL(/games/);
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Remove Filter Games", exact: true }),
  ).toBeVisible();
  await toggle.click();
  await dialog.getByRole("button", { name: "Reset All", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await screen(page, "filter-results", 375);
});
test("local working times persist and discovery accepts a chosen window", async ({
  page,
}) => {
  const actor = await user(page);
  await send(
    page.request,
    actor.csrf,
    "/profiles/me",
    {
      visibility: "public",
      headline: "Availability Tester",
      bio: "An isolated collaborator testing local working times.",
      disciplines: ["Programming"],
    },
    "PATCH",
  );
  await page.goto("/workspace/settings?tab=availability");
  await page
    .getByRole("button", { name: "Add Working Hours", exact: true })
    .click();
  await page
    .getByLabel("Time Zone", { exact: true })
    .selectOption("America/New_York");
  await page.getByLabel("Start Time", { exact: true }).fill("22:00");
  await page.getByLabel("End Time", { exact: true }).fill("06:00");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("saved");
  await page.reload();
  await expect(page.getByLabel("Start Time", { exact: true })).toHaveValue(
    "22:00",
  );
  await expect(page.getByLabel("Time Zone", { exact: true })).toHaveValue(
    "America/New_York",
  );
  await screen(page, "availability");
  const matches = await send(page.request, actor.csrf, "/catalog/people", {
    search: actor.profile.name,
    overlap: "2",
    workingStart: "23:00",
    workingEnd: "03:00",
    workingTimezone: "America/New_York",
  });
  expect(matches.items.map((p: any) => p.id)).toContain(actor.profile.id);
});
test("analytics shows plan availability instead of a load error", async ({
  page,
}) => {
  await user(page);
  await page.goto("/workspace/analytics");
  await expect(
    page.getByRole("heading", { name: "Basic analytics", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry", exact: true }),
  ).toHaveCount(0);
  await screen(page, "analytics");
});
test("task forms use currencies, named price inputs and contextual agreement sources", async ({
  page,
}) => {
  await user(page);
  await page.goto("/workspace/editor/campaigns/new");
  await expect(
    page.getByRole("heading", { name: "Promote a Listing" }),
  ).toBeVisible();
  await expect(page.getByLabel("Budget (Cents)")).toHaveCount(0);
  await screen(page, "promotion");
  await page.goto("/workspace/editor/engagements/new");
  await expect(
    page.getByRole("heading", { name: "Agree on the Work First", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Agreement Source")).toHaveCount(0);
  await screen(page, "paid-work");
  await page.goto("/workspace/editor/sessions/new");
  await expect(
    page.getByRole("textbox", { name: "Price Per Place (USD)" }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Host a Session | Foundry");
  await screen(page, "session", 375);
});
test("empty portfolios avoid self-links and optional profile rows stay hidden", async ({
  page,
}) => {
  const actor = await user(page);
  await page.goto(`/people/${actor.profile.id}`);
  await expect(
    page.getByRole("link", { name: "Foundry Portfolio", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Working Availability", { exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveTitle(`${actor.profile.name} | Foundry`);
  // Without a published portfolio, the portfolio address resolves to the Foundry profile.
  await page.goto(`/portfolio/${actor.profile.id}`);
  await expect(page).toHaveURL(/\/people\/[^/]+$/);
  await expect(
    page.getByRole("heading", { name: actor.profile.name, exact: true, level: 1 }),
  ).toBeVisible();
  await screen(page, "empty-portfolio", 375);
});
