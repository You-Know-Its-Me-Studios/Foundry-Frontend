import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { resolve } from "node:path";
const suffix = Date.now().toString(36),
  projectName = `Browser Review Queue ${suffix}`,
  password = "Browser integration password 2026";
test.describe.configure({ mode: "serial" });
let createdProjectPath = "";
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
  const ownerContext = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    memberContext = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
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
  await op
    .getByLabel("Artifact Title", { exact: true })
    .fill("Review Queue Architecture");
  await op
    .getByLabel("Artifact Description")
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
  await op.getByLabel("Role Title", { exact: true }).fill("Frontend Reviewer");
  await op
    .getByLabel("Relevant Skills", { exact: true })
    .fill("React, TypeScript");
  await op
    .getByLabel("Role Scope", { exact: true })
    .fill(
      "Own keyboard navigation through the review queue and source inspector.",
    );
  await op
    .getByLabel("Responsibilities", { exact: true })
    .fill(
      "Implement focus movement and preserve selection across review states.",
    );
  await op.getByRole("button", { name: "Continue", exact: true }).click();
  await op
    .getByRole("button", { name: "Publish Project", exact: true })
    .click();
  await expect(op).toHaveURL(/projects\/project-[^/]+$/);
  const projectPath = new URL(op.url()).pathname;
  createdProjectPath = projectPath;
  await expect(
    op.getByRole("link", { name: "Open Stored Artifact", exact: true }),
  ).toBeVisible();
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
  const conversationButton = op.getByRole("button", { name: "Open conversation in Alloy (opens in a new tab)", exact: true });
  const originalPage = op.url();
  const popupOpened = op.waitForEvent("popup");
  await conversationButton.click();
  const alloy = await popupOpened;
  await expect(alloy).toHaveURL(/\/alloy\/messages\//);
  expect(await alloy.evaluate(() => window.opener)).toBeNull();
  await expect(op).toHaveURL(originalPage);
  await alloy.getByLabel("Message", { exact: true }).fill("The review branch is ready for your first pass.");
  let failed = false;
  await alloy.route("**/api/alloy/conversations/*/messages", (route) => {
    if (!failed && route.request().method() === "POST") {
      failed = true;
      return route.abort("failed");
    }
    return route.continue();
  });
  await alloy.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(alloy.getByText("Not sent", { exact: true })).toBeVisible();
  await expect(alloy.getByLabel("Message", { exact: true })).toHaveValue("The review branch is ready for your first pass.");
  await alloy.getByRole("button", { name: "Retry message", exact: true }).click();
  await expect(alloy.locator(".alloy-message-text").filter({ hasText: "The review branch is ready for your first pass." })).toHaveCount(1);
  const conversationId = new URL(alloy.url()).pathname.split("/").at(-1);
  const otherView = await mp.request.get(`http://localhost:3001/api/alloy/conversations/${conversationId}`);
  expect(otherView.ok(), await otherView.text()).toBe(true);
  expect((await otherView.json()).messages).toEqual(expect.arrayContaining([expect.objectContaining({ body: "The review branch is ready for your first pass." })]));
  await alloy.close();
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
    await expect(
      mp.getByRole("link", { name: "Open Stored Artifact", exact: true }),
    ).toBeVisible();
    await mp.screenshot({
      path: `artifacts/backend-integration/api-project-${width}.png`,
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
  await ownerContext.close();
  await memberContext.close();
});

test("real API: experience, invitations, uploads, saved items and published updates", async ({
  browser,
}) => {
  const oc = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    rc = await browser.newContext({ viewport: { width: 1440, height: 1000 } }),
    op = await oc.newPage(),
    rp = await rc.newPage();
  const recipient = {
    name: `Invited Collaborator ${suffix}`,
    handle: `invited_${suffix}`,
    email: `invited_${suffix}@example.test`,
  };
  await register(rp, recipient);
  await op.goto("/sign-in");
  await op.getByLabel("Email", { exact: true }).fill(owner.email);
  await op.getByLabel("Password", { exact: true }).fill(password);
  await op.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(op).toHaveURL(/workspace$/);
  await rp.goto("/workspace/settings?tab=experience");
  await rp
    .getByRole("button", { name: "Add Tool or Technology", exact: true })
    .click();
  await rp.getByLabel("Tool or Technology", { exact: true }).fill("Ollama");
  await rp.getByLabel("Started Using", { exact: true }).fill("2024-01");
  await rp.getByLabel("Active Months", { exact: true }).fill("24");
  await rp
    .getByLabel("Self-Assessed Proficiency", { exact: true })
    .selectOption("confident");
  await rp
    .getByLabel("What I Use It For", { exact: true })
    .fill("Run local models against reproducible evaluation cases.");
  await rp.getByRole("button", { name: "Add Position", exact: true }).click();
  await rp.getByLabel("Role", { exact: true }).fill("Evaluation Engineer");
  await rp
    .getByLabel("Organization, Studio or Independent Work", { exact: true })
    .fill("Independent Sample Work");
  await rp.getByLabel("Start Date", { exact: true }).fill("2024-01");
  await rp
    .getByLabel("Responsibilities", { exact: true })
    .fill("Implement and review model evaluation cases.");
  await rp
    .getByLabel("Specific Accomplishments or Contributions", { exact: true })
    .fill(
      "Built a reproducible local evaluation runner and documented failure cases.",
    );
  await rp.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(rp.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  await rp.reload();
  await expect(rp.getByText("Ollama", { exact: true }).first()).toBeVisible();
  await rp.getByRole("button", { name: "Portfolio", exact: true }).click();
  await rp.getByRole("button", { name: "Add Case Study", exact: true }).click();
  await rp
    .getByLabel("Case Study Title", { exact: true })
    .fill("Interface Capture");
  await rp
    .getByLabel("Contribution & Result", { exact: true })
    .fill(
      "A sample image attachment used to verify portfolio upload and replacement.",
    );
  await rp
    .getByLabel("Upload Supporting Material")
    .setInputFiles(resolve("public/media/foundry-mark.webp"));
  await expect(rp.getByText(/foundry-mark.webp · Stored/)).toBeVisible();
  await rp.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(rp.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  const original = await rp.evaluate(async () => {
    const d = await (
      await fetch("http://localhost:3001/api/view", { credentials: "include" })
    ).json();
    return d.profiles.find((p: any) => p.id === d.session.profileId)
      .portfolio[0].mediaId as string;
  });
  const popupPromise = rp.waitForEvent("popup");
  await rp.getByRole("link", { name: "Open Attachment", exact: true }).click();
  const popup = await popupPromise;
  await expect.poll(() => popup.url().startsWith("https://")).toBe(true);
  await expect
    .poll(() =>
      popup.evaluate(() =>
        Array.from(document.images).some((i) => i.naturalWidth > 0),
      ),
    )
    .toBe(true);
  await popup.close();
  await rp
    .getByLabel("Upload Supporting Material")
    .setInputFiles(resolve("public/media/avery.webp"));
  await expect(rp.getByText(/avery.webp · Stored/)).toBeVisible();
  await rp.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(rp.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  await rp.goto("/workspace/account");
  await rp
    .locator(`[data-media-id="${original}"]`)
    .getByRole("button", { name: /Delete/ })
    .click();
  await rp
    .getByRole("dialog")
    .getByRole("button", { name: "Delete Attachment", exact: true })
    .click();
  await expect(rp.locator(`[data-media-id="${original}"]`)).toHaveCount(0);
  await rp.screenshot({
    path: "artifacts/backend-integration/api-uploads-1440.png",
    fullPage: true,
  });
  await op.goto(`${createdProjectPath}/edit`);
  await op.getByRole("button", { name: "7 Open Roles", exact: true }).click();
  await op.getByLabel("Seats", { exact: true }).fill("2");
  await op.getByLabel("Role Status", { exact: true }).selectOption("open");
  await op.getByRole("button", { name: "8 Publish", exact: true }).click();
  await op
    .getByLabel("Recruitment Status", { exact: true })
    .selectOption("active");
  await op
    .getByRole("button", { name: "Save Changes", exact: true })
    .first()
    .click();
  await expect(op.locator(".toast")).toContainText("saved");
  await op.goto(
    `/people?search=${encodeURIComponent(recipient.name)}&technology=Ollama&proficiency=confident`,
  );
  await expect(op.locator(".person-card")).toHaveCount(1);
  await op.getByRole("link", { name: "View Profile", exact: true }).click();
  const recipientPath = new URL(op.url()).pathname;
  await op
    .getByRole("button", { name: "Invite to Project", exact: true })
    .click();
  await op
    .getByLabel("Personal Invitation")
    .fill(
      "Your local model evaluation work would help us review this queue. Can we discuss the test cases and availability?",
    );
  await op
    .getByRole("button", { name: "Send Invitation", exact: true })
    .click();
  await expect(op).toHaveURL(/workspace\/invitations\//);
  const invitationPath = new URL(op.url()).pathname;
  await rp.goto(invitationPath);
  const invitationPopup = rp.waitForEvent("popup");
  await rp.getByRole("button", { name: "Accept a Conversation (opens Alloy in a new tab)", exact: true }).click();
  const invitedConversation = await invitationPopup;
  await expect(invitedConversation).toHaveURL(/\/alloy\/messages\//);
  await expect(invitedConversation.getByLabel("Message", { exact: true })).toBeVisible();
  expect(await invitedConversation.evaluate(() => window.opener)).toBeNull();
  await expect(rp).toHaveURL(new RegExp(invitationPath + "$"));
  await invitedConversation.close();
  const memberships = await rp.evaluate(async () => {
    const d = await (
      await fetch("http://localhost:3001/api/view", { credentials: "include" })
    ).json();
    return d.memberships.filter((m: any) => m.profileId === d.session.profileId)
      .length;
  });
  expect(memberships).toBe(0);
  await rp.goto(createdProjectPath);
  await rp.getByRole("button", { name: "Save project", exact: true }).click();
  await rp.getByRole("button", { name: "Follow Updates", exact: true }).click();
  await rp.reload();
  await expect(
    rp.getByRole("button", { name: "Unsave project", exact: true }),
  ).toBeVisible();
  await op.goto(recipientPath);
  await op.getByRole("button", { name: "Save person", exact: true }).click();
  await op.reload();
  await expect(
    op.getByRole("button", { name: "Unsave person", exact: true }),
  ).toBeVisible();
  const projectId = createdProjectPath.split("/").at(-1)!;
  await op.goto(`/manage/${projectId}/updates`);
  await op
    .getByLabel("Update Title", { exact: true })
    .fill("Keyboard Review Complete");
  await op
    .getByLabel("Progress and Next Steps", { exact: true })
    .fill(
      "The source inspector now supports complete keyboard navigation and preserves selection across review decisions.",
    );
  await op.getByRole("button", { name: "Publish Update", exact: true }).click();
  await rp.goto(createdProjectPath);
  await expect(
    rp.getByRole("heading", { name: "Keyboard Review Complete", exact: true }),
  ).toBeVisible();
  await op.goto(`/manage/${projectId}/settings`);
  await op
    .getByRole("button", { name: "Pause Recruitment", exact: true })
    .click();
  await op
    .getByRole("dialog")
    .getByRole("button", { name: "Pause Recruitment", exact: true })
    .click();
  await rp.goto(createdProjectPath);
  await expect(rp.getByText("Paused", { exact: true }).first()).toBeVisible();
  for (const width of [375, 768, 1280, 1440]) {
    await op.setViewportSize({ width, height: 900 });
    await op.goto(recipientPath);
    await expect(
      op.getByRole("heading", { name: recipient.name, exact: true }),
    ).toBeVisible();
    expect(
      await op.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await op.screenshot({
      path: `artifacts/backend-integration/api-professional-profile-${width}.png`,
      fullPage: true,
    });
  }
  await oc.close();
  await rc.close();
});
