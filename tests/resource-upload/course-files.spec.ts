import { test, expect, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";

test("Course Files are explicit learning materials, persist independently of presentation uploads, and require learner access", async ({ page, browser }) => {
  test.setTimeout(210000);
  const api = "http://localhost:3017/api";
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  const login = async (target: Page, account: { email: string; password: string }, next = "/workspace/courses") => {
    await target.goto(`/sign-in?next=${encodeURIComponent(next)}`);
    await target.getByLabel("Email", { exact: true }).fill(account.email);
    await target.getByLabel("Password", { exact: true }).fill(account.password);
    await target.getByRole("button", { name: "Sign In", exact: true }).click();
    await expect(target).not.toHaveURL(/\/sign-in/);
    const session = await (await target.request.get(`${api}/auth/session`, { headers: { "X-Foundry-App": "foundry" } })).json();
    return { "X-Foundry-App": "foundry", "X-CSRF-Token": session.csrfToken, Origin: "http://localhost:5187" };
  };
  const headers = await login(page, fixture);
  const create = async () => {
    const result = await page.request.post(`${api}/courses`, { headers, data: { requestId: crypto.randomUUID() } });
    expect(result.status(), await result.text()).toBe(201); return result.json();
  };
  const upload = async (courseId: string, name: string, bytes: Buffer) => {
    const result = await page.request.post(`${api}/courses/${courseId}/files`, { headers, data: { clientId: crypto.randomUUID(), name, size: bytes.length } });
    expect(result.status(), await result.text()).toBe(201);
    const file = await result.json();
    const part = await page.request.post(`${api}/courses/files/${file.id}/parts`, { headers, data: { part: 1 } });
    expect(part.status()).toBe(200);
    const transferred = await page.request.put((await part.json()).url, { data: bytes, headers: { "Content-Type": "application/octet-stream" } });
    expect(transferred.status()).toBe(200);
    const completed = await page.request.post(`${api}/courses/files/${file.id}/complete`, { headers, data: { parts: [{ number: 1, etag: transferred.headers().etag }] } });
    expect(completed.status(), await completed.text()).toBe(200);
    await expect.poll(async () => (await (await page.request.get(`${api}/courses/${courseId}/uploads`, { headers })).json()).files.find((item: any) => item.id === file.id)?.inspectionState, { timeout: 30000 }).toBe("passed");
    return file.id as string;
  };
  const save = async (draft: any, data: any) => {
    const saved = await page.request.put(`${api}/courses/${draft.courseId}/draft`, { headers, data: { requestId: crypto.randomUUID(), revision: draft.revision, data } });
    expect(saved.status(), await saved.text()).toBe(200); return saved.json();
  };
  const other = await create();
  const otherId = await upload(other.courseId, "other-course-only.txt", Buffer.from("This material belongs only to the second isolated course."));
  await save(other, { ...other.data, title: "Second isolated course", downloadIds: [otherId] });
  const draft = await create();
  const unattachedId = await upload(draft.courseId, "unattached-owner-upload.txt", Buffer.from("Uploaded but deliberately not associated with any lesson or Course Files."));
  await page.goto(`/workspace/courses/${draft.courseId}/edit?area=course-page`);
  await page.getByLabel("Course Title", { exact: true }).fill("Explicit course learning materials");
  await page.getByLabel("Short Summary", { exact: true }).fill("A course with intentionally selected downloadable learning materials.");
  const courseFiles = page.getByRole("region", { name: "Course Files", exact: true });
  const gallery = page.locator('section[data-course-path="imageIds"]');
  const editorTabs = page.getByRole("navigation", { name: "Course Editor" });
  // Course Files live in the Lessons tab's sidebar, behind its Files tab.
  const openCourseFiles = async () => {
    await editorTabs.getByRole("button", { name: "2. Lessons", exact: true }).click();
    await page.getByRole("tablist", { name: "Course Sidebar" }).getByRole("tab", { name: "Files", exact: true }).click();
    await expect(courseFiles).toBeVisible();
  };
  // The course page has one cover image; it is a presentation upload, not a Course File.
  await gallery.getByRole("button", { name: "Upload Cover", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "promotional-image-1.png", mimeType: "image/png", buffer: Buffer.from(fixture.image, "base64") });
  await expect(page.getByRole("dialog").getByText("Inspection Passed", { exact: true })).toHaveCount(1, { timeout: 30000 });
  await page.keyboard.press("Escape");
  await expect(gallery.locator("img")).toHaveCount(1);
  await expect(gallery.locator(".course-file-status")).toHaveCount(0);
  await openCourseFiles();
  await expect(courseFiles.locator(".course-file-list li")).toHaveCount(0);
  await expect(courseFiles).not.toContainText("other-course-only");
  expect((await (await page.request.get(`${api}/courses/${draft.courseId}/files`, { headers })).json()).files).toEqual([]);

  const materialName = "course-practice-material.zip", material = Buffer.from(fixture.sample, "base64");
  await courseFiles.getByRole("button", { name: "Add Files", exact: true }).click();
  await courseFiles.getByRole("button", { name: "Upload From Device", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: materialName, mimeType: "application/zip", buffer: material });
  await expect(page.getByRole("dialog").getByRole("article").filter({ hasText: materialName }).getByText("Inspection Passed", { exact: true })).toBeVisible({ timeout: 30000 });
  await page.keyboard.press("Escape");
  const materialRow = courseFiles.locator(".course-file-list li").filter({ hasText: materialName });
  await expect(materialRow.locator(".course-file-state")).toHaveText("Ready");
  await expect(materialRow.getByRole("link", { name: "Open File", exact: true })).toBeVisible();
  await expect(courseFiles.locator(".course-file-status")).toHaveCount(0);
  await expect(courseFiles.locator(".course-file-list li")).toHaveCount(1);
  await expect(courseFiles.locator(".course-file-list")).not.toContainText(/promotional-image|unattached-owner-upload|other-course-only/);
  const saveDraft = page.locator(".course-workspace-header").getByRole("button", { name: "Save Draft", exact: true });
  // The draft also saves itself shortly after each edit, so Save Draft may have nothing left to send.
  const saveAtCurrentPosition = async () => {
    await saveDraft.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY), url = page.url();
    await saveDraft.click();
    await expect(page.getByText("Course Draft Saved!", { exact: true })).toBeVisible();
    await expect(page.locator(".course-workspace-status").getByRole("status")).toHaveText("Saved");
    await expect(page).toHaveURL(url);
    expect(Math.abs(await page.evaluate(() => window.scrollY) - before)).toBeLessThanOrEqual(3);
  };
  await saveAtCurrentPosition();
  await editorTabs.getByRole("button", { name: "1. Course Details & Pricing", exact: true }).click();
  await page.getByLabel("Short Summary", { exact: true }).fill("A saved course whose selected materials stay separate from its promotional images.");
  await saveAtCurrentPosition();
  await page.reload();
  await expect(gallery.locator("img")).toHaveCount(1);
  await openCourseFiles();
  await expect(materialRow).toBeVisible();
  const saved = await (await page.request.get(`${api}/courses/${draft.courseId}/draft`, { headers })).json();
  const associated = (await (await page.request.get(`${api}/courses/${draft.courseId}/files`, { headers })).json()).files;
  const uploads = (await (await page.request.get(`${api}/courses/${draft.courseId}/uploads`, { headers })).json()).files;
  expect(associated.map((file: any) => file.name)).toEqual([materialName]);
  expect(saved.data.downloadIds).toEqual([associated[0].id]);
  expect(saved.data.imageIds).toHaveLength(1);
  expect(uploads.map((file: any) => file.id)).toContain(unattachedId);
  expect(uploads.map((file: any) => file.id)).not.toContain(otherId);
  expect(uploads).toHaveLength(3);
  await mkdir("artifacts/resource-upload", { recursive: true });
  for (const width of [1024, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await courseFiles.scrollIntoViewIfNeeded();
    await expect(materialRow).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `artifacts/resource-upload/course-files-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  const lessonId = crypto.randomUUID();
  const complete = {
    ...saved.data, description: "Use the selected exercise material to produce a visible, repeatable browser result.", difficulty: "beginner", categories: ["developer-tools"], outcomes: ["Inspect a browser result"], prerequisites: "Basic browser use.", tools: [{ name: "Web browser" }], rightsAttested: true, testedAttested: true, outcomeCompleteAttested: true,
    lessons: [{ id: lessonId, title: "Inspect the supplied example", body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Observe the supplied example. Download the course material and inspect its example file. Explain the observed greeting in your own words. Compare an observable result with the stated goal." }] }] } }],
    exercises: [{ id: crypto.randomUUID(), lessonId, title: "Explain the result", instructions: "Identify the greeting and explain how the example produces it.", solution: "", checkingCriteria: "The explanation identifies the greeting and the exported value." }],
  };
  const ready = await save(saved, complete);
  await page.goto(`/workspace/courses/${draft.courseId}/edit?area=lessons`);
  await expect(page.getByLabel("Lesson title (required)", { exact: true })).toHaveValue("Inspect the supplied example");
  await expect(page.locator(".course-editor")).not.toContainText(/Starter Files|Needs Starter|starting material is required/i);
  const published = await page.request.post(`${api}/courses/${draft.courseId}/publish`, { headers, data: { revision: ready.revision, updateMessage: "" } });
  expect(published.status(), await published.text()).toBe(200);

  const contentUrl = `${api}/courses/${draft.courseId}/files/${associated[0].id}/content?version=1&app=foundry`;
  const anonymous = await browser.newContext();
  const learner = await browser.newContext({ baseURL: "http://localhost:5187" });
  try {
    expect((await anonymous.request.get(contentUrl)).status()).toBe(404);
    const learnerPage = await learner.newPage();
    const learnerHeaders = await login(learnerPage, fixture.courseLearner, `/learning/courses/${draft.courseId}`);
    expect((await learner.request.get(contentUrl, { headers: learnerHeaders })).status()).toBe(404);
    const beforeEnrollment = await (await learner.request.get(`${api}/courses/${draft.courseId}`, { headers: learnerHeaders })).json();
    expect(beforeEnrollment.details).not.toHaveProperty("downloadIds");
    expect(beforeEnrollment.materials).toBeUndefined();
    await learnerPage.getByRole("button", { name: "Start Free Course", exact: true }).click();
    await expect(learnerPage.getByRole("link", { name: "Start Learning", exact: true })).toBeVisible();
    const delivered = await learner.request.get(contentUrl, { headers: learnerHeaders });
    expect(delivered.status()).toBe(200);
    expect(delivered.headers()["content-type"]).toContain("application/zip");
    expect(await delivered.body()).toEqual(material);
    const learnerDownloads = learnerPage.locator(".course-downloads").filter({ has: learnerPage.getByRole("heading", { name: "Course Files", exact: true }) });
    await expect(learnerDownloads.getByRole("link", { name: materialName, exact: true })).toBeVisible();
    await expect(learnerDownloads).not.toContainText(/promotional-image|unattached-owner-upload|other-course-only/);
    const downloadEvent = learnerPage.waitForEvent("download");
    await learnerDownloads.getByRole("link", { name: `Download ${materialName}`, exact: true }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe(materialName);
    expect(await readFile((await download.path())!)).toEqual(material);
    expect((await learner.request.get(`${api}/courses/${draft.courseId}/files/${unattachedId}/content?version=1`, { headers: learnerHeaders })).status()).toBe(404);
    expect((await learner.request.get(`${api}/courses/${draft.courseId}/files/${otherId}/content?version=1`, { headers: learnerHeaders })).status()).toBe(404);
    await learnerDownloads.scrollIntoViewIfNeeded();
    await learnerPage.screenshot({ path: "artifacts/resource-upload/course-files-learner.png" });
    await learnerPage.getByRole("link", { name: "Start Learning", exact: true }).click();
    await expect(learnerPage.getByRole("heading", { name: "Inspect the supplied example", exact: true })).toBeVisible();
    await expect(learnerPage.locator("main")).not.toContainText(/Starter Files|Needs Starter/);
  } finally { await anonymous.close(); await learner.close(); }
  console.log("COURSE_FILES_VERIFIED", JSON.stringify({ courses: 2, presentationImagesExcluded: 1, unattachedUploadExcluded: true, otherCourseExcluded: true, selectedFiles: saved.data.downloadIds, draftSaveScrollPreserved: true, widths: [1024, 390], anonymousStatus: 404, nonEnrolledStatus: 404, enrolledStatus: 200, downloadedBytes: material.length }));
});
