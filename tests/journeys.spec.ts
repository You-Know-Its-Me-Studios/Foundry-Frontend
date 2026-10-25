const N = (value: string) =>
  new RegExp(
    "^" +
      [...value]
        .map((c) =>
          "^$.*+?()[]{}|".includes(c) ? String.fromCharCode(92) + c : c,
        )
        .join("") +
      "$",
    "i",
  );
import { test, expect, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { mkdir, readFile } from "node:fs/promises";
const rolePath = "/projects/afterlight/roles/role-afterlight-1";
async function enter(page: Page, persona = "Avery Chen", next = "/workspace") {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: new RegExp(persona) }).click();
  await expect(page).toHaveURL(
    new RegExp(next.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  await expect(page.locator(".account-link")).toBeVisible();
}
async function apply(page: Page) {
  await enter(page, "Avery Chen", rolePath);
  await page
    .getByLabel(N("Why this role?"))
    .fill(
      "I can take the instrument interface from its current state to a keyboard-tested prototype, with a documented review and handover.",
    );
  await page
    .getByLabel(N("Working availability"), { exact: true })
    .fill("6 hours per week, weekdays 16:00–20:00 UTC for six weeks.");
  await page
    .getByRole("button", { name: N("Submit application"), exact: true })
    .click();
  await expect(page).toHaveURL(/workspace\/applications\//);
  return new URL(page.url()).pathname;
}
test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.accept());
});
test("1. browse, URL filters, signed-out role entry, application and contributor workspace", async ({
  page,
}) => {
  await page.goto("/projects");
  await page
    .getByRole("textbox", { name: N("Search projects") })
    .fill("Afterlight");
  await page.getByRole("checkbox", { name: "Games", exact: true }).check();
  await page.getByLabel(N("Sort results")).selectOption("name");
  await expect(page).toHaveURL(/categories=games/);
  await expect(page.locator(".project-card")).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: N("Search projects") }),
  ).toHaveValue("Afterlight");
  await page
    .locator(".card-title")
    .getByRole("link", { name: N("Afterlight"), exact: true })
    .click();
  await page
    .getByRole("link", { name: N("Interface designer"), exact: true })
    .click();
  await page.getByRole("link", { name: N("Enter demo & apply") }).click();
  await page.getByRole("button", { name: /Avery Chen/ }).click();
  await expect(page).toHaveURL(new RegExp("roles/role-afterlight-1"));
  await page
    .getByLabel(N("Why this role?"))
    .fill(
      "I would prototype the shared inventory and instrument controls, including controller states and a clear keyboard review.",
    );
  await page
    .getByRole("button", { name: N("Submit application"), exact: true })
    .click();
  await expect(
    page.getByText(N("YOUR APPLICATION"), { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: N("Recruitment"), exact: true })
    .first()
    .click();
  await expect(
    page.locator(".activity-row").filter({ hasText: "Interface designer" }),
  ).toBeVisible();
});
test("2 & 6. owner review, invalid hybrid terms, revision, acceptance, team and notifications", async ({
  page,
}) => {
  const path = await apply(page);
  await enter(page, "Morgan Vale", path);
  await expect(
    page.getByRole("heading", { name: N("Avery Chen"), exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: N("Shortlist"), exact: true }).click();
  await page
    .getByRole("button", { name: N("Send offer"), exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel(N("Minimum cash amount"), { exact: true })
    .fill("100");
  await dialog.getByLabel(N("Maximum cash amount"), { exact: true }).fill("30");
  await dialog
    .getByRole("button", { name: N("Send offer"), exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Maximum must be at least the minimum",
  );
  await dialog.getByLabel(N("Minimum cash amount"), { exact: true }).fill("45");
  await dialog.getByLabel(N("Maximum cash amount"), { exact: true }).fill("65");
  await dialog
    .getByRole("checkbox", { name: N("equity"), exact: true })
    .check();
  await dialog.getByLabel(N("Equity percentage"), { exact: true }).fill("1.5");
  await dialog
    .getByLabel(N("Proposed vesting conditions"), { exact: true })
    .fill("24 months with a 3-month cliff, subject to formation documents.");
  await dialog
    .getByRole("button", { name: N("Send offer"), exact: true })
    .click();
  await expect(page).toHaveURL(/workspace\/offers\//);
  const offerPath = new URL(page.url()).pathname;
  await page
    .getByRole("button", { name: N("Edit and send new revision") })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel(N("Maximum cash amount"), { exact: true })
    .fill("75");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: N("Send new revision") })
    .click();
  await expect(page.getByLabel(N("Offer revision"))).toHaveValue("2");
  await enter(page, "Avery Chen", offerPath);
  await page.getByLabel(N("Offer revision")).selectOption("1");
  await expect(
    page.getByRole("button", { name: N("Accept revision 1") }),
  ).toBeDisabled();
  await page.getByLabel(N("Offer revision")).selectOption("2");
  await page
    .getByRole("checkbox", { name: /I’ve reviewed revision 2/ })
    .check();
  await page
    .getByRole("button", { name: N("Accept revision 2"), exact: true })
    .click();
  await expect(
    page.getByText(N("Revision 2 accepted"), { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: N("View the project team"), exact: true })
    .click();
  await expect(
    page.locator(".roster-row").filter({ hasText: "Avery Chen" }),
  ).toContainText("Accepted Terms · R2");
  await page.goto("/workspace/notifications");
  await expect(
    page.getByText(N("You joined Afterlight"), { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "screenshots/recruitment-notifications.png",
    fullPage: true,
  });
  await enter(page, "Morgan Vale", "/manage/afterlight/team");
  await expect(
    page.locator(".roster-row").filter({ hasText: "Avery Chen" }),
  ).toBeVisible();
});
test("3. find a person, tailored invitation and recipient conversation without membership", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/people");
  await page.getByRole("textbox", { name: N("Search people") }).fill("Avery");
  await page.getByRole("link", { name: N("Avery Chen"), exact: true }).click();
  await page.getByRole("button", { name: N("Invite to project") }).click();
  await page
    .getByLabel(N("Project and role"))
    .selectOption("role-afterlight-1");
  await page
    .getByLabel(N("Personal invitation"))
    .fill(
      "Your keyboard-first research prototype suggests a good fit for Afterlight’s instrument controls. Would you review the current interface with us?",
    );
  await page.getByRole("button", { name: N("Send invitation") }).click();
  await expect(page).toHaveURL(/workspace\/invitations\//);
  const path = new URL(page.url()).pathname;
  await enter(page, "Avery Chen", path);
  await page.getByRole("button", { name: N("Accept a conversation") }).click();
  await expect(page).toHaveURL(/workspace\/messages\//);
  await expect(
    page.getByRole("textbox", { name: N("Message"), exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/projects?tab=joined");
  await expect(
    page.getByRole("heading", { name: N("You haven’t joined a project yet") }),
  ).toBeVisible();
});
test("4 & 5. incomplete draft persists, checklist prevents publication, evidence and role publish", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/projects/new");
  await page.getByLabel(N("Project name"), { exact: true }).fill("Loom Review");
  await page
    .getByRole("button", { name: N("Save draft"), exact: true })
    .click();
  await expect(page).toHaveURL(/projects\/project-.*\/edit/);
  const editPath = new URL(page.url()).pathname;
  await page.reload();
  await expect(page.getByLabel(N("Project name"), { exact: true })).toHaveValue(
    "Loom Review",
  );
  await page.getByRole("button", { name: N("8 Publish"), exact: true }).click();
  await page
    .getByRole("button", { name: N("Publish project"), exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Complete the recruitment checklist",
  );
  await expect(page.getByRole("alert")).toContainText(
    "public evidence artifact",
  );
  await page.getByRole("button", { name: N("1 Basics"), exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Developer Tools", exact: true })
    .check();
  await page
    .getByLabel(N("One-sentence pitch"))
    .fill("A source-linked review queue for small development teams.");
  await page
    .getByLabel(N("Overview"), { exact: true })
    .fill(
      "Loom Review helps a small software team review source material alongside proposed changes. A local queue and source inspector already work. We are preparing an accessible keyboard review and need a frontend contributor for one focused scope.",
    );
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page
    .getByLabel(N("What already exists"))
    .fill(
      "A local review queue, a source inspector and deterministic saved-state restoration are implemented.",
    );
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page.getByRole("button", { name: N("Add evidence artifact") }).click();
  await page
    .getByLabel(N("Artifact title"))
    .fill("Review queue architecture and acceptance notes");
  await page
    .getByLabel(N("Artifact description"))
    .fill(
      "A working design artifact describing queue states, source relationships, keyboard behavior and a concrete review checklist.",
    );
  await page
    .getByLabel(N("Upload supporting material"))
    .setInputFiles(resolve("public/evidence/threadline.md"));
  await expect(page.getByText(/threadline.md · Stored/)).toBeVisible();
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page
    .getByLabel(N("Next milestone"), { exact: true })
    .fill(
      "Complete keyboard navigation through the queue and source inspector.",
    );
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page.getByLabel(N("Engine or stack")).fill("React, TypeScript");
  await page
    .getByLabel(N("AI tools"), { exact: true })
    .fill("Codex for code drafts and test scaffolding.");
  await page
    .getByLabel(N("AI and contributor responsibilities"))
    .fill(
      "A named contributor owns each change, records generated material and checks its source.",
    );
  await page
    .getByLabel(N("Human review process"))
    .fill(
      "The owner reviews every diff and runs keyboard and accessibility checks before approval.",
    );
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page.getByRole("button", { name: N("Add open role") }).click();
  await page.getByLabel(N("Role title")).fill("Frontend reviewer");
  await page.getByLabel(N("Relevant skills")).fill("React, TypeScript");
  await page
    .getByLabel(N("Role scope"))
    .fill(
      "Own keyboard navigation through the review queue and source inspector.",
    );
  await page
    .getByLabel(N("Responsibilities"))
    .fill(
      "Implement focus movement, preserve selection and record a keyboard test pass.",
    );
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await expect(
    page.getByText(/Required details are complete[.]/i),
  ).toBeVisible();
  await page
    .getByRole("button", { name: N("Publish project"), exact: true })
    .click();
  await expect(page).toHaveURL(/projects\/project-[^/]+$/);
  await expect(
    page.getByRole("heading", { name: N("Loom Review"), exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: N("Work you can inspect"), exact: true }),
  ).toBeVisible();
  await page.goto("/projects?search=Loom+Review");
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(page.locator(".project-card")).toContainText("Loom Review");
  await page.screenshot({
    path: "screenshots/published-project-discovery.png",
    fullPage: true,
  });
});
test("7. publish an update and verify its public appearance", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/manage/threadline/updates");
  await page
    .getByLabel(N("Update title"), { exact: true })
    .fill("Keyboard review completed");
  await page
    .getByLabel(N("Progress and next steps"))
    .fill(
      "The synthesis panel now preserves focus after a source is removed. We tested the full keyboard flow and documented the remaining screen-reader review.",
    );
  await page
    .getByRole("button", { name: N("Publish update"), exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: N("Keyboard review completed"),
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/projects/threadline#updates");
  await expect(
    page
      .locator(".update-card")
      .filter({ hasText: "Keyboard review completed" }),
  ).toBeVisible();
  await enter(page, "Avery Chen", "/workspace/updates");
  await expect(
    page.getByRole("heading", {
      name: N("Keyboard review completed"),
      exact: true,
    }),
  ).toBeVisible();
});
test("8. pause recruitment keeps discovery and application controls consistent", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/manage/afterlight/settings");
  await page
    .getByRole("button", { name: N("Pause recruitment"), exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: N("Pause recruitment"), exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: N("Resume recruitment") }),
  ).toBeVisible();
  await page.goto("/projects?search=Afterlight&recruitment=active");
  await expect(
    page.getByRole("heading", { name: N("No projects match these filters") }),
  ).toBeVisible();
  await page.goto("/projects?search=Afterlight&recruitment=paused");
  await expect(page.locator(".project-card")).toContainText("Paused");
  await enter(page, "Avery Chen", rolePath);
  await expect(
    page.getByRole("heading", {
      name: N("Paused"),
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: N("Submit application"), exact: true }),
  ).toHaveCount(0);
});
test("9. save and unsave projects and people across reloads", async ({
  page,
}) => {
  await enter(page, "Avery Chen", "/projects/afterlight");
  await page
    .getByRole("button", { name: N("Save project"), exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: N("Unsave project"), exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/people/noor");
  await page
    .getByRole("button", { name: N("Save person"), exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: N("Unsave person"), exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(
    page.getByRole("button", { name: N("Unsave person"), exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/workspace/saved");
  await expect(
    page.locator(".project-card").filter({ hasText: "Afterlight" }),
  ).toBeVisible();
  await page
    .locator(".project-card")
    .filter({ hasText: "Afterlight" })
    .getByRole("button", { name: N("Unsave project"), exact: true })
    .click();
  await expect(
    page.locator(".project-card").filter({ hasText: "Afterlight" }),
  ).toHaveCount(0);
  await page.reload();
  await expect(
    page.locator(".project-card").filter({ hasText: "Afterlight" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /^People/ }).click();
  await expect(page.locator(".person-card")).toContainText("Noor Haddad");
  await page
    .getByRole("button", { name: N("Unsave person"), exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: N("No saved people yet"), exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: N("No saved people yet"), exact: true }),
  ).toBeVisible();
});
test("10 & 11. local messaging, targeted send error preserves input, retry and other persona", async ({
  page,
}) => {
  await enter(page, "Avery Chen", "/preview");
  await page
    .getByLabel(N("Fail the next matching operation"))
    .selectOption("messaging.send");
  await page
    .getByRole("button", { name: N("Arm one failure"), exact: true })
    .click();
  await expect(
    page.getByText(N("Armed: messaging.send"), { exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/messages/conversation-avery");
  const body =
    "The source-to-decision handover is clear. I can review the keyboard states on Tuesday.";
  await page
    .getByRole("textbox", { name: N("Message"), exact: true })
    .fill(body);
  await page.getByRole("button", { name: N("Send"), exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/simulated failure/i);
  await expect(
    page.getByRole("textbox", { name: N("Message"), exact: true }),
  ).toHaveValue(body);
  await expect(
    page.locator(".message-bubble").filter({ hasText: body }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: N("Retry send"), exact: true })
    .click();
  await expect(
    page.locator(".message-bubble").filter({ hasText: body }),
  ).toHaveCount(1);
  await enter(page, "Morgan Vale", "/workspace/messages/conversation-avery");
  await expect(
    page.locator(".message-bubble").filter({ hasText: body }),
  ).toHaveCount(1);
  await page.screenshot({
    path: "screenshots/messages-desktop.png",
    fullPage: true,
  });
});
test("12. report a listing, moderator outcome and hidden discovery", async ({
  page,
}) => {
  await enter(page, "Avery Chen", "/projects/afterlight");
  await page
    .getByRole("button", { name: N("Report listing"), exact: true })
    .click();
  await page
    .getByLabel(N("Details"), { exact: true })
    .fill(
      "Please review the stated revenue deductions and the proposed duration before this role continues recruiting.",
    );
  await page
    .getByRole("button", { name: N("Submit report"), exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await enter(page, "Jules Reed", "/moderation");
  const report = page.locator(".report-card").filter({ hasText: "Afterlight" });
  await report
    .getByRole("textbox")
    .fill(
      "Reviewed the supplied details. Hide this sample listing until the terms are clarified.",
    );
  await report
    .getByRole("button", { name: N("Hide listing"), exact: true })
    .click();
  await expect(
    page.locator(".report-card").filter({ hasText: "Afterlight" }),
  ).toHaveCount(0);
  await page.goto("/projects?search=Afterlight");
  await expect(
    page.getByRole("heading", { name: N("No projects match these filters") }),
  ).toBeVisible();
});
test("13. confirmed reset restores original seed and ends the session", async ({
  page,
}) => {
  await apply(page);
  await page.goto("/preview");
  await page
    .getByRole("button", { name: N("Reset demo data"), exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: N("Reset demo data"), exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: N("Log in"), exact: true }),
  ).toBeVisible();
  await enter(page, "Avery Chen", "/workspace/recruitment");
  await expect(
    page.getByRole("heading", {
      name: N("No applications in this view"),
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/workspace/saved");
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(page.locator(".project-card")).toContainText("Relay");
});
test("registration, onboarding, profile editing, visibility and notification preferences", async ({
  page,
}) => {
  await page.goto("/register");
  await page
    .getByLabel(N("Display name"), { exact: true })
    .fill("Casey Sample");
  await page.getByLabel(N("Handle"), { exact: true }).fill("casey_sample");
  await page
    .getByRole("button", { name: N("Create demo profile"), exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding/);
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page
    .getByLabel(N("A short bio"))
    .fill("I build accessible tools and prefer a scoped first contribution.");
  await page
    .getByRole("checkbox", { name: N("Programming"), exact: true })
    .check();
  await page.getByLabel(N("Skills"), { exact: true }).fill("React, TypeScript");
  await page.getByRole("button", { name: N("Continue"), exact: true }).click();
  await page
    .getByRole("button", { name: N("Open workspace"), exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: N("Welcome back, Casey."), exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/settings?tab=preferences");
  await page.getByLabel(N("Profile visibility")).selectOption("private");
  await page
    .getByRole("checkbox", { name: N("New conversation messages") })
    .uncheck();
  await page
    .getByRole("button", { name: N("Save changes"), exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  await page.reload();
  await expect(page.getByLabel(N("Profile visibility"))).toHaveValue("private");
  await expect(
    page.getByRole("checkbox", { name: N("New conversation messages") }),
  ).not.toBeChecked();
});
test("responsive routes, recovery states, images, keyboard dialog and console checks", async ({
  page,
}) => {
  test.setTimeout(120000);
  // The browser-local baseline has no API server. Keep policy rendering deterministic;
  // the live UX suite separately exercises the real isolated API and published policies.
  const policies = JSON.parse(
    await readFile(resolve("src/content/policies.json"), "utf8"),
  );
  await page.route("**/api/policies/**", async (route) => {
    const kind = new URL(route.request().url()).pathname.split("/").at(-1);
    const policy = policies.find((p: any) => p.kind === kind);
    await route.fulfill({
      status: policy ? 200 : 404,
      headers: { "access-control-allow-origin": "http://127.0.0.1:4175" },
      json: policy
        ? {
            ...policy,
            id: `test-${kind}`,
            digest: "test-policy",
            status: "published",
            url: `http://127.0.0.1:4175/${kind}`,
          }
        : {},
    });
  });
  await mkdir("screenshots", { recursive: true });
  const errors: string[] = [];
  const failed: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [route, name] of [
      ["/", "home"],
      ["/projects", "projects"],
      ["/people", "people"],
      ["/projects/afterlight", "project-detail"],
      ["/people/avery", "person-detail"],
      [rolePath, "role-detail"],
    ] as const) {
      await page.goto(route);
      await expect(page.locator(".site-header")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".skeleton")).toHaveCount(0);
      await page.locator("img").evaluateAll(async (imgs) => {
        await Promise.all(
          imgs.map(async (i) => {
            i.loading = "eager";
            await i.decode();
          }),
        );
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${route} at ${width}px`,
      ).toBe(true);
      expect(
        await page
          .locator("img")
          .evaluateAll((imgs) =>
            imgs.every((i) => i.complete && i.naturalWidth > 0),
          ),
      ).toBe(true);
      if (width === 375 || width === 1440)
        await page.screenshot({
          path: `screenshots/${name}-${width}.png`,
          fullPage: true,
        });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await enter(page, "Morgan Vale", "/workspace");
  for (const route of [
    "/workspace/projects",
    "/workspace/recruitment",
    "/workspace/saved",
    "/workspace/updates",
    "/workspace/notifications",
    "/workspace/settings",
    "/manage/afterlight/overview",
    "/manage/afterlight/recruitment",
    "/manage/afterlight/team",
    "/manage/afterlight/milestones",
    "/manage/afterlight/terms",
    "/manage/afterlight/settings",
    "/projects/new",
    "/workspace/messages/conversation-avery",
  ]) {
    await page.goto(route);
    await expect(page.locator("main")).not.toContainText(
      "This view couldn’t open",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route,
    ).toBe(true);
  }
  await page.screenshot({
    path: "screenshots/workspace-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 900 });
  for (const route of [
    "/workspace",
    "/workspace/recruitment",
    "/workspace/messages/conversation-avery",
    "/manage/afterlight/recruitment",
    "/projects/new",
    "/preview",
  ]) {
    await page.goto(route);
    await expect(page.locator(".site-header")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `${route} mobile`,
    ).toBe(true);
    await page.screenshot({
      path: `screenshots/${route.replaceAll("/", "-").slice(1)}-mobile.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const route of [
    "/how-it-works",
    "/about",
    "/help",
    "/guidelines",
    "/terms",
    "/privacy",
  ]) {
    await page.goto(route);
    await expect(page.locator("main h1")).toBeVisible();
  }
  await page.goto("/preview");
  await page
    .getByLabel(N("Fail the next matching operation"))
    .selectOption("catalog.projects");
  await page
    .getByRole("button", { name: N("Arm one failure"), exact: true })
    .click();
  await expect(
    page.getByText(N("Armed: catalog.projects"), { exact: true }),
  ).toBeVisible();
  await page.goto("/projects?search=Afterlight");
  await expect(page.getByRole("alert")).toContainText(/simulated failure/i);
  await page
    .getByRole("button", { name: N("Retry search"), exact: true })
    .click();
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(
    page.getByRole("textbox", { name: N("Search projects") }),
  ).toHaveValue("Afterlight");
  await page.goto("/people/avery");
  await page.getByRole("button", { name: N("Invite to project") }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: N("Invite to project") }),
  ).toBeFocused();
  await page.goto("/projects/missing-project");
  await expect(
    page.getByRole("heading", {
      name: N("Project is unavailable"),
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/workspace/messages/missing-thread");
  await expect(
    page.getByRole("heading", {
      name: N("This conversation is unavailable"),
      exact: true,
    }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});
