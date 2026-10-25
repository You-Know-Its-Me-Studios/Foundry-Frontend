import { test, expect, type Page } from "@playwright/test";
const demo = "http://localhost:5176",
  api = "http://localhost:3001/api/showcase/domain";
test.describe.configure({ mode: "serial" });
test.beforeAll(async ({ request }) => {
  const s = await (
    await request.get(api + "/auth/session", { headers: { Origin: demo } })
  ).json();
  const reset = await request.post(api + "/preview/reset", {
    headers: { Origin: demo, "X-CSRF-Token": s.csrfToken },
    data: { confirm: true },
  });
  expect(reset.ok()).toBe(true);
});
const errors: string[] = [];
async function enter(
  page: Page,
  persona: "Contributor" | "Project Owner" | "Moderator",
  next = "/workspace",
) {
  await page.goto(`${demo}/sign-in?next=${encodeURIComponent(next)}`);
  await page
    .locator(".persona-card")
    .filter({ hasText: new RegExp(persona, "i") })
    .click();
  await expect(page).toHaveURL(demo + next);
}
async function read(page: Page, path: string) {
  const r = await page.request.get(api + path);
  expect(r.ok()).toBe(true);
  return r.json();
}
async function send(page: Page, path: string, input: object) {
  const s = await read(page, "/auth/session");
  return page.request.post(api + path, {
    headers: { Origin: demo, "X-CSRF-Token": s.csrfToken },
    data: input,
  });
}
async function screenshot(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.screenshot({
    path: `artifacts/expansion/${name}-${width}.png`,
    fullPage: true,
  });
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => errors.push(e.message));
});
test("live and demo remain separate and public layouts work at all target widths", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Find the right people for your project.",
    }),
  ).toBeVisible();
  await expect(page.locator(".demo-ribbon")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Afterlight", exact: true }),
  ).toHaveCount(0);
  await screenshot(page, "live-home", 1440);
  await page.goto(demo);
  await expect(
    page.getByRole("heading", { name: "Afterlight", exact: true }),
  ).toBeVisible();
  for (const width of [1440, 1280, 768, 375])
    await screenshot(page, "demo-home", width);
  await page.goto(demo + "/learning");
  await expect(page.locator(".learning-card")).toHaveCount(8);
  for (const width of [1440, 768, 375])
    await screenshot(page, "learning", width);
  await page.locator(".learning-filters summary").click();
  await page
    .getByLabel("Search", { exact: true })
    .fill("no matching resource sample");
  await expect(
    page.getByRole("heading", { name: "No Matching Results" }),
  ).toBeVisible();
  await screenshot(page, "learning-empty", 375);
  expect(errors).toEqual([]);
});
test("demo purchases, recovery, membership, product delivery and refund use persisted state", async ({
  page,
}) => {
  await enter(page, "Contributor", "/pricing");
  await page
    .getByRole("button", { name: "Review Credit Pack", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Continue to Demo Checkout", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Demo Checkout", exact: true }),
  ).toBeVisible();
  await screenshot(page, "checkout-pending", 1440);
  await page
    .getByRole("button", { name: "Simulate a Decline", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Demo payment declined");
  await screenshot(page, "checkout-error", 375);
  await page
    .getByRole("button", { name: "Confirm Demo Payment", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "30 Introductions Available" }),
  ).toBeVisible();
  await page.reload();
  expect((await read(page, "/commerce/account")).entitlements.purchased).toBe(
    20,
  );
  await page.goto(demo + "/pricing");
  await page.getByRole("button", { name: "Try Plus in the Demo" }).click();
  await page.getByRole("button", { name: "Continue to Demo Checkout" }).click();
  await page.getByRole("button", { name: "Confirm Demo Payment" }).click();
  await expect(
    page.getByRole("heading", { name: "Foundry Plus", exact: true }),
  ).toBeVisible();
  await screenshot(page, "billing-plus", 1440);
  await page.goto(demo + "/products/demo-component-kit");
  await page.getByRole("button", { name: "Review Product Purchase" }).click();
  await page.getByRole("button", { name: "Continue to Demo Checkout" }).click();
  await page.getByRole("button", { name: "Confirm Demo Payment" }).click();
  await expect(page).toHaveURL(/workspace\/billing/);
  await expect(
    page.locator(".order-row").filter({ hasText: "Demo Component Review Kit" }),
  ).toContainText("Paid");
  const account = await read(page, "/commerce/account"),
    product = account.orders.find((o: any) => o.kind === "product");
  expect(product.status).toBe("paid");
  const file = await read(
    page,
    "/community/products/demo-component-kit/download/demo-product-v1",
  );
  expect((await page.request.get(file.url)).ok()).toBe(true);
  await enter(page, "Project Owner", "/workspace/billing");
  const orderRow = page
    .locator(".order-row")
    .filter({ hasText: "Demo Component Review Kit" });
  await orderRow
    .getByRole("button", { name: "Request or Approve Refund" })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Reason", { exact: true })
    .fill("Refund this sample product purchase after testing its delivery.");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Submit Refund Review" })
    .click();
  await expect(orderRow).toContainText("Refunded");
  await page.goto(demo + "/administration");
  await expect(
    page.getByRole("heading", { name: "Administration", exact: true }),
  ).toBeVisible();
  await screenshot(page, "administration", 1440);
  await screenshot(page, "administration", 375);
  await enter(page, "Contributor", "/workspace/billing");
  expect(
    (
      await page.request.get(
        api + "/community/products/demo-component-kit/download/demo-product-v1",
      )
    ).status(),
  ).toBe(403);
  await page
    .getByRole("button", { name: "Cancel Membership", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel Renewal", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await read(page, "/commerce/account")).subscription.cancelAtPeriodEnd,
    )
    .toBe(true);
  await screenshot(page, "billing-cancelled", 375);
  expect(errors).toEqual([]);
});
test("screening customization, learning publication and professional portfolio preserve edits", async ({
  page,
}) => {
  await enter(
    page,
    "Project Owner",
    "/workspace/editor/rolePlans/new?projectId=threadline&roleId=role-threadline-2",
  );
  await page
    .getByLabel("Title", { exact: true })
    .fill("Threadline Evidence Review Opening");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "Own the first evidence-to-decision review and document the behavior of missing source references.",
    );
  await page
    .getByLabel("First Useful Deliverable", { exact: true })
    .fill(
      "A reviewed source-to-decision trace with keyboard and recovery behavior recorded.",
    );
  await page
    .getByLabel("Use a Screening Template")
    .selectOption("screening-software");
  await expect(page.locator(".screening-question")).toHaveCount(0);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL(/community\/rolePlans\//);
  await expect(
    page.getByRole("heading", { name: "Screening", exact: true }),
  ).toBeVisible();
  await screenshot(page, "screening-plan", 1440);
  await page.goto(demo + "/workspace/editor/resources/new");
  await page
    .getByLabel("Title", { exact: true })
    .fill("Reviewing a Recovery Trace");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "A worked review of a draft-preserving recovery interaction and the evidence needed before release.",
    );
  await page.getByRole("button", { name: "Add Section", exact: true }).click();
  await page
    .getByLabel("Contents", { exact: true })
    .fill("A recovery trace and repeatable verification checklist");
  await page
    .getByLabel("Heading", { exact: true })
    .fill("Check the Failure Boundary");
  await page
    .getByLabel("Content", { exact: true })
    .fill(
      "Trace a submitted draft through its failed save, retry and confirmed response. Keep the draft visible while a request is pending, then record which identifier prevents a second submission. Reproduce a disconnected session and an unavailable destination before accepting the interaction. A reviewer should link each observation to the exact interface state and distinguish the observed result from the proposed correction. Save the trace alongside the release checklist so the next contributor can repeat it.",
    );
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL(/learning\/resources-/);
  await expect(
    page.getByRole("heading", {
      name: "Check the Failure Boundary",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Check the Failure Boundary",
      exact: true,
    }),
  ).toBeVisible();
  await screenshot(page, "authored-resource", 768);
  await enter(page, "Contributor", "/workspace/editor/portfolios/new");
  await page
    .getByLabel("Title", { exact: true })
    .fill("Avery’s Selected Interface Work");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "A curated selection of shipped interface states, review examples and design decisions.",
    );
  await page
    .getByLabel("Presentation", { exact: true })
    .selectOption("compact");
  await page
    .getByRole("group", { name: "Selected Work", exact: true })
    .getByRole("checkbox")
    .first()
    .check();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL(/community\/portfolios\//);
  await page.goto(demo + "/portfolio/avery");
  await expect(
    page.getByRole("heading", { name: "Avery Chen", exact: true }),
  ).toBeVisible();
  await screenshot(page, "portfolio", 1440);
  await screenshot(page, "portfolio", 375);
  await page.goto(demo + "/workspace/publishing");
  await page.getByLabel("Domain You Own").fill("avery.demo.example.test");
  await page.getByRole("button", { name: "Start Ownership Check" }).click();
  await expect(page.getByText("DNS Records", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Simulate Domain Verification" })
    .click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  await screenshot(page, "publishing-domain", 1440);
  expect(errors).toEqual([]);
});
test("targeted failure retains profile input and demo messages appear for the other persona", async ({
  page,
}) => {
  await enter(page, "Contributor", "/workspace/settings");
  await send(page, "/preview/configure", { failNext: "profiles.update" });
  await page
    .getByLabel("Headline", { exact: true })
    .fill(
      "I review recovery flows and preserve the evidence behind each decision.",
    );
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("failed before saving");
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "I review recovery flows and preserve the evidence behind each decision.",
  );
  await screenshot(page, "profile-error-preserved", 375);
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Profile and preferences saved.",
  );
  await page.reload();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "I review recovery flows and preserve the evidence behind each decision.",
  );
  const view = await read(page, "/view"),
    thread = view.conversations.find(
      (c: any) =>
        c.participantIds.includes("avery") &&
        c.participantIds.includes("morgan"),
    );
  expect(thread).toBeTruthy();
  await page.goto(demo + `/workspace/messages/${thread.id}`);
  await page
    .getByLabel("Message", { exact: true })
    .fill("The recovery trace is ready for your review in this demo.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    page
      .locator(".message-history")
      .getByText("The recovery trace is ready for your review in this demo.", {
        exact: true,
      }),
  ).toBeVisible();
  await enter(page, "Project Owner", `/workspace/messages/${thread.id}`);
  await expect(
    page
      .locator(".message-history")
      .getByText("The recovery trace is ready for your review in this demo.", {
        exact: true,
      }),
  ).toBeVisible();
  await screenshot(page, "messages-other-persona", 375);
  expect(errors).toEqual([]);
});
