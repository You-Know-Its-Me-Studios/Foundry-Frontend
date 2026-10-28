import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page, name = "Avery Chen", next = "/workspace") {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(page.locator(".account-link")).toBeVisible();
}
async function saveProfile(page: Page) {
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText(/saved/i);
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeEnabled();
}

test("searchable disciplines, removable chips, custom weekly ranges, filtering and saved searches persist", async ({
  page,
}) => {
  await enter(page, "Avery Chen", "/workspace/settings");
  const disciplines = page.getByRole("group", {
    name: "Disciplines",
    exact: true,
  });
  await disciplines
    .getByRole("searchbox", { name: "Search Disciplines", exact: true })
    .fill("AI Evaluation");
  await disciplines
    .getByRole("checkbox", { name: "AI Evaluation", exact: true })
    .check();
  await disciplines.getByRole("searchbox").fill("Prompt");
  await disciplines
    .getByRole("checkbox", {
      name: "Prompt & Context Engineering",
      exact: true,
    })
    .check();
  await disciplines
    .getByRole("button", { name: "Remove Product Design", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await saveProfile(page);
  await page.goto("/workspace/settings?tab=availability");
  await page
    .getByLabel("Commitment Format", { exact: true })
    .selectOption("range");
  await page.getByLabel("Minimum Weekly Hours", { exact: true }).fill("50");
  await page.getByLabel("Maximum Weekly Hours", { exact: true }).fill("41");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/minimum/);
  await expect(
    page.getByLabel("Minimum Weekly Hours", { exact: true }),
  ).toHaveValue("50");
  await page.getByLabel("Minimum Weekly Hours", { exact: true }).fill("41");
  await page.getByLabel("Maximum Weekly Hours", { exact: true }).fill("48");
  await page
    .getByRole("checkbox", { name: "Flexible / Negotiable", exact: true })
    .check();
  await saveProfile(page);
  await page.reload();
  await expect(
    page.getByLabel("Maximum Weekly Hours", { exact: true }),
  ).toHaveValue("48");
  await page.goto("/people/avery");
  await expect(page.locator("main")).toContainText("41–48 Hours / Week");
  await expect(page.locator("main")).toContainText(
    "Prompt & Context Engineering",
  );
  await page.goto("/people?disciplines=AI+Evaluation&commitments=41-plus");
  await expect(
    page.locator(".person-card").filter({ hasText: "Avery Chen" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save Search", exact: true }).click();
  await page
    .getByLabel("Search Name", { exact: true })
    .fill("Evaluation Collaborators");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save Search", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/workspace/saved?tab=searches");
  await page.reload();
  await page
    .getByRole("link", { name: "Evaluation Collaborators", exact: true })
    .click();
  await expect(page).toHaveURL(/commitments=41-plus/);
  await expect(
    page.locator(".person-card").filter({ hasText: "Avery Chen" }),
  ).toBeVisible();
});

test("stage, Early Access, multiple role disciplines and whole-hour boundaries survive project editing", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/projects/relay/edit");
  await page
    .getByLabel("Development Stage", { exact: true })
    .selectOption("research-validation");
  await page
    .getByRole("checkbox", { name: "Early Access", exact: true })
    .check();
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Changes saved.");
  await page.goto("/projects/relay/edit?step=6");
  const role = page.locator(".role-editor").first();
  const disciplines = role.getByRole("group", {
    name: "Disciplines",
    exact: true,
  });
  await disciplines.getByRole("searchbox").fill("Workflow Automation");
  await disciplines
    .getByRole("checkbox", { name: "Workflow Automation", exact: true })
    .check();
  await role.getByText("Hours, Deliverables & Terms", { exact: true }).click();
  await role
    .getByLabel("Commitment Format", { exact: true })
    .selectOption("range");
  await role.getByLabel("Minimum Weekly Hours", { exact: true }).fill("41");
  await role.getByLabel("Maximum Weekly Hours", { exact: true }).fill("48");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Changes saved.");
  await page.reload();
  await role.getByText("Hours, Deliverables & Terms", { exact: true }).click();
  await expect(
    role.getByLabel("Maximum Weekly Hours", { exact: true }),
  ).toHaveValue("48");
  await role.getByLabel("Maximum Weekly Hours", { exact: true }).fill("169");
  expect(
    await role
      .getByLabel("Maximum Weekly Hours", { exact: true })
      .evaluate((el: HTMLInputElement) => el.validity.rangeOverflow),
  ).toBe(true);
  await role.getByLabel("Maximum Weekly Hours", { exact: true }).fill("48");
  await page.goto(
    "/projects?disciplines=Workflow+Automation&commitments=41-plus&earlyAccess=true&stages=research-validation",
  );
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(page.locator(".project-card")).toContainText("Relay");
  await expect(page.locator(".project-card")).toContainText("Early Access");
  await page.goto("/projects/relay/roles/role-relay-4");
  await expect(page.locator("main")).toContainText("41–48 Hours / Week");
  await expect(page.locator("main")).toContainText("Workflow Automation");
});

test("Open to Interest introductions, owner review, invitation-only access and retained applications", async ({
  page,
}) => {
  await enter(page, "Avery Chen", "/projects/tidemark");
  await page
    .getByRole("button", { name: "Express Interest", exact: true })
    .click();
  await page
    .getByLabel("Your Introduction", { exact: true })
    .fill(
      "I can review the field notebook interactions and document a short keyboard usability pass.",
    );
  await page
    .getByRole("button", { name: "Send Introduction", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/workspace/recruitment?tab=interest");
  await expect(page.locator(".interest-list")).toContainText(
    "keyboard usability",
  );
  await page.goto("/preview");
  await page.getByLabel("Active Persona", { exact: true }).selectOption("dara");
  await page
    .getByRole("button", { name: "Switch Persona", exact: true })
    .click();
  await expect(page.locator(".toast")).toContainText("changed");
  await page.goto("/manage/tidemark/recruitment");
  await page
    .getByRole("button", { name: "Mark Reviewed", exact: true })
    .click();
  await expect(page.locator(".interest-list")).toContainText("Reviewed");
  await page.context().route("https://joinfoundry.xyz/alloy", (route) => route.fulfill({
    status: 200, contentType: "text/html", body: "<h1>Alloy destination</h1>",
  }));
  const popupOpened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Open conversation in Alloy (opens in a new tab)", exact: true }).click();
  const alloy = await popupOpened;
  await expect(alloy).toHaveURL("https://joinfoundry.xyz/alloy");
  expect(await alloy.evaluate(() => window.opener)).toBeNull();
  await expect(page).toHaveURL(/manage\/tidemark\/recruitment$/);
  await alloy.close();
  await enter(page, "Morgan Vale", "/manage/afterlight/recruitment");
  await page
    .getByLabel("Application Access", { exact: true })
    .selectOption("invite-only");
  await page
    .getByRole("button", { name: "Save Recruitment Settings", exact: true })
    .click();
  await expect(page.locator(".toast")).toContainText("saved");
  await enter(
    page,
    "Avery Chen",
    "/projects/afterlight/roles/role-afterlight-1",
  );
  await expect(
    page.getByRole("button", { name: "Submit Application", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".application-panel")).toContainText(
    "invitations only",
  );
  await enter(page, "Morgan Vale", "/manage/afterlight/recruitment");
  await page
    .getByLabel("Application Access", { exact: true })
    .selectOption("open-applications");
  await page
    .getByLabel("Recruitment Status", { exact: true })
    .selectOption("reviewing");
  await page
    .getByRole("button", { name: "Save Recruitment Settings", exact: true })
    .click();
  await expect(page.locator(".toast")).toContainText("saved");
  await page.goto("/projects/afterlight/roles/role-afterlight-1");
  await expect(page.locator(".application-panel")).toContainText(
    "reviewing existing applications",
  );
  await expect(
    page.getByRole("button", { name: "Submit Application", exact: true }),
  ).toHaveCount(0);
});

test("expanded controls, long labels, empty results and reset remain usable at four widths", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(
      "/people?disciplines=Prompt+%26+Context+Engineering%2CModel+Training+%26+Fine-Tuning&commitments=41-plus",
    );
    await expect(page.locator(".results-summary")).toContainText(
      /\d+ (people|projects)/,
    );
    await expect(page.locator(".skeleton-grid")).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    if (width === 375)
      await page.getByRole("button", { name: /^Filters/ }).click();
    await expect(
      page.getByRole("button", {
        name: "Remove Prompt & Context Engineering",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("searchbox", { name: "Search Disciplines", exact: true })
      .fill("zzzz");
    await expect(
      page.getByText("No matching options.", { exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `screenshots/expanded-disciplines-${width}.png`,
      fullPage: true,
    });
    await page.getByRole("button", { name: "Reset All", exact: true }).click();
    await expect(page).not.toHaveURL(/disciplines=/);
    if (width === 375)
      await page
        .getByRole("button", { name: "Show Results", exact: true })
        .click();
    await page.goto(
      "/projects?commitments=41-plus&stages=research-validation&recruitments=paused",
    );
    await expect(page.locator(".results-summary")).toContainText(
      /\d+ (people|projects)/,
    );
    await expect(page.locator(".skeleton-grid")).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    if (width === 375)
      await page.getByRole("button", { name: /^Filters/ }).click();
    await page.screenshot({
      path: `screenshots/expanded-project-filters-${width}.png`,
      fullPage: true,
    });
    if (width === 375)
      await page
        .getByRole("button", { name: "Show Results", exact: true })
        .click();
    await enter(page, "Morgan Vale", "/manage/relay/recruitment");
    await page.screenshot({
      path: `screenshots/expanded-recruitment-${width}.png`,
      fullPage: true,
    });
    await page.goto("/projects/relay/edit?step=6");
    await expect(page.locator(".role-editor").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `screenshots/expanded-role-editor-${width}.png`,
      fullPage: true,
    });
    await page
      .locator(".role-editor")
      .first()
      .getByText("Hours, Deliverables & Terms", { exact: true })
      .click();
    await page
      .locator(".weekly-editor")
      .first()
      .screenshot({ path: `screenshots/weekly-role-${width}.png` });
    await page.goto("/projects/relay/edit");
    await expect(
      page.getByLabel("Development Stage", { exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Development Stage", { exact: true })
      .locator("..")
      .locator("..")
      .screenshot({ path: `screenshots/stage-release-${width}.png` });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
