import { test, expect, request as apiRequest, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

async function login(page: Page, route: string, fixture: any) {
  await page.goto(`/sign-in?next=${encodeURIComponent(route)}`);
  await page.getByLabel("Email", { exact: true }).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add File Version", exact: true })).toBeVisible();
}

const thumbnail = (page: Page) => page.locator('fieldset[data-field="thumbnailMediaId"]');
async function uploadImage(page: Page, bytes: string, filename: string) {
  await thumbnail(page).getByRole("button", { name: "Thumbnail", exact: true }).click();
  const response = page.waitForResponse(response => new URL(response.url()).pathname === "/api/media" && response.request().method() === "POST");
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: filename, mimeType: "image/png", buffer: Buffer.from(bytes, "base64") });
  const media = await (await response).json();
  await expect(page.getByRole("dialog").getByText("Inspection Passed", { exact: true }).last()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(thumbnail(page)).toContainText("Attached · Ready");
  const preview = page.getByRole("img", { name: "Resource thumbnail preview", exact: true });
  await expect(preview).toHaveAttribute("data-media-state", "loaded");
  await expect(preview).toHaveAttribute("src", new RegExp(media.id));
  return media.id;
}

test("new and subsequent draft saves retain scroll, content and files; thumbnail is required only to publish", async ({ page }) => {
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  await login(page, "/workspace/editor/resources/new", fixture);
  await page.getByLabel("Title", { exact: true }).fill("Thumbnail and scroll resource");
  await page.getByLabel("Summary", { exact: true }).fill("A resource for verifying thumbnail publishing, draft persistence and preserving the current editing position.");
  await page.getByLabel("Contents", { exact: true }).fill("Starter files and useful documentation");
  await page.getByRole("button", { name: "Add File Version", exact: true }).click();
  const version = page.locator('[data-resource-field="files.0"]');
  await version.getByLabel("Version", { exact: true }).fill("1.0");
  await version.getByLabel("Release Notes", { exact: true }).fill("Entered notes survive both draft saves.");
  await version.getByRole("button", { name: "Choose From My Files", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /react-browser-app-starter-kit.zip/ }).click();
  await expect(version).toContainText("Attached · Ready");
  await page.getByRole("button", { name: "Save Draft", exact: true }).scrollIntoViewIfNeeded();
  const firstBefore = await page.evaluate(() => window.scrollY);
  expect(firstBefore).toBeGreaterThan(1000);
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect(page).not.toHaveURL(/resources\/new/);
  await page.waitForTimeout(350);
  const firstAfter = await page.evaluate(() => window.scrollY);
  expect(Math.abs(firstAfter - firstBefore)).toBeLessThan(5);
  await expect(version).toContainText("Attached · Ready");
  await expect(version.getByLabel("Release Notes", { exact: true })).toHaveValue("Entered notes survive both draft saves.");
  await version.getByLabel("Release Notes", { exact: true }).fill("Updated notes survive a subsequent save.");
  await page.getByRole("button", { name: "Save Changes", exact: true }).scrollIntoViewIfNeeded();
  const secondBefore = await page.evaluate(() => window.scrollY);
  const saved = page.waitForResponse(response => /\/api\/community\/resources\//.test(response.url()) && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByRole("button", { name: "Save Changes", exact: true })).toBeEnabled();
  const secondAfter = await page.evaluate(() => window.scrollY);
  expect(Math.abs(secondAfter - secondBefore)).toBeLessThan(5);
  const editorUrl = page.url();
  const id = new URL(editorUrl).pathname.split("/").at(-1);
  const records = await (await page.request.get("http://localhost:3018/records")).json();
  expect(records.find((record: any) => record.id === id)).toMatchObject({ state: "draft", files: [{ mediaId: fixture.existingId, notes: "Updated notes survive a subsequent save." }] });
  const session = await (await page.request.get("http://localhost:3017/api/auth/session", { headers: { "X-Foundry-App": "foundry" } })).json();
  const missingThumbnail = await page.request.post(`http://localhost:3017/api/community/resources/${id}/actions`, { headers: { "X-Foundry-App": "foundry", "X-CSRF-Token": session.csrfToken, Origin: "http://localhost:5187" }, data: { action: "publish", input: {} } });
  expect(missingThumbnail.status()).toBe(422);
  expect(await missingThumbnail.json()).toMatchObject({ error: { fields: { thumbnailMediaId: expect.stringMatching(/Add a thumbnail.*before publishing/) } } });
  await page.getByRole("button", { name: "Publish Resource", exact: true }).click();
  await expect(thumbnail(page)).toHaveClass(/editor-fieldset-invalid/);
  await expect(thumbnail(page).getByText("Add a thumbnail before publishing this resource.", { exact: true })).toBeVisible();
  await expect(thumbnail(page).getByRole("button", { name: "Thumbnail", exact: true })).toBeFocused();
  await mkdir("artifacts/resource-upload", { recursive: true });
  await page.screenshot({ path: "artifacts/resource-upload/thumbnail-required.png" });
  const firstImage = await uploadImage(page, fixture.image, "first-thumbnail.png");
  await expect(thumbnail(page)).not.toHaveClass(/editor-fieldset-invalid/);
  await thumbnail(page).getByRole("button", { name: "Remove Image 1", exact: true }).click();
  await expect(page.getByRole("img", { name: "Resource thumbnail preview", exact: true })).toHaveCount(0);
  await expect(thumbnail(page)).not.toContainText("Attached · Ready");
  const secondImage = await uploadImage(page, fixture.replacementImage, "replacement-thumbnail.png");
  expect(secondImage).not.toBe(firstImage);
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Changes", exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("img", { name: "Resource thumbnail preview", exact: true })).toHaveAttribute("data-media-state", "loaded");
  await expect(page.getByRole("img", { name: "Resource thumbnail preview", exact: true })).toHaveAttribute("src", new RegExp(secondImage));
  const previewSize = await page.getByRole("img", { name: "Resource thumbnail preview", exact: true }).boundingBox();
  expect(previewSize!.width / previewSize!.height).toBeCloseTo(2.5, 1);
  const metadata = await (await page.request.get(`http://localhost:3017/api/media/${secondImage}/status`, { headers: { "X-Foundry-App": "foundry" } })).json();
  const publicImageUrl = `http://localhost:3017/api/presentation-images/${secondImage}/${metadata.image.version}/768.webp`;
  expect((await page.request.get(publicImageUrl)).status()).toBe(404);
  const privateImageUrl = `http://localhost:3017/api/media/${secondImage}/image/768?app=foundry`;
  expect((await page.request.get(privateImageUrl)).status()).toBe(200);
  const anonymous = await apiRequest.newContext();
  try { expect((await anonymous.get(privateImageUrl)).status()).toBe(404); }
  finally { await anonymous.dispose(); }
  await thumbnail(page).screenshot({ path: "artifacts/resource-upload/thumbnail-preview.png" });
  await page.getByRole("button", { name: "Publish Resource", exact: true }).click();
  await expect(page).not.toHaveURL(/workspace\/editor/);
  const publishedImage = await page.request.get(publicImageUrl);
  expect(publishedImage.status()).toBe(200);
  expect(publishedImage.headers()["content-type"]).toContain("image/webp");
  await page.goto("/learning/resources");
  const card = page.locator(".browse-card").filter({ hasText: "Thumbnail and scroll resource" });
  await expect(card.locator("img")).toHaveAttribute("data-media-state", "loaded");
  await expect(card.locator("img")).toHaveAttribute("srcset", /\.webp/);
  await card.screenshot({ path: "artifacts/resource-upload/resource-thumbnail-card.png" });
  console.log(JSON.stringify({ firstBefore, firstAfter, secondBefore, secondAfter, resourceId: id, thumbnailId: secondImage, cardLoaded: true }));
});

test("first draft save during thumbnail inspection keeps the pending upload attached to that editor", async ({ page }) => {
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  await login(page, "/workspace/editor/resources/new", fixture);
  await page.getByLabel("Title", { exact: true }).fill("Save during thumbnail inspection");
  await thumbnail(page).getByRole("button", { name: "Thumbnail", exact: true }).click();
  const upload = page.waitForResponse(response => new URL(response.url()).pathname === "/api/media" && response.request().method() === "POST");
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "save-during-inspection.png", mimeType: "image/png", buffer: Buffer.from(fixture.image, "base64") });
  const uploaded = await (await upload).json();
  expect(uploaded.inspectionState).toBe("pending");
  await page.keyboard.press("Escape");
  await expect(thumbnail(page)).not.toContainText("Attached · Ready");
  let releaseSave!: () => void;
  const savedResponse = new Promise<void>(resolve => { releaseSave = resolve; });
  await page.route("**/api/community/resources", async route => {
    if (route.request().method() !== "POST") { await route.continue(); return; }
    const response = await route.fetch();
    await savedResponse;
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(thumbnail(page)).toContainText("Attached · Ready");
  await expect(page.getByRole("img", { name: "Resource thumbnail preview", exact: true })).toHaveAttribute("src", new RegExp(uploaded.id));
  releaseSave();
  await expect(page).not.toHaveURL(/resources\/new/);
  const id = new URL(page.url()).pathname.split("/").at(-1);
  await expect(page.getByText("Draft saved. New changes are ready to save.", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Resource thumbnail preview", exact: true })).toHaveAttribute("src", new RegExp(uploaded.id));
  const save = page.waitForResponse(response => response.url().includes(`/community/resources/${id}`) && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  expect((await save).status()).toBe(200);
  const record = (await (await page.request.get("http://localhost:3018/records")).json()).find((row: any) => row.id === id);
  expect(record).toMatchObject({ state: "draft", thumbnailMediaId: uploaded.id });
});

test("existing published resource accepts a thumbnail without changing publication, files or content", async ({ page }) => {
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  const before = (await (await page.request.get("http://localhost:3018/records")).json()).find((record: any) => record.id === fixture.publishedId);
  await login(page, `/workspace/editor/resources/${fixture.publishedId}`, fixture);
  await thumbnail(page).getByRole("button", { name: "Choose From My Files", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /resource-thumbnail.png/ }).click();
  await expect(thumbnail(page)).toContainText("Attached · Ready");
  const response = page.waitForResponse(response => response.url().includes(`/community/resources/${fixture.publishedId}`) && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  const after = (await (await page.request.get("http://localhost:3018/records")).json()).find((record: any) => record.id === fixture.publishedId);
  expect(after).toEqual({ ...before, thumbnailMediaId: fixture.imageId, imageMediaIds: [fixture.imageId] });
  expect(after.state).toBe("published");
  await page.goto("/learning/resources");
  const card = page.locator(".browse-card").filter({ hasText: before.title });
  await expect(card.locator("img")).toHaveAttribute("data-media-state", "loaded");
  await card.screenshot({ path: "artifacts/resource-upload/existing-published-thumbnail.png" });
});
