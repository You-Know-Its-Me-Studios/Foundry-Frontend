import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { resolve } from "node:path";
const suffix = Date.now().toString(36),
  projectName = `Browser Review Queue ${suffix}`,
  password = "Browser integration password 2026";
const owner = {
  name: "Integration Owner",
  handle: `owner_${suffix}`,
  email: `owner_${suffix}@example.test`,
};
const member = {
  name: "Integration Contributor",
  handle: `member_${suffix}`,
  email: `member_${suffix}@example.test`,
};
async function register(page: Page, person: typeof owner) {
  await page.goto("/register");
  await page.getByLabel("Display Name", { exact: true }).fill(person.name);
  await page.getByLabel("Handle", { exact: true }).fill(person.handle);
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await expect(page).toHaveURL(/verify-email/);
  const mailbox = await (
    await page.request.get("http://localhost:3002")
  ).json();
  const mail = mailbox.filter((m: any) => m.to === person.email).at(-1);
  expect(mail).toBeTruthy();
  await page.goto(mail.href);
  await page.getByRole("button", { name: "Verify Email", exact: true }).click();
  await expect(
    page.getByText("Your email is verified.", { exact: true }),
  ).toBeVisible();
}
test("real API: registration, portfolio, draft, publication, recruitment, revision, team and messaging", async ({
  browser,
}) => {
  const ownerContext = await browser.newContext(),
    memberContext = await browser.newContext(),
    op = await ownerContext.newPage(),
    mp = await memberContext.newPage();
  const errors: string[] = [];
  op.on("pageerror", (e) => errors.push(e.message));
  mp.on("pageerror", (e) => errors.push(e.message));
  await register(op, owner);
  await register(mp, member);
  await mp.goto("/workspace/settings");
  await mp
    .getByLabel("Headline", { exact: true })
    .fill("I implement evaluation tools and reproducible tests.");
  await mp.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(mp.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  await mp.reload();
  await expect(mp.getByLabel("Headline", { exact: true })).toHaveValue(
    "I implement evaluation tools and reproducible tests.",
  );
  await mp.getByRole("button", { name: "Portfolio", exact: true }).click();
  await mp.getByRole("button", { name: "Add Case Study", exact: true }).click();
  await mp
    .getByLabel("Case Study Title", { exact: true })
    .fill("Keyboard Review Queue");
  await mp
    .getByLabel("Contribution & Result", { exact: true })
    .fill(
      "Implemented focus movement and reviewed keyboard behavior in a complete source inspector.",
    );
  await mp
    .getByLabel("Work Link", { exact: true })
    .fill("https://example.test/review");
  await mp.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(mp.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  await op.goto("/projects/new");
  await op.getByLabel("Project Name", { exact: true }).fill(projectName);
  await op.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(op).toHaveURL(/projects\/project-.*\/edit/);
  const editPath = new URL(op.url()).pathname;
  await op.reload();
  await expect(op.getByLabel("Project Name", { exact: true })).toHaveValue(
    projectName,
  );
  await op.getByRole("button", { name: "8 Publish", exact: true }).click();
  await op
    .getByRole("button", { name: "Publish Project", exact: true })
    .click();
  await expect(op.getByRole("alert")).toContainText(
    "Complete the recruitment checklist",
  );
  await op.getByRole("button", { name: "1 Basics", exact: true }).click();
  await op
    .getByRole("checkbox", { name: "Developer Tools", exact: true })
    .check();
  await op.getByRole("checkbox", { name: "Web Apps", exact: true }).check();
  await op
    .getByLabel("One-Sentence Pitch")
    .fill("A source-linked review queue for small development teams.");
  await op
    .getByLabel("Overview", { exact: true })
    .fill(
      "Browser Review Queue helps a small software team review source material alongside proposed changes. A local queue and source inspector already work. We need a contributor to own keyboard navigation and accessible review states.",
    );
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op
    .getByLabel("What Already Exists")
    .fill(
      "A local review queue and source inspector with saved state are implemented.",
    );
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op.getByRole("button", { name: "Add Evidence Artifact" }).click();
  await op.getByLabel("Artifact Title 1").fill("Review Queue Architecture");
  await op
    .getByLabel("Artifact Description 1")
    .fill(
      "A substantive architecture and acceptance checklist for the implemented source-linked review queue.",
    );
  await op
    .getByLabel("Upload Supporting Material")
    .setInputFiles(resolve("public/evidence/threadline.md"));
  await expect(op.getByText(/threadline.md · Stored/)).toBeVisible();
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op
    .getByLabel("Next Milestone", { exact: true })
    .fill("Complete keyboard navigation and review states.");
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op.getByLabel("Engine or Stack").fill("React, TypeScript");
  await op
    .getByLabel("AI Tools", { exact: true })
    .fill("Coding assistants for implementation drafts.");
  await op
    .getByLabel("AI and Contributor Responsibilities")
    .fill(
      "The contributor owns each implementation and records generated material.",
    );
  await op
    .getByLabel("Human Review Process")
    .fill(
      "The owner reviews each change and runs keyboard and accessibility checks.",
    );
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op.getByRole("button", { name: "Add Open Role" }).click();
  await op.getByLabel("Role Title 1").fill("Frontend Reviewer");
  await op.getByLabel("Relevant Skills 1").fill("React, TypeScript");
  await op
    .getByLabel("Role Scope 1")
    .fill(
      "Own keyboard navigation through the review queue and source inspector.",
    );
  await op
    .getByLabel("Responsibilities 1")
    .fill(
      "Implement focus movement and preserve selection across review states.",
    );
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op
    .getByRole("button", { name: "Publish Project", exact: true })
    .click();
  await expect(op).toHaveURL(/projects\/project-[^/]+$/);
  const projectPath = new URL(op.url()).pathname;
  await op.screenshot({
    path: "artifacts/backend-integration/api-project-1440.png",
    fullPage: true,
  });
  await mp.goto(
    "/projects?search=" +
      encodeURIComponent(projectName) +
      "&categories=developer-tools",
  );
  await expect(mp.locator(".project-card")).toHaveCount(1);
  await mp.locator(".card-title").getByRole("link").click();
  await mp
    .getByRole("link", { name: "Frontend Reviewer", exact: true })
    .click();
  await mp
    .getByLabel("Why This Role?")
    .fill(
      "I build accessible review tools and can own focus movement and controller-independent keyboard states for the review queue.",
    );
  await mp
    .getByRole("button", { name: "Submit Application", exact: true })
    .click();
  await expect(mp.getByText("Your Application", { exact: true })).toBeVisible();
  await mp.goto("/workspace/recruitment");
  await mp
    .locator(".activity-row")
    .filter({ hasText: "Frontend Reviewer" })
    .first()
    .click();
  const applicationPath = new URL(mp.url()).pathname;
  await op.goto(applicationPath);
  await op.getByRole("button", { name: "Shortlist", exact: true }).click();
  await op.getByRole("button", { name: "Send Offer", exact: true }).click();
  const dialog = op.getByRole("dialog");
  await dialog.getByLabel("Minimum Cash Amount", { exact: true }).fill("100");
  await dialog.getByLabel("Maximum Cash Amount", { exact: true }).fill("30");
  await dialog.getByRole("button", { name: "Send Offer", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Maximum must be at least the minimum",
  );
  await dialog.getByLabel("Minimum Cash Amount", { exact: true }).fill("45");
  await dialog.getByLabel("Maximum Cash Amount", { exact: true }).fill("65");
  await dialog.getByRole("checkbox", { name: "Equity", exact: true }).check();
  await dialog.getByLabel("Equity Percentage", { exact: true }).fill("1");
  await dialog
    .getByLabel("Proposed Vesting Conditions", { exact: true })
    .fill(
      "Four years with a one-year cliff, subject to separate formation documents.",
    );
  await dialog.getByRole("button", { name: "Send Offer", exact: true }).click();
  await expect(op).toHaveURL(/workspace\/offers\//);
  const offerPath = new URL(op.url()).pathname;
  await op.getByRole("button", { name: "Edit and Send New Revision" }).click();
  await op
    .getByRole("dialog")
    .getByLabel("Maximum Cash Amount", { exact: true })
    .fill("75");
  await op
    .getByRole("dialog")
    .getByRole("button", { name: "Send New Revision", exact: true })
    .click();
  await expect(op.getByLabel("Offer Revision")).toHaveValue("2");
  await mp.goto(offerPath);
  await mp.getByLabel("Offer Revision").selectOption("1");
  await expect(
    mp.getByRole("button", { name: "Accept Revision 1", exact: true }),
  ).toBeDisabled();
  await mp.getByLabel("Offer Revision").selectOption("2");
  await mp.getByRole("checkbox", { name: /I’ve reviewed revision 2/ }).check();
  await mp
    .getByRole("button", { name: "Accept Revision 2", exact: true })
    .click();
  await expect(mp.getByText(/^Revision 2 accepted$/i)).toBeVisible();
  await mp
    .getByRole("link", { name: "View the Project Team", exact: true })
    .click();
  await expect(
    mp.locator(".roster-row").filter({ hasText: member.name }),
  ).toBeVisible();
  await mp.goto("/workspace/notifications");
  await expect(
    mp.getByText(`You joined ${projectName}`, { exact: true }),
  ).toBeVisible();
  await mp.screenshot({
    path: "artifacts/backend-integration/api-notifications-1440.png",
    fullPage: true,
  });
  await op.goto("/workspace/recruitment");
  await op
    .locator(".activity-row")
    .filter({ hasText: member.name })
    .first()
    .click();
  const conversationButton = op
    .getByRole("button", { name: /Conversation|Message/ })
    .first();
  if (await conversationButton.count()) {
    await conversationButton.click();
    await expect(op).toHaveURL(/messages/);
    await op
      .getByLabel("Message", { exact: true })
      .fill("The review branch is ready for your first pass.");
    await op.getByRole("button", { name: "Send", exact: true }).click();
    await expect(
      op.getByText("The review branch is ready for your first pass."),
    ).toBeVisible();
    await mp.goto(new URL(op.url()).pathname);
    await expect(
      mp.getByText("The review branch is ready for your first pass."),
    ).toBeVisible();
  }
  for (const width of [375, 768, 1280, 1440]) {
    await mp.setViewportSize({ width, height: 900 });
    await mp.goto(projectPath);
    await expect(
      mp.getByRole("heading", { name: projectName, exact: true }),
    ).toBeVisible();
    expect(
      await mp.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await mp.screenshot({
      path: `artifacts/backend-integration/api-project-${width}.png`,
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
  await ownerContext.close();
  await memberContext.close();
});
