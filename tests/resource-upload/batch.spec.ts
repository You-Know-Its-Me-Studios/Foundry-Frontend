import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("resource image and file batches attach automatically, preserve edits and order, and persist", async ({ page }) => {
  test.setTimeout(150000);
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  const uploads = new Map<string, string>();
  page.on("response", async response => {
    if (new URL(response.url()).pathname === "/api/media" && response.request().method() === "POST") {
      const file = await response.json(); uploads.set(file.name, file.id);
    }
  });
  await page.goto(`/sign-in?next=${encodeURIComponent("/workspace/editor/resources/new")}`);
  await page.getByLabel("Email", { exact: true }).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Automatic batch attachments");
  await page.getByLabel("Summary", { exact: true }).fill("A resource verifying inspected batches and stable file-version associations.");
  await page.getByLabel("Contents", { exact: true }).fill("Inspected source files and images");
  const gallery = page.locator('fieldset[data-field="thumbnailMediaId"]');
  const images = gallery.locator(".listing-image-list > li");

  // A single upload must also reach the form without choosing it again from My Files.
  await gallery.getByRole("button", { name: "Thumbnail", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "single-auto.png", mimeType: "image/png", buffer: Buffer.from(fixture.image, "base64") });
  await expect(page.getByRole("dialog").getByText("Inspection Passed", { exact: true }).last()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(images).toHaveCount(1);
  await expect(images.first().locator("img")).toHaveAttribute("src", new RegExp(uploads.get("single-auto.png")!));

  // The first image deliberately inspects more slowly; its selected position is retained.
  await gallery.getByRole("button", { name: "Add Image", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles([
    { name: "save-during-inspection.png", mimeType: "image/png", buffer: Buffer.from(fixture.replacementImage, "base64") },
    { name: "batch-fast.png", mimeType: "image/png", buffer: Buffer.from(fixture.image, "base64") },
  ]);
  await expect.poll(() => uploads.has("batch-fast.png")).toBe(true);
  await page.keyboard.press("Escape");
  await expect(images).toHaveCount(3);
  const slowImage = uploads.get("save-during-inspection.png")!, fastImage = uploads.get("batch-fast.png")!;
  await expect(images.nth(1).locator("img")).toHaveAttribute("src", new RegExp(slowImage));
  await expect(images.nth(2).locator("img")).toHaveAttribute("src", new RegExp(fastImage));
  await gallery.getByRole("button", { name: "Remove Image 1", exact: true }).click();
  await expect(images).toHaveCount(2);
  await expect(images.first().locator("img")).toHaveAttribute("src", new RegExp(slowImage));

  await page.getByRole("button", { name: "Add File Version", exact: true }).click();
  const first = page.locator('[data-resource-field="files.0"]');
  await first.getByLabel("Version", { exact: true }).fill("Batch anchor");
  await first.getByLabel("Release Notes", { exact: true }).fill("Notes before inspection");
  await page.getByRole("button", { name: "Add File Version", exact: true }).click();
  const second = page.locator('[data-resource-field="files.1"]');
  await second.getByLabel("Version", { exact: true }).fill("Existing file");
  await second.getByRole("button", { name: "Choose From My Files", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /react-browser-app-starter-kit.zip/ }).click();
  await expect(second).toContainText("Attached · Ready");
  uploads.delete("save-during-inspection.png");
  await first.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles([
    { name: "save-during-inspection.png", mimeType: "image/png", buffer: Buffer.from(fixture.image, "base64") },
    { name: "batch-source.zip", mimeType: "application/zip", buffer: Buffer.from(fixture.sample, "base64") },
  ]);
  await expect.poll(() => uploads.has("batch-source.zip")).toBe(true);
  await page.keyboard.press("Escape");
  await first.getByRole("button", { name: "Move Entry 1 Down", exact: true }).click();
  await second.getByLabel("Release Notes", { exact: true }).fill("Edited while inspection was pending");
  await expect(page.locator('details[data-resource-field^="files."]')).toHaveCount(3);
  await expect(second).toContainText("Attached · Ready");
  const slowFile = uploads.get("save-during-inspection.png")!, fastFile = uploads.get("batch-source.zip")!;
  await second.locator("summary").click();
  await expect(second.getByLabel("Release Notes", { exact: true })).toHaveValue("Edited while inspection was pending");
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  await page.reload();
  await expect(images).toHaveCount(2);
  const record = (await (await page.request.get("http://localhost:3018/records")).json()).find((item: any) => item.id === id);
  expect(record.imageMediaIds).toEqual([slowImage, fastImage]);
  expect(record.thumbnailMediaId).toBe(slowImage);
  expect(record.files.map((file: any) => file.mediaId)).toEqual([fixture.existingId, slowFile, fastFile]);
  expect(record.files[1].notes).toBe("Edited while inspection was pending");
  expect(new Set(record.files.map((file: any) => file.id)).size).toBe(3);
  await mkdir("artifacts/resource-upload", { recursive: true });
  await gallery.screenshot({ path: "artifacts/resource-upload/batch-attached-images.png" });
});
