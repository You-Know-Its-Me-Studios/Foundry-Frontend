import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { defaultTerms } from "../../src/domain/validation";
const api = "http://localhost:3001/api";
let serial = 0;
async function user(request: APIRequestContext) {
  const handle = `ux${Date.now()}${++serial}`,
    email = handle + "@example.test";
  let session = await (await request.get(api + "/auth/session")).json();
  const registered = await request.post(api + "/auth/register", {
    headers: { "X-CSRF-Token": session.csrfToken },
    data: {
      name: "UX Test Member " + handle.slice(-6),
      handle,
      email,
      password: "A sufficiently long browser-test password 2026",
      intent: "both",
    },
  });
  expect(registered.status()).toBe(201);
  const profile = (await registered.json()).profile;
  session = await (await request.get(api + "/auth/session")).json();
  const mail = await (await request.get("http://localhost:3002")).json();
  const row = mail.findLast((m: any) => m.to === email);
  const token = new URL(row.href, "http://localhost:5174").searchParams.get(
    "token",
  );
  expect(
    (
      await request.post(api + "/auth/verify", {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: { token },
      })
    ).ok(),
  ).toBeTruthy();
  return { profile, csrf: session.csrfToken };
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
    completed:
      "The core planner and its data model are implemented and tested.",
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
  await page.route(api + "/view", async (route) => {
    const response = await route.fetch();
    const view = await response.json();
    await route.fulfill({
      response,
      json: { ...view, projects: [], roles: [] },
    });
  });
  await page.route(api + "/catalog/projects", (route) =>
    route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 6 } }),
  );
  await page.goto("/projects");
  await expect(
    page.getByRole("heading", { name: "No Public Projects Yet" }),
  ).toBeVisible();
  await expect(page.getByText("Sample projects · Local preview")).toHaveCount(
    0,
  );
  await page.goto("/people");
  await expect(page.getByText("Fictional contributor profiles")).toHaveCount(0);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Prepare Your First Collaboration" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Explore Learning" }),
  ).toBeVisible();
  for (const width of [375, 768, 1280, 1440]) await screen(page, "home", width);
});
test("Learning starts with the material, practice objectives precede criteria, and templates carry into recruitment", async ({
  page,
}) => {
  const actor = await user(page.request);
  await project(page.request, actor.csrf, "UX Screening Project");
  const questions = [1, 2, 3].map((n) => ({
    id: crypto.randomUUID(),
    question: `How would you review change ${n}?`,
    rationale: "It reveals how the person approaches review.",
    evidence: "Request a reviewed change and its test results.",
    strongAnswer: "Explains the failure modes and checks performed.",
    followUp: "Which edge cases would you test next?",
    qualification: "required",
  }));
  const rubric = [1, 2].map((n) => ({
    id: crypto.randomUUID(),
    label: `Review Criterion ${n}`,
    weight: 1,
    guidance: "Evaluate the specific evidence and reasoning.",
  }));
  const template = await send(
    page.request,
    actor.csrf,
    "/community/resources",
    {
      title: "UX Screening Template",
      summary:
        "A complete test template for evaluating a scoped implementation.",
      kind: "screening",
      format: "template",
      access: "free",
      contents: ["Questions", "Criteria"],
      questions,
      rubric,
    },
  );
  await send(
    page.request,
    actor.csrf,
    `/community/resources/${template.id}/actions`,
    { action: "publish" },
  );
  await page.goto(`/learning/${template.id}`);
  await expect(
    page.getByRole("heading", { name: "Contents", exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveTitle("UX Screening Template | Foundry");
  await page.getByRole("link", { name: "Use in Recruitment" }).click();
  await expect(page.getByLabel("Use a Screening Template")).toHaveValue(
    template.id,
  );
  await expect(
    page.getByLabel("Question", { exact: true }).first(),
  ).toHaveValue(questions[0].question);
  await screen(page, "screening-editor");
  const brief = await send(page.request, actor.csrf, "/community/resources", {
    title: "UX Practice Brief",
    summary: "An isolated practical brief for testing the learning layout.",
    kind: "practice",
    format: "exercise",
    access: "free",
    contents: ["Task", "Review"],
    objectives: [
      "Create a usable settings view.",
      "Check the main keyboard interactions.",
    ],
    constraints: "Use the existing visual system.",
    deliverables: "A working interface and a short explanation of its review.",
    rubric,
  });
  await send(
    page.request,
    actor.csrf,
    `/community/resources/${brief.id}/actions`,
    { action: "publish" },
  );
  await page.goto(`/learning/${brief.id}`);
  await expect(
    page.getByRole("heading", { name: "Evaluation Rubric", exact: true }),
  ).toBeVisible();
  const order = await page.locator(".resource-body h2").allTextContents();
  expect(order.indexOf("Objectives")).toBeLessThan(
    order.indexOf("Evaluation Rubric"),
  );
  await screen(page, "practice-brief", 768);
  await page.goto("/how-it-works");
  await expect(
    page.getByRole("heading", { name: "For Project Creators", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "For Contributors", exact: true }),
  ).toBeVisible();
  await screen(page, "how-it-works", 375);
});
test("live recruitment still creates membership and two-way conversations", async ({
  page,
  browser,
}) => {
  const owner = await user(page.request),
    p = await project(page.request, owner.csrf, "UX Recruitment Project");
  await send(page.request, owner.csrf, `/projects/${p.id}/publish`, {});
  const ownerView = await (await page.request.get(api + "/view")).json(),
    role = ownerView.roles.find((r: any) => r.projectId === p.id);
  const contributorContext = await browser.newContext(),
    contributor = await contributorContext.newPage();
  const member = await user(contributor.request);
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
    .getByLabel("Why This Role?", { exact: true })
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
  const joined = await (await contributor.request.get(api + "/view")).json();
  expect(
    joined.memberships.some(
      (m: any) => m.projectId === p.id && m.profileId === member.profile.id,
    ),
  ).toBe(true);
  expect(
    joined.notifications.some((n: any) => n.recipientId === member.profile.id),
  ).toBe(true);
  const alloyHome = await (await contributor.request.get(api + "/alloy/home")).json();
  const thread = alloyHome.conversations.find((c: any) => c.projectId === p.id);
  expect(thread.participantIds).toEqual(
    expect.arrayContaining([member.profile.id]),
  );
  const sent = await send(
    contributor.request,
    member.csrf,
    `/alloy/conversations/${thread.id}/messages`,
    {
      clientId: crypto.randomUUID(),
      body: "The first deliverable is ready for an interface review.",
      mediaIds: [],
    },
  );
  const conversation = await (
    await page.request.get(api + `/alloy/conversations/${thread.id}`)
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
test("new live roles stay blank, incomplete drafts survive reload, and publication requirements navigate", async ({
  page,
  request,
}) => {
  await user(page.request);
  await page.goto("/projects/new?step=6");
  await page
    .getByLabel("Project Name", { exact: true })
    .fill("UX Resumable Private Draft");
  await page
    .getByRole("button", { name: "Save Private Draft", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Add Open Role", exact: true })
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
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Draft saved");
  const draftUrl = page.url();
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Commitment Format" }),
  ).toHaveValue("unspecified");
  await page.getByRole("button", { name: /^7 Publish$/ }).click();
  await expect(
    page.getByRole("button", { name: "Publish Project", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: /A public evidence artifact/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Evidence", exact: true }),
  ).toBeFocused();
  await expect(page.locator(".editor-steps button")).toHaveCount(7);
  await page.goto(draftUrl);
  await screen(page, "blank-role");
});
test("project creation, publication and public discovery use explicit role terms", async ({
  page,
  request,
}) => {
  const actor = await user(page.request);
  const p = await project(
    page.request,
    actor.csrf,
    "UX Publication Project " + actor.profile.handle,
  );
  await page.goto(`/projects/${p.id}/edit?step=7`);
  await expect(page.getByText("Required details are complete.")).toBeVisible();
  await page
    .getByRole("button", { name: "Publish Project", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/projects/${p.id}$`));
  await expect(
    page.getByRole("heading", { name: p.name, exact: true }),
  ).toBeVisible();
  await page.goto("/projects?search=" + encodeURIComponent(p.name));
  await expect(page.locator(".project-card")).toContainText(p.name);
  await screen(page, "published-project-results");
});
test("mobile navigation, filter dialog, chips, history, reset and focus", async ({
  page,
  request,
}) => {
  await user(page.request);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/workspace/settings?tab=preferences");
  await page.getByRole("button", { name: "Open Navigation", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Main Navigation", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close Navigation", exact: true }).click();
  const workspaceToggle = page.locator('button[aria-controls="workspace-navigation-links"]');
  await workspaceToggle.click();
  await expect(page.getByRole("navigation", { name: "Workspace", exact: true }).getByRole("link", { name: "Profile & Account", exact: true })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(workspaceToggle).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Preferences", exact: true }),
  ).toBeVisible();
  await screen(page, "settings", 375);
  await page.goto("/projects");
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await toggle.click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("group", { name: "Project Categories", exact: true })
    .locator("summary")
    .click();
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
  request,
}) => {
  const actor = await user(page.request);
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
  await page.getByLabel("Timezone", { exact: true }).fill("America/New_York");
  await page.getByLabel("Start Time", { exact: true }).fill("22:00");
  await page.getByLabel("End Time", { exact: true }).fill("06:00");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("saved");
  await page.reload();
  await expect(page.getByLabel("Start Time", { exact: true })).toHaveValue(
    "22:00",
  );
  await expect(page.getByLabel("Timezone", { exact: true })).toHaveValue(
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
test("matching alerts keep search context, account redirects, billing and analytics show availability", async ({
  page,
  request,
}) => {
  await user(page.request);
  await page.goto("/people?disciplines=Programming");
  await page.getByRole("link", { name: "Create a Matching Alert" }).click();
  await expect(page.getByLabel("Saved Search Query")).toHaveCount(0);
  await expect(page.getByLabel("Visibility")).toHaveCount(0);
  await expect(page.getByText("Programming", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Activate Alert" }),
  ).toBeDisabled();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/people\?disciplines=Programming$/);
  await page.goto("/workspace/settings?tab=account");
  await expect(page).toHaveURL(/\/workspace\/account$/);
  await expect(
    page.getByRole("link", { name: "Switch Persona or Reset Data" }),
  ).toHaveCount(0);
  await page.goto("/workspace/analytics");
  await expect(
    page.getByRole("heading", { name: "Included With Foundry Plus" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry", exact: true }),
  ).toHaveCount(0);
  await screen(page, "analytics");
  await page.goto("/workspace/billing");
  await expect(
    page.getByRole("button", { name: "Checkout Unavailable" }).first(),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Review Credit Pack" }),
  ).toHaveCount(0);
});
test("task forms use currencies, named price inputs and contextual agreement sources", async ({
  page,
  request,
}) => {
  await user(page.request);
  await page.goto("/workspace/editor/campaigns/new");
  await expect(
    page.getByRole("heading", { name: "Promote a Listing" }),
  ).toBeVisible();
  await page.getByLabel("Budget (USD)", { exact: true }).fill("12.50");
  await expect(page.getByLabel("Budget (Cents)")).toHaveCount(0);
  await screen(page, "promotion");
  await page.goto("/workspace/editor/engagements/new");
  await expect(
    page.getByRole("heading", { name: "Agree the Work First", exact: true }),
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
  request,
}) => {
  const actor = await user(page.request);
  await page.goto(`/people/${actor.profile.id}`);
  await expect(
    page.getByRole("link", { name: "Selected Portfolio", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Working Availability", { exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveTitle(`${actor.profile.name} | Foundry`);
  await page.goto(`/portfolio/${actor.profile.id}`);
  await expect(
    page.getByRole("heading", { name: "Portfolio Not Published" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View Foundry Profile" }),
  ).toHaveAttribute("href", `/people/${actor.profile.id}`);
  await screen(page, "empty-portfolio", 375);
});
