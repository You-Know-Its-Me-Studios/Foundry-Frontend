import { test, expect, type Page } from "@playwright/test";
import policies from "../src/content/policies.json";
const demo = "http://localhost:5178",
  api = "http://localhost:3001/api/showcase/domain";
const errors: string[] = [];
test.beforeAll(async ({ request }) => {
  const s = await (
    await request.get(api + "/auth/session", { headers: { Origin: demo } })
  ).json();
  const r = await request.post(api + "/preview/reset", {
    headers: { Origin: demo, "X-CSRF-Token": s.csrfToken },
    data: { confirm: true },
  });
  expect(r.ok()).toBe(true);
});
async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/discord/${name}-${width}.png`,
    fullPage: true,
  });
  await page.screenshot({
    path: `artifacts/discord/${name}-${width}-viewport.png`,
  });
}
async function enter(page: Page, persona: string) {
  await page.goto(`${demo}/sign-in?next=/workspace/account`);
  await page.locator(".persona-card").filter({ hasText: persona }).click();
  await expect(page).toHaveURL(demo + "/workspace/account");
}
async function account(page: Page) {
  const r = await page.request.get(api + "/discord/account");
  expect(r.ok()).toBe(true);
  return r.json();
}
async function connect(page: Page) {
  await page
    .getByRole("button", { name: "Connect Discord", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm Demo Connection" }).click();
  await page.getByLabel("Confirm the Demo Access Step").check();
  await page.getByRole("button", { name: "Save Acceptance" }).click();
  await expect.poll(async () => (await account(page)).actualAccess).toBe(true);
  await expect(
    page.locator(".discord-account").getByText("Assigned", { exact: true }),
  ).toBeVisible();
}
test("Discord demo: consent, screening, sharing, private reporting, suspension and recovery", async ({
  browser,
}) => {
  const ownerContext = await browser.newContext(),
    memberContext = await browser.newContext(),
    owner = await ownerContext.newPage(),
    member = await memberContext.newPage();
  for (const page of [owner, member])
    page.on("pageerror", (e) => errors.push(e.message));
  await enter(owner, "Project Owner");
  await capture(owner, "disconnected", 1440);
  await connect(owner);
  await capture(owner, "connected", 1440);
  await capture(owner, "connected", 375);
  const view = await (await owner.request.get(api + "/view")).json(),
    session = await (await owner.request.get(api + "/auth/session")).json();
  const role = view.roles.find(
    (r: any) =>
      r.status === "open" &&
      r.compensation.kinds.includes("cash") &&
      view.projects.some(
        (p: any) =>
          p.id === r.projectId &&
          p.ownerId === session.profileId &&
          p.recruitment === "active",
      ),
  );
  expect(role).toBeTruthy();
  await owner.goto(`${demo}/projects/${role.projectId}/roles/${role.id}`);
  await owner
    .getByRole("button", { name: "Share to Discord", exact: true })
    .click();
  await expect(
    owner.getByRole("link", { name: "View Demo Discussion" }),
  ).toBeVisible();
  await owner.getByRole("button", { name: "Update Discord Post" }).click();
  await capture(owner, "shared-role", 1440);
  const post = await owner
    .getByRole("link", { name: "View Demo Discussion" })
    .getAttribute("href");
  await owner.goto(post!);
  await expect(
    owner.getByRole("heading", { name: "Discord Listing Preview" }),
  ).toBeVisible();
  await capture(owner, "listing-card", 375);
  await owner.goto(demo + "/demo/controls");
  await owner
    .getByRole("button", { name: "Require Membership Screening", exact: true })
    .click();
  await expect
    .poll(async () => (await account(owner)).reason)
    .toBe("screening-pending");
  await owner.goto(demo + "/workspace/account");
  await expect(
    owner.getByText("Membership Screening Incomplete", { exact: true }),
  ).toBeVisible();
  await capture(owner, "screening-pending", 375);
  await owner.goto(demo + "/demo/controls");
  await owner
    .getByRole("button", { name: "Complete Membership Screening", exact: true })
    .click();
  await owner
    .getByRole("button", { name: "Simulate Outage", exact: true })
    .click();
  await owner.goto(demo + "/workspace/account");
  await expect(
    owner.getByText("Role Sync Failed", { exact: true }),
  ).toBeVisible();
  await capture(owner, "outage", 768);
  await owner.goto(demo + "/demo/controls");
  await owner
    .getByRole("button", { name: "Restore Availability", exact: true })
    .click();
  await expect.poll(async () => (await account(owner)).actualAccess).toBe(true);
  await enter(member, "Contributor");
  await connect(member);
  await member.getByRole("button", { name: "Report a Discord Issue" }).click();
  await member
    .getByLabel("Description", { exact: true })
    .fill(
      "Isolated browser verification of a voluntarily reported payment-diversion concern.",
    );
  await member.getByRole("button", { name: "Submit Private Report" }).click();
  await expect(
    member.getByRole("status").filter({ hasText: /Report .* saved privately/ }),
  ).toBeVisible();
  const forbidden = await member.request.get(api + "/discord/moderation");
  expect(forbidden.status()).toBe(403);
  await owner.goto(demo + "/moderation/discord");
  const report = owner
    .locator("article.panel")
    .filter({ hasText: "Isolated browser verification" });
  await expect(report).toBeVisible();
  await report
    .getByLabel("Reported Discord User ID", { exact: true })
    .fill("demo_avery");
  await report.getByLabel("Outcome", { exact: true }).selectOption("suspend");
  await report
    .getByLabel("Review Reason", { exact: true })
    .fill(
      "Isolated test review: restrict commercial access pending a staff decision.",
    );
  await report.getByRole("button", { name: "Save Reviewed Decision" }).click();
  await expect(report.getByText("Suspended", { exact: true })).toBeVisible();
  await capture(owner, "moderation", 1440);
  await capture(owner, "moderation", 375);
  await member.reload();
  await expect(
    member.getByText("Commercial Access Suspended", { exact: true }),
  ).toBeVisible();
  await capture(member, "suspended", 375);
  await member
    .getByRole("button", { name: "Disconnect Discord", exact: true })
    .click();
  await member
    .getByRole("dialog")
    .getByRole("button", { name: "Disconnect Discord", exact: true })
    .click();
  await expect(
    member.getByRole("button", { name: "Connect Discord", exact: true }),
  ).toBeVisible();
  await member
    .getByRole("button", { name: "Connect Discord", exact: true })
    .click();
  await member.getByRole("button", { name: "Confirm Demo Connection" }).click();
  await expect
    .poll(async () => (await account(member)).reason)
    .toBe("suspended");
  await owner.goto(demo + "/moderation/discord");
  const restored = owner
    .locator("article.panel")
    .filter({ hasText: "Isolated browser verification" });
  await restored.getByLabel("Outcome", { exact: true }).selectOption("restore");
  await restored
    .getByLabel("Review Reason", { exact: true })
    .fill(
      "Isolated test review complete; restore access for this simulated account.",
    );
  await restored
    .getByRole("button", { name: "Save Reviewed Decision" })
    .click();
  await expect
    .poll(async () => (await account(member)).actualAccess)
    .toBe(true);
  expect(errors).toEqual([]);
  await ownerContext.close();
  await memberContext.close();
});
test("Public pages: content, metadata, keyboard FAQ, links and production/demo separation", async ({
  page,
}) => {
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [path, title] of [
    ["about", "About Foundry"],
    ["how-it-works", "How It Works"],
    ["guidelines", "Community Guidelines"],
    ["terms", "Terms of Service"],
    ["privacy", "Privacy Policy"],
    ["help", "Help & FAQ"],
  ]) {
    await page.goto("/" + path);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    if (["terms", "privacy"].includes(path))
      await expect(
        page.getByText(
          `Effective October 25, 2026 · Version ${policies.find((p) => p.kind === path)!.publicVersion || policies.find((p) => p.kind === path)!.version}`,
        ),
      ).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Foundry`);
    expect(
      await page.locator('meta[name="description"]').getAttribute("content"),
    ).toBeTruthy();
    for (const width of [1440, 768, 375])
      await capture(page, `page-${path}`, width);
    const badAnchors = await page
      .locator('main a[href^="#"]')
      .evaluateAll((links) =>
        links
          .filter(
            (a) => !document.getElementById(a.getAttribute("href")!.slice(1)),
          )
          .map((a) => a.textContent),
      );
    expect(badAnchors).toEqual([]);
    expect(await page.locator('a[href*="demo.joinfoundry.xyz"]').count()).toBe(
      0,
    );
    if (path === "help") {
      const question = page.getByText("How Do I Join?", { exact: true });
      await question.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByText(/Create a free account with email and password/),
      ).toBeVisible();
      await capture(page, "faq-open", 375);
    }
  }
  await page.goto("/");
  await expect(page.getByText("Explore the Demo", { exact: true })).toHaveCount(
    0,
  );
  await page.goto(demo + "/help");
  await expect(
    page.getByText("Demo Environment", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".demo-ribbon")).toBeVisible();
  expect(errors).toEqual([]);
});
