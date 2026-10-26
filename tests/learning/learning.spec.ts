import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
async function fixtures(page: Page) {
  return (await page.request.get("http://localhost:3012")).json();
}
async function login(
  page: Page,
  role: "member" | "admin" | "reviewer",
  next: string,
) {
  const data = await fixtures(page);
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email", { exact: true }).fill(data[role].email);
  await page.getByLabel("Password", { exact: true }).fill(data.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).not.toHaveURL(/sign-in/);
}
async function screen(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await mkdir("artifacts/learning/screenshots", { recursive: true });
  await page.screenshot({
    path: `artifacts/learning/screenshots/${name}-${width}.png`,
    fullPage: true,
  });
}

test("all four directories explain their purpose and render populated and empty states", async ({
  page,
}) => {
  const tabs = [
    {
      path: "/learning",
      title: "Resources",
      intro:
        "Guides, templates, workflows, and project breakdowns you can use in your own work.",
      search: "Search Resources",
      slug: "resources",
    },
    {
      path: "/learning/sessions",
      title: "Sessions & Challenges",
      intro:
        "Join workshops and demonstrations, or practice your skills through challenges.",
      search: "Search Sessions & Challenges",
      slug: "sessions",
    },
    {
      path: "/learning/reviews",
      title: "Get Feedback",
      intro:
        "Request feedback on your portfolio, prototype, technical approach, or project brief.",
      search: "Search Feedback Requests",
      slug: "feedback",
    },
    {
      path: "/learning/tools",
      title: "Tools",
      intro:
        "Explore tools recommended for software and game development, including available discounts.",
      search: "Search Tools",
      slug: "tools",
    },
  ];
  for (const tab of tabs) {
    await page.goto(tab.path);
    await expect(
      page.getByRole("heading", { name: tab.title, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(tab.intro, { exact: true })).toBeVisible();
    await expect(
      page.locator(".learning-card,.directory-list .record-row").first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Add Tool", exact: true }),
    ).toHaveCount(0);
    for (const width of [1440, 375])
      await screen(page, `${tab.slug}-populated`, width);
    await page.goto(`${tab.path}?q=an-unmatched-isolated-needle`);
    await expect(
      page.getByRole("heading", {
        name:
          tab.slug === "sessions"
            ? "No Matching Sessions or Challenges"
            : "No Matching Results",
        exact: true,
      }),
    ).toBeVisible();
    for (const width of [1440, 375])
      await screen(page, `${tab.slug}-empty`, width);
    await page
      .getByRole("button", { name: "Reset Filters", exact: true })
      .last()
      .click();
    await expect(page).toHaveURL(
      new RegExp(`${tab.path.replaceAll("/", "\\/")}$`),
    );
    await expect(
      page.locator(".learning-card,.directory-list .record-row").first(),
    ).toBeVisible();
  }
});

test("challenge filtering, URL persistence and both creation entry points work", async ({
  page,
}) => {
  await login(page, "member", "/learning/sessions");
  await page
    .getByLabel("Session / Challenge Type", { exact: true })
    .selectOption("challenge");
  await expect(page.locator(".directory-list .record-row")).toHaveCount(1);
  await expect(page.locator(".directory-list")).toContainText(
    "Offline Reconciliation Challenge",
  );
  await expect(page).toHaveURL(/kind=challenge/);
  await page.reload();
  await expect(
    page.getByLabel("Session / Challenge Type", { exact: true }),
  ).toHaveValue("challenge");
  await page
    .getByPlaceholder("Search Sessions & Challenges")
    .fill("offline reconciliation trace");
  await expect(page.locator(".directory-list .record-row")).toHaveCount(1);
  await screen(page, "challenge-filter", 768);
  await page
    .getByRole("link", { name: "Create a Challenge", exact: true })
    .click();
  await expect(
    page.getByLabel("Session / Challenge Type", { exact: true }),
  ).toHaveValue("challenge");
  await expect(
    page.getByRole("heading", { name: "Create a Challenge", exact: true }),
  ).toBeVisible();
  await screen(page, "challenge-editor", 375);
  await page.goto("/learning/sessions");
  await page
    .getByRole("link", { name: "Host a Session", exact: true })
    .first()
    .click();
  await expect(
    page.getByLabel("Session / Challenge Type", { exact: true }),
  ).toHaveValue("demonstration");
});

test("resource creation starts with types, preserves drafts and publishes through the API", async ({
  page,
}) => {
  await page.goto("/learning");
  await page
    .getByRole("link", { name: "Create Resource", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/sign-in\?next=/);
  const data = await fixtures(page);
  await page.getByLabel("Email", { exact: true }).fill(data.member.email);
  await page.getByLabel("Password", { exact: true }).fill(data.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create Resource", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(6);
  await expect(
    page.getByRole("option", { name: "Course", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("radio", { name: "Workshop Materials", exact: true })
    .check();
  await expect(
    page.getByRole("radio", { name: "Workshop Materials", exact: true }),
  ).toBeChecked();
  await page.getByLabel("Format", { exact: true }).selectOption("video");
  await expect(
    page.getByText(
      "Add the video URL under Source Links. Videos open on the linked site; files are available as downloads.",
    ),
  ).toBeVisible();
  await screen(page, "resource-types", 1440);
  await screen(page, "resource-types", 375);
  await page.getByRole("radio", { name: "Guide", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("radio", { name: "Screening Template", exact: true }),
  ).toBeChecked();
  await page.getByRole("radio", { name: "Guide", exact: true }).check();
  await page.getByLabel("Format", { exact: true }).selectOption("article");
  await page
    .getByLabel("Title", { exact: true })
    .fill("QA: Browser-Published Guide");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "An isolated guide created through the real resource editor and publishing workflow.",
    );
  await page
    .getByLabel("Contents", { exact: true })
    .fill("Check the Recovery Path");
  await page.getByRole("button", { name: "Add Section", exact: true }).click();
  await page
    .getByLabel("Heading", { exact: true })
    .fill("Check the Recovery Path");
  await page
    .getByLabel("Content", { exact: true })
    .fill(
      "Interrupt the write, inspect the saved result, compare it with the original observation, and document the human review decisions. ".repeat(
        4,
      ),
    );
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Changes", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "QA: Browser-Published Guide",
  );
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "QA: Browser-Published Guide",
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/learning?q=Browser-Published");
  await expect(page.locator(".learning-card")).toHaveCount(1);
  await page.goto("/learning?q=Unpublished%20Local%20Resource");
  await expect(
    page.getByRole("heading", { name: "No Matching Results", exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/creator?tab=resources");
  await expect(
    page.getByRole("link", {
      name: "QA: Unpublished Local Resource",
      exact: true,
    }),
  ).toBeVisible();
});

test("community feedback stays available while Professional creation is unavailable", async ({
  page,
  browser,
}) => {
  const data = await fixtures(page);
  await login(page, "member", "/learning/reviews");
  await page
    .getByRole("link", { name: "Request Feedback", exact: true })
    .first()
    .click();
  await expect(page.getByLabel("Review Type", { exact: true })).toHaveValue(
    "community",
  );
  await expect(
    page.getByRole("option", { name: "Professional", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Professional feedback is currently unavailable."),
  ).toBeVisible();
  await screen(page, "feedback-editor", 375);
  await page
    .getByLabel("Title", { exact: true })
    .fill("QA: Browser Feedback Request");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "A focused question about an implemented recovery path before another milestone.",
    );
  await page
    .getByLabel("Your Question", { exact: true })
    .fill(
      "Which step of the recovery path needs a clearer human review boundary?",
    );
  await page
    .getByLabel("Evidence Link", { exact: true })
    .fill("https://example.test/browser-review");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "QA: Browser Feedback Request",
      exact: true,
    }),
  ).toBeVisible();
  const reviewPath = new URL(page.url()).pathname;
  const context = await browser.newContext();
  const responder = await context.newPage();
  await login(responder, "reviewer", reviewPath);
  await responder
    .getByRole("button", { name: "Give Feedback", exact: true })
    .click();
  await responder
    .getByRole("dialog")
    .getByLabel("Note", { exact: true })
    .fill(
      "Add a check for interrupted writes before expanding the recovery scope.",
    );
  await responder
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(
    responder.getByText(
      "Add a check for interrupted writes before expanding the recovery scope.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Resolve Request", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Note", { exact: true })
    .fill(
      "The next milestone includes interrupted-write checks and a smaller recovery path.",
    );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(page.getByText("Resolved", { exact: true })).toBeVisible();
  await context.close();
  expect(data.member.id).not.toBe(data.reviewer.id);
});

test("administrators add tools, related resources stay private, and directory search finds providers", async ({
  page,
}) => {
  const data = await fixtures(page);
  await login(page, "admin", "/learning/tools");
  await expect(
    page.getByRole("link", { name: "Add Tool", exact: true }),
  ).toBeVisible();
  await screen(page, "tools-admin", 1440);
  await page.getByRole("link", { name: "Add Tool", exact: true }).click();
  await page
    .getByLabel("Title", { exact: true })
    .fill("QA: Browser Tool Recommendation");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "A curated recommendation published through the existing administrator workflow.",
    );
  await page
    .getByLabel("Tool / Provider", { exact: true })
    .fill("Orbital Inspector");
  await page
    .getByLabel("Tool / Offer URL", { exact: true })
    .fill("https://example.test/browser-tool");
  await page
    .getByLabel("Disclosure", { exact: true })
    .fill(
      "An isolated recommendation with no affiliate relationship or discount.",
    );
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm Tool Listing", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Withdraw Listing", exact: true }),
  ).toBeVisible();
  await page.goto("/learning/tools?q=orbital");
  await expect(page.locator(".directory-list .record-row")).toHaveCount(1);
  await page.goto(`/community/partners/${data.tool}`);
  await expect(
    page.getByRole("heading", { name: "Related Resources", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "QA: Recovery Review Workflow",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "QA: Private Review Notes", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", {
      name: "QA: Unpublished Local Resource",
      exact: true,
    }),
  ).toHaveCount(0);
  await screen(page, "tool-related-resources", 1440);
  await screen(page, "tool-related-resources", 375);
  await page.goto("/administration?tab=partners");
  await expect(
    page.getByRole("link", { name: "Add Tool", exact: true }),
  ).toBeVisible();
});

test("unfiltered empty directories use accurate labels and keep administrator tool creation available", async ({
  page,
  browser,
}) => {
  await login(page, "admin", "/administration?tab=partners");
  const session = await (
    await page.request.get("http://localhost:3011/api/auth/session")
  ).json();
  for (const kind of ["resources", "sessions", "reviews", "partners"]) {
    const listed = await page.request.post(
      `http://localhost:3011/api/community/${kind}/search`,
      {
        headers: { "X-CSRF-Token": session.csrfToken },
        data: { scope: "management", pageSize: 50 },
      },
    );
    expect(listed.ok()).toBe(true);
    for (const record of (await listed.json()).items.filter(
      (item: any) => item.state === "published",
    )) {
      const withdrawn = await page.request.post(
        `http://localhost:3011/api/community/${kind}/${record.id}/actions`,
        {
          headers: { "X-CSRF-Token": session.csrfToken },
          data: { action: "withdraw" },
        },
      );
      expect(withdrawn.ok(), await withdrawn.text()).toBe(true);
    }
  }
  for (const [path, heading, slug] of [
    ["/learning", "No Resources Published Yet", "resources"],
    [
      "/learning/sessions",
      "No Sessions or Challenges Published Yet",
      "sessions",
    ],
    ["/learning/reviews", "No Feedback Requests Published Yet", "feedback"],
    ["/learning/tools", "No Tools Published Yet", "tools"],
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    for (const width of [1440, 375])
      await screen(page, `${slug}-unpublished-empty`, width);
  }
  await expect(
    page.getByRole("link", { name: "Add Tool", exact: true }).first(),
  ).toBeVisible();
  const context = await browser.newContext();
  const visitor = await context.newPage();
  await visitor.goto("http://localhost:5184/learning/tools");
  await expect(
    visitor.getByRole("heading", {
      name: "No Tools Published Yet",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    visitor.getByRole("link", { name: "Add Tool", exact: true }),
  ).toHaveCount(0);
  await context.close();
});
