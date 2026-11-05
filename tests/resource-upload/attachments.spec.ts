import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

for (const mode of ["existing", "new"] as const) test(`${mode} inspected ZIP attaches, clears validation, stops polling and persists through publish`, async ({ page }) => {
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  const id = fixture.drafts[mode === "existing" ? 0 : 1];
  const statuses: string[] = [];
  page.on("request", request => { if (/\/api\/media\/[^/]+\/status$/.test(new URL(request.url()).pathname)) statuses.push(request.url()); });
  const editor = `/workspace/editor/resources/${id}`;
  await page.goto(`/sign-in?next=${encodeURIComponent(editor)}`);
  await page.getByLabel("Email", { exact: true }).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add File Version", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add File Version", exact: true }).click();
  const version = page.locator('[data-resource-field="files.0"]');
  await version.getByLabel("Version", { exact: true }).fill("1.0");
  await version.getByLabel("Release Notes", { exact: true }).fill("Preserve these entered release notes.");
  await page.getByRole("button", { name: "Publish Resource", exact: true }).click();
  await expect(version.getByText("Attach a file to this file version or remove the empty file-version entry.", { exact: true })).toBeVisible();
  let attachedId = fixture.existingId;
  if (mode === "existing") {
    await version.getByRole("button", { name: "Choose From My Files", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: /react-browser-app-starter-kit.zip/ }).click();
  } else {
    await version.getByRole("button", { name: "File", exact: true }).click();
    const uploadResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/api/media" && response.request().method() === "POST");
    await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "react-browser-app-starter-kit.zip", mimeType: "application/zip", buffer: Buffer.from(fixture.sample, "base64") });
    const uploaded = await (await uploadResponse).json(); attachedId = uploaded.id;
    expect(uploaded.inspectionState).toBe("pending");
    await expect(page.getByRole("dialog").getByText("Inspection Passed", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
  }
  await expect(version).toContainText("Attached · Ready");
  await expect(version.getByText("Attach a file to this file version or remove the empty file-version entry.", { exact: true })).toHaveCount(0);
  await expect(page.locator(".editor-record-invalid,.editor-fieldset-invalid,.field-invalid")).toHaveCount(0);
  await expect(version.getByLabel("Release Notes", { exact: true })).toHaveValue("Preserve these entered release notes.");
  await page.waitForTimeout(600);
  const count = statuses.length;
  await page.waitForTimeout(4500);
  expect(statuses.length, "terminal inspection must stop status polling").toBe(count);
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(version).toContainText("Attached · Ready");
  await expect(version.getByLabel("Release Notes", { exact: true })).toHaveValue("Preserve these entered release notes.");
  await mkdir("artifacts/resource-upload", { recursive: true });
  await version.screenshot({ path: `artifacts/resource-upload/${mode}-attached.png` });
  await page.getByRole("button", { name: "Publish Resource", exact: true }).click();
  await expect(page).not.toHaveURL(/workspace\/editor/);
  const records = await (await page.request.get("http://localhost:3018/records")).json();
  const record = records.find((item: {id: string}) => item.id === id);
  expect(record.state).toBe("published");
  expect(record.files[0].mediaId).toBe(attachedId);
  expect(record.files[0].notes).toBe("Preserve these entered release notes.");
  console.log(JSON.stringify({ mode, attachedId, statusRequestsBeforeSave: count, saved: true, published: true }));
});

test("pending and blocked status responses never attach a file or keep polling after a terminal result", async ({ page }) => {
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  await page.goto(`/sign-in?next=${encodeURIComponent(`/workspace/editor/resources/${fixture.drafts[2]}`)}`);
  await page.getByLabel("Email", { exact: true }).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.getByRole("button", { name: "Add File Version", exact: true }).click();
  await page.getByRole("button", { name: "Publish Resource", exact: true }).click();
  const version = page.locator('[data-resource-field="files.0"]');
  const url = `http://localhost:3017/api/media/${fixture.existingId}/status`;
  const original = await (await page.request.get(url, { headers: { "X-Foundry-App": "foundry" } })).json();
  for (const result of [
    { inspectionState: "threat_detected", label: "Threat Detected" },
    { inspectionState: "review_required", label: "Review Required" },
    { inspectionState: "failed", label: "Inspection Failed" },
    { inspectionState: "passed", scanState: "rejected", label: "File Rejected" },
  ]) {
    let calls = 0;
    // Response fixtures exercise UI decisions only; no stored verdict is changed.
    await page.route(url, async route => {
      calls++;
      await route.fulfill({ json: { ...original, ...result, ...(calls === 1 ? { inspectionState: "inspecting", scanState: undefined } : {}) } });
    });
    await version.getByRole("button", { name: "Choose From My Files", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: /react-browser-app-starter-kit.zip/ }).click();
    await expect(version.locator(".attachment-preview")).toContainText(result.label);
    await expect(version).not.toContainText("Attached · Ready");
    await expect(version.getByText("Attach a file to this file version or remove the empty file-version entry.", { exact: true })).toBeVisible();
    const count = calls;
    await page.waitForTimeout(2400);
    expect(calls).toBe(count);
    await page.unroute(url);
  }
});
