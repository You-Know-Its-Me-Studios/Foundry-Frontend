import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { DATA_SCHEMA_VERSION } from "../src/services/migrations";
async function enter(page: Page, persona: string, next: string) {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: new RegExp(persona) }).click();
  await expect(page.locator(".account-link")).toBeVisible();
}
test("multi-category editing, any-match discovery, URL persistence and keyboard removal", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/projects/relay/edit");
  const categories = page.getByRole("group", {
    name: "Project Categories",
    exact: true,
  });
  await categories
    .getByRole("checkbox", { name: "Plugins & Extensions", exact: true })
    .check();
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Changes saved.");
  await page.reload();
  await expect(
    page
      .getByRole("group", { name: "Project Categories", exact: true })
      .getByRole("checkbox", { name: "Plugins & Extensions", exact: true }),
  ).toBeChecked();
  await page.goto("/projects/relay");
  await expect(
    page
      .locator(".detail-heading .badge")
      .filter({ hasText: "Plugins & Extensions" }),
  ).toBeVisible();
  await page.goto("/projects");
  await page
    .getByRole("group", { name: "Project Categories", exact: true })
    .getByRole("checkbox", { name: "Games", exact: true })
    .check();
  await page
    .getByRole("group", { name: "Project Categories", exact: true })
    .getByRole("checkbox", { name: "Plugins & Extensions", exact: true })
    .check();
  await page
    .getByRole("group", { name: "Development Stage", exact: true })
    .getByRole("checkbox", { name: "Prototype", exact: true })
    .check();
  await expect(page.locator(".project-card")).toHaveCount(3);
  await expect(page).toHaveURL(/categories=games%2Cplugins-extensions/);
  await page.reload();
  await expect(page.locator(".project-card")).toHaveCount(3);
  const remove = page.getByRole("button", {
    name: "Remove Games",
    exact: true,
  });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(page.locator(".project-card")).toContainText("Relay");
  await page.screenshot({
    path: "screenshots/categories-desktop-after.png",
    fullPage: true,
  });
});
test("professional portfolio records, ordering, preferences and public discovery survive reload", async ({
  page,
}) => {
  test.setTimeout(90000);
  await enter(page, "Avery Chen", "/workspace/settings?tab=experience");
  const tech = page.locator(".record-group").filter({
    has: page.getByRole("heading", {
      name: "Technology Experience",
      exact: true,
    }),
  });
  await tech
    .getByRole("button", { name: "Add Tool or Technology", exact: true })
    .click();
  let form = tech.locator(".record-editor[open]");
  await form.getByLabel("Tool or Technology", { exact: true }).fill("ComfyUI");
  await form.getByLabel("Started Using", { exact: true }).fill("2025-06");
  await form.getByLabel("Active Months", { exact: true }).fill("10");
  await form
    .getByLabel("Self-Assessed Proficiency", { exact: true })
    .selectOption("confident");
  await form
    .getByLabel("What I Use It For", { exact: true })
    .fill(
      "Build repeatable image-review workflows and document the human corrections.",
    );
  for (let i = 0; i < 3; i++)
    await form
      .getByRole("button", { name: "Move ComfyUI Up", exact: true })
      .click();
  const career = page.locator(".record-group").filter({
    has: page.getByRole("heading", {
      name: "Professional Experience",
      exact: true,
    }),
  });
  await career
    .getByRole("button", { name: "Add Position", exact: true })
    .click();
  form = career.locator(".record-editor[open]");
  await form.getByLabel("Role", { exact: true }).fill("Interface Engineer");
  await form
    .getByLabel("Organization, Studio or Independent Work", { exact: true })
    .fill("Independent Work");
  await form.getByLabel("Start Date", { exact: true }).fill("2024-01");
  await form
    .getByLabel("Responsibilities", { exact: true })
    .fill("Design and implement one inspectable interface scope.");
  await form
    .getByLabel("Specific Accomplishments or Contributions", { exact: true })
    .fill("Completed a source-linked review prototype and keyboard test pass.");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".toast")).toContainText(
    "Profile and preferences saved.",
  );
  await page.reload();
  await expect(tech.locator("summary").first()).toHaveText("ComfyUI");
  await page.getByRole("button", { name: "Portfolio", exact: true }).click();
  const cases = page.locator(".record-group").filter({
    has: page.getByRole("heading", {
      name: "Portfolio & Case Studies",
      exact: true,
    }),
  });
  await cases
    .getByRole("button", { name: "Add Case Study", exact: true })
    .click();
  form = cases.locator(".record-editor[open]");
  await form
    .getByLabel("Case Study Title", { exact: true })
    .fill("Queue Debugger");
  await form.getByLabel("Work Type", { exact: true }).selectOption("code");
  await form
    .getByLabel("Contribution & Result", { exact: true })
    .fill(
      "Implemented a recoverable review queue and verified selection after interruption.",
    );
  await form
    .getByLabel("Work Link", { exact: true })
    .fill("/evidence/portfolio-avery.md");
  await form.locator("summary").filter({ hasText: "AI-Assisted Work" }).click();
  await form
    .getByLabel("What AI Handled", { exact: true })
    .fill("Draft test cases and implementation alternatives.");
  await form
    .getByLabel("What I Handled", { exact: true })
    .fill("State design, implementation, accessibility and final review.");
  await form
    .getByLabel("Review & Corrections", { exact: true })
    .fill(
      "Corrected a stale selection after retry and recorded the regression test.",
    );
  const releases = page.locator(".record-group").filter({
    has: page.getByRole("heading", { name: "Shipped Work", exact: true }),
  });
  await releases
    .getByRole("button", { name: "Add Release", exact: true })
    .click();
  form = releases.locator(".record-editor[open]");
  await form
    .getByLabel("Release Title", { exact: true })
    .fill("Review Queue Sample");
  await form.getByLabel("Release Date", { exact: true }).fill("2025-11-03");
  await form.getByLabel("Platform", { exact: true }).fill("Web");
  await form
    .getByLabel("Release, Store, Repository or Demo Link", { exact: true })
    .fill("/evidence/portfolio-avery.md");
  await form.getByLabel("My Role", { exact: true }).fill("Interface Engineer");
  await form
    .getByLabel("My Contribution", { exact: true })
    .fill("Designed the queue and implemented its keyboard and retry states.");
  await form
    .getByLabel("Tools & Technology", { exact: true })
    .fill("TypeScript, React");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".toast")).toContainText(
    "Profile and preferences saved.",
  );
  await page.getByRole("button", { name: "Availability", exact: true }).click();
  const openness = page.locator(".openness-editor");
  await openness
    .getByRole("checkbox", { name: "Revenue Share", exact: true })
    .check();
  const revenue = openness
    .locator(".preference-row")
    .filter({ hasText: "Revenue Share" });
  await revenue
    .getByRole("checkbox", { name: "Preferred", exact: true })
    .check();
  await revenue
    .getByLabel("Revenue Share Conditions", { exact: true })
    .fill("Playable prototypes with clear deductions.");
  await page
    .getByRole("group", { name: "Project Interests", exact: true })
    .getByRole("checkbox", { name: "Plugins & Extensions", exact: true })
    .check();
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".toast")).toContainText(
    "Profile and preferences saved.",
  );
  await page.reload();
  await expect(
    page
      .locator(".preference-row")
      .filter({ hasText: "Revenue Share" })
      .getByRole("checkbox", { name: "Preferred", exact: true }),
  ).toBeChecked();
  await page.goto("/people/avery");
  await expect(
    page.getByRole("heading", { name: "Queue Debugger", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Review Queue Sample", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Interface Engineer", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".technology-entry h3").first()).toHaveText(
    "ComfyUI",
  );
  await expect(page.locator(".openness-public")).toContainText(
    "Playable prototypes with clear deductions.",
  );
  await expect(
    page.getByText(
      "A timezone describes location. The working window shows when this person expects to be available.",
      { exact: true },
    ),
  ).toHaveCount(0);
  await expect(page.locator(".project-sidebar")).not.toContainText(
    "UTC Working Window",
  );
  await page.screenshot({
    path: "screenshots/professional-profile-edited-after.png",
    fullPage: true,
  });
  await page.goto(
    "/people?search=Avery&technology=ComfyUI&proficiency=confident&openness=revenue-share",
  );
  await expect(page.locator(".person-card")).toHaveCount(1);
  await expect(page.locator(".person-card")).toContainText("ComfyUI");
  await expect(page.locator(".person-card")).toContainText("Revenue Share");
});
test("existing browser data upgrades without a reset or loss of a draft and messages", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".site-header")).toBeVisible();
  await page.evaluate(async () => {
    const { makeSeed } = await import("/src/services/seed.ts");
    const old: any = makeSeed();
    old.schemaVersion = 1;
    for (const p of old.projects) {
      delete p.categories;
      delete p.legacyCategory;
    }
    for (const p of old.profiles) {
      for (const k of [
        "projectInterests",
        "technologyExperience",
        "professionalExperience",
        "shippedWork",
        "education",
        "openness",
        "opennessMatch",
      ])
        delete p[k];
    }
    old.projects[1].name = "Legacy Research Draft";
    old.projects[1].status = "draft";
    old.messages.push({
      id: "legacy-kept",
      conversationId: "conversation-avery",
      senderId: "morgan",
      body: "Preserve this message across migration.",
      createdAt: "2026-10-24T16:00:00.000Z",
      mediaIds: [],
    });
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("foundry-preview", 1);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("state", "readwrite");
        tx.objectStore("state").put(old, "domain");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      request.onerror = () => reject(request.error);
    });
  });
  await page.reload();
  await enter(page, "Morgan Vale", "/workspace/projects?tab=drafts");
  await expect(
    page.getByRole("heading", { name: "Legacy Research Draft", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Resume Draft", exact: true }).click();
  await expect(page.getByLabel("Project Name", { exact: true })).toHaveValue(
    "Legacy Research Draft",
  );
  const retainedMessage = await page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const request = indexedDB.open("foundry-preview", 1);
        request.onsuccess = () => {
          const db = request.result;
          const read = db
            .transaction("state", "readonly")
            .objectStore("state")
            .get("domain");
          read.onsuccess = () => {
            db.close();
            resolve(
              read.result.messages.find(
                (m: { id: string }) => m.id === "legacy-kept",
              ),
            );
          };
          read.onerror = () => {
            db.close();
            reject(read.error);
          };
        };
        request.onerror = () => reject(request.error);
      }),
  );
  expect(retainedMessage).toMatchObject({
    id: "legacy-kept",
    body: "Preserve this message across migration.",
  });
  await page.goto("/people/avery");
  await expect(
    page.getByRole("heading", { name: "Avery Chen", exact: true }),
  ).toBeVisible();
  await page.goto("/preview");
  await expect(
    page.getByText(`Schema version ${DATA_SCHEMA_VERSION} · Data revision 1`),
  ).toBeVisible();
});
test("conditional opportunities remain separate from cash through an offer revision", async ({
  page,
}) => {
  await enter(page, "Morgan Vale", "/workspace/offers/offer-eli");
  await expect(page.locator(".opportunities-summary")).toContainText(
    "Potential Full-Time Position",
  );
  await page
    .getByRole("button", { name: "Edit and Send New Revision", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .locator(".opportunity-row")
    .nth(1)
    .getByLabel("Availability", { exact: true })
    .selectOption("current");
  await dialog
    .getByRole("button", { name: "Send New Revision", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "An existing full-time position needs salary compensation",
  );
  await dialog
    .locator(".opportunity-row")
    .nth(1)
    .getByLabel("Availability", { exact: true })
    .selectOption("potential");
  await dialog
    .locator(".opportunity-row")
    .nth(1)
    .getByLabel("Opportunity Conditions", { exact: true })
    .fill("");
  await dialog
    .getByRole("button", { name: "Send New Revision", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "A potential opportunity needs",
  );
  await dialog
    .locator(".opportunity-row")
    .nth(1)
    .getByLabel("Opportunity Conditions", { exact: true })
    .fill(
      "Only if the studio receives external funding; no current job offer.",
    );
  await dialog
    .getByRole("button", { name: "Send New Revision", exact: true })
    .click();
  await expect(page.getByLabel("Offer Revision", { exact: true })).toHaveValue(
    "2",
  );
  await expect(page.locator(".terms-summary")).toContainText(
    "Guaranteed Cash Included",
  );
  await expect(page.locator(".opportunities-summary")).toContainText(
    "Only if the studio receives external funding; no current job offer.",
  );
  await page.screenshot({
    path: "screenshots/conditional-offer-after.png",
    fullPage: true,
  });
});
test("site-wide labels, heading metrics and expanded responsive screens", async ({
  page,
}) => {
  test.setTimeout(120000);
  await mkdir("screenshots", { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [route, name] of [
      ["/", "home"],
      ["/people/avery", "profile"],
      ["/people?technology=Claude", "people"],
      ["/projects?categories=games,developer-tools", "categories"],
    ] as const) {
      await page.goto(route);
      await expect(page.locator(".site-header")).toBeVisible();
      await expect(page.locator(".skeleton")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${route} at ${width}`,
      ).toBe(true);
      if (name === "home") {
        const font = await page
          .locator(".home-welcome h1")
          .evaluate((el) => getComputedStyle(el).fontFamily);
        expect(font).toContain("Source Serif 4");
      }
      await page.screenshot({
        path: `screenshots/${name}-${width}-after.png`,
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await enter(page, "Avery Chen", "/workspace/settings?tab=experience");
  await expect(
    page.getByRole("button", { name: "Add Tool or Technology", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "screenshots/profile-editor-desktop-after.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 900 });
  for (const [route, name] of [
    ["/workspace/settings?tab=experience", "experience-editor"],
    ["/workspace/settings?tab=portfolio", "portfolio-editor"],
    ["/workspace/settings?tab=availability", "openness-editor"],
  ] as const) {
    await page.goto(route);
    await expect(page.locator(".site-header")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `screenshots/${name}-375-after.png`,
      fullPage: true,
    });
  }
  await page.goto("/people");
  await page.getByRole("button", { name: /Filters/ }).click();
  await page
    .getByRole("group", { name: "What I’m Open To", exact: true })
    .getByRole("checkbox", { name: "Paid Work", exact: true })
    .check();
  await page.getByRole("button", { name: "Show Results", exact: true }).click();
  await expect(page).toHaveURL(/openness=paid-work/);
  await expect(page.locator(".person-card").first()).toBeVisible();
  expect(errors).toEqual([]);
});
