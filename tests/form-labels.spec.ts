import { test, expect, type Page } from "@playwright/test";
async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: `artifacts/form-labels/${name}-${width}.png` });
}
async function checkIds(page: Page) {
  const duplicateIds = await page.locator("[id]").evaluateAll((nodes) => {
    const ids = nodes.map((n) => n.id);
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
  expect(duplicateIds).toEqual([]);
}
test("repeated project and opportunity fields use clean labels with unique associations", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/sign-in?next=/projects/relay/edit?step=6");
  await page.getByRole("button", { name: /Morgan Vale/ }).click();
  await expect(page.locator(".role-editor").first()).toBeVisible();
  const roles = page.locator(".role-editor");
  expect(await roles.count()).toBeGreaterThan(1);
  await roles
    .nth(0)
    .getByLabel("Role Title", { exact: true })
    .fill("Workflow Reviewer");
  await roles
    .nth(1)
    .getByLabel("Role Title", { exact: true })
    .fill("Evaluation Reviewer");
  for (const panel of [roles.nth(0), roles.nth(1)]) {
    const labels = await panel
      .locator("label > span[id],legend")
      .allTextContents();
    expect(labels.filter((t) => /\s\d+$/.test(t.trim()))).toEqual([]);
    await panel.getByText("Role Title", { exact: true }).click();
    await expect(panel.getByLabel("Role Title", { exact: true })).toBeFocused();
    await expect(
      panel.getByRole("searchbox", { name: "Search Disciplines", exact: true }),
    ).toBeVisible();
  }
  await checkIds(page);
  await roles
    .first()
    .getByRole("searchbox", { name: "Search Disciplines", exact: true })
    .fill("Workflow Automation");
  await roles
    .first()
    .getByRole("checkbox", { name: "Workflow Automation", exact: true })
    .check();
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Changes saved.");
  await page.reload();
  await expect(
    roles.first().getByLabel("Role Title", { exact: true }),
  ).toHaveValue("Workflow Reviewer");
  await expect(
    roles.nth(1).getByLabel("Role Title", { exact: true }),
  ).toHaveValue("Evaluation Reviewer");
  await roles
    .first()
    .getByRole("searchbox", { name: "Search Disciplines", exact: true })
    .fill("Workflow Automation");
  await expect(
    roles
      .first()
      .getByRole("checkbox", { name: "Workflow Automation", exact: true }),
  ).toBeChecked();
  await roles.first().scrollIntoViewIfNeeded();
  await capture(page, "roles", 1440);
  await roles
    .first()
    .getByLabel("Role Title", { exact: true })
    .scrollIntoViewIfNeeded();
  await capture(page, "role-title", 375);
  await roles
    .first()
    .getByLabel("Relevant Skills", { exact: true })
    .scrollIntoViewIfNeeded();
  await capture(page, "role-scope", 375);
  await page.goto("/projects/relay/edit?step=2");
  await page
    .getByRole("button", { name: "Add Evidence Artifact", exact: true })
    .click();
  const artifact = page.locator(".evidence-editor").last();
  await artifact
    .getByLabel("Artifact Title", { exact: true })
    .fill("Additional Architecture Evidence");
  for (const panel of await page.locator(".evidence-editor").all()) {
    const labels = await panel.locator("label > span[id]").allTextContents();
    expect(labels.filter((t) => /\s\d+$/.test(t.trim()))).toEqual([]);
  }
  await checkIds(page);
  await artifact
    .getByLabel("Artifact Title", { exact: true })
    .scrollIntoViewIfNeeded();
  await capture(page, "evidence", 375);
  await page
    .getByRole("button", {
      name: "Remove Additional Architecture Evidence",
      exact: true,
    })
    .click();
  await page.goto("/workspace/offers/offer-eli");
  await page
    .getByRole("button", { name: "Edit and Send New Revision", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  expect(await dialog.locator(".opportunity-row").count()).toBeGreaterThan(1);
  for (const row of await dialog.locator(".opportunity-row").all()) {
    await expect(row.getByLabel("Opportunity", { exact: true })).toBeVisible();
    await expect(row.getByLabel("Availability", { exact: true })).toBeVisible();
    await expect(
      row.getByLabel("Opportunity Conditions", { exact: true }),
    ).toBeVisible();
  }
  await checkIds(page);
  await dialog.locator(".opportunity-row").last().scrollIntoViewIfNeeded();
  await capture(page, "opportunities", 375);
  expect(errors).toEqual([]);
});
