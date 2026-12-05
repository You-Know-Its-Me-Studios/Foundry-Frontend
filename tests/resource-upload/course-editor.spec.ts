import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("course authoring preserves drafts, inspected images and consistent saved titles", async ({ page, browser }) => {
  test.setTimeout(210000);
  page.setDefaultTimeout(15000);
  const fixture = await (await page.request.get("http://localhost:3018")).json();
  await page.goto("/sign-in?next=/workspace/courses");
  await page.getByLabel("Email", { exact: true }).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByRole("button", { name: "Account, Resource Upload QA", exact: true })).toBeVisible();
  const session = await (await page.request.get("http://localhost:3017/api/auth/session", { headers: { "X-Foundry-App": "foundry" } })).json();
  const headers = { "X-Foundry-App": "foundry", "X-CSRF-Token": session.csrfToken, Origin: "http://localhost:5187" };
  const created = await page.request.post("http://localhost:3017/api/courses", { headers, data: { requestId: crypto.randomUUID() } });
  expect(created.status()).toBe(201);
  const draft = await created.json();
  const editorUrl = `/workspace/courses/${draft.courseId}/edit?area=course-page`;
  await page.goto(editorUrl);
  const editor = page.locator(".course-editor");
  const editorTabs = page.getByRole("navigation", { name: "Course Editor" });
  const saveDraft = page.locator(".course-workspace-header").getByRole("button", { name: "Save Draft", exact: true });
  await expect(editor.getByRole("link", { name: "My Courses", exact: true })).toHaveCount(0);
  await expect(saveDraft).toBeVisible();
  await page.getByLabel("Course Title", { exact: true }).fill("Inspected course image workflow");
  await page.getByLabel("Short Summary", { exact: true }).fill("Build a small browser project and inspect its working behavior.");
  await page.getByRole("textbox", { name: "Course Overview", exact: true }).fill("Create a browser project using named tools, following explicit instruction and checking the results.");
  await page.getByLabel("Difficulty", { exact: true }).selectOption("beginner");
  await page.locator('[data-course-path="categories"] .course-chip').first().click();
  await page.getByLabel("Learning Outcome 1", { exact: true }).fill("Create a browser project");
  await page.getByRole("button", { name: "Add Outcome", exact: true }).click();
  await page.getByLabel("Learning Outcome 2", { exact: true }).fill("Verify its displayed result");
  await page.getByRole("button", { name: "Add Prerequisites", exact: true }).click();
  await page.getByLabel("Prerequisites (Optional)", { exact: true }).fill("Basic familiarity with a web browser.");
  await page.getByRole("button", { name: "Add Software & Tools", exact: true }).click();
  await page.locator('[data-course-path="tools.0.name"] input').fill("Visual Studio Code");
  await page.getByRole("button", { name: "Add Tool", exact: true }).click();
  await page.locator('[data-course-path="tools.1.name"] input').fill("Node.js");
  await expect(page.getByLabel("Version (Optional)").first()).toHaveValue("");
  await page.getByRole("button", { name: "Add Finished Result", exact: true }).click();
  await page.getByRole("textbox", { name: "Finished Result", exact: true }).fill("A small browser project with a visible, inspectable result.");
  await expect(page.getByText("Actual Result Screenshots or Video", { exact: true })).toHaveCount(0);
  await expect(page.getByText("The Finished Result Can Be Shared as Reference Files", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Finished Reference Files", { exact: true })).toHaveCount(0);

  // The course page has a single cover image.
  const gallery = page.locator('section[data-course-path="imageIds"]');
  const contentResponses: { status: number; type?: string }[] = [];
  page.on("response", response => { if (/\/courses\/[^/]+\/files\/[^/]+\/content/.test(response.url())) contentResponses.push({ status: response.status(), type: response.headers()["content-type"] }); });
  await gallery.getByRole("button", { name: "Upload Cover", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "course-image-1.png", mimeType: "image/png", buffer: Buffer.from(fixture.image, "base64") });
  await expect(page.getByRole("dialog").getByText("Inspection Passed", { exact: true })).toHaveCount(1, { timeout: 30000 });
  await page.keyboard.press("Escape");
  const images = gallery.locator("img");
  const loaded = () => images.evaluateAll(imgs => imgs.length === 1 && imgs.every(img => (img as HTMLImageElement).naturalWidth === 960));
  const coverId = () => images.first().evaluate(img => new URL((img as HTMLImageElement).src).pathname.split("/").at(-2));
  await expect(images).toHaveCount(1);
  await expect.poll(loaded).toBe(true);
  expect(contentResponses.slice(0, 1)).toEqual([{ status: 200, type: "image/png" }]);
  await expect(images.first()).toHaveAttribute("crossorigin", "use-credentials");
  await expect(gallery.locator(".course-file-status")).toHaveCount(0);
  const cover = await coverId();
  // The draft also saves itself shortly after each edit, so Save Draft may have nothing left to send.
  const saveAtCurrentPosition = async () => {
    await saveDraft.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    await saveDraft.click();
    await expect(page.getByText("Course Draft Saved!", { exact: true })).toBeVisible();
    await expect(page.locator(".course-workspace-status").getByRole("status")).toHaveText("Saved");
    await expect(page).toHaveURL(new RegExp(`/courses/${draft.courseId}/edit\\?area=course-page$`));
    expect(Math.abs(await page.evaluate(() => window.scrollY) - y)).toBeLessThanOrEqual(3);
  };
  await saveAtCurrentPosition();
  await page.getByRole("textbox", { name: "Finished Result", exact: true }).fill("A verified browser project whose displayed result can be inspected.");
  await saveAtCurrentPosition();
  await page.reload();
  await expect(images).toHaveCount(1);
  await expect.poll(loaded).toBe(true);
  expect(await coverId()).toBe(cover);
  const persisted = await (await page.request.get(`http://localhost:3017/api/courses/${draft.courseId}/draft`, { headers })).json();
  expect(persisted.data.tools.map((tool: any) => tool.name)).toEqual(["Visual Studio Code", "Node.js"]);
  expect(persisted.data.tools.every((tool: any) => !tool.version)).toBe(true);
  expect(persisted.data.imageIds).toEqual([cover]);
  expect(persisted.data.thumbnailId).toBe(cover);
  // Presentation images remain course uploads, not learner Course Files (Lessons tab, Files sidebar tab).
  await editorTabs.getByRole("button", { name: "2. Lessons", exact: true }).click();
  await page.getByRole("tablist", { name: "Course Sidebar" }).getByRole("tab", { name: "Files", exact: true }).click();
  const courseFiles = page.getByRole("region", { name: "Course Files", exact: true });
  await expect(courseFiles.getByText("No course files attached yet.", { exact: true })).toBeVisible();
  await expect(courseFiles.locator(".course-file-list li")).toHaveCount(0);
  expect(persisted.data.downloadIds).toEqual([]);
  await editorTabs.getByRole("button", { name: "1. Course Details & Pricing", exact: true }).click();

  // A transport failure gets a real retry control rather than a broken-image icon.
  const source = await images.first().getAttribute("src");
  await page.route(source!, route => route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"Temporary isolated delivery failure"}' }));
  await page.reload();
  await expect(gallery.getByRole("button", { name: "Retry Loading Image", exact: true })).toBeVisible();
  await page.unroute(source!);
  await gallery.getByRole("button", { name: "Retry Loading Image", exact: true }).click();
  await expect.poll(loaded).toBe(true);
  const anonymous = await browser.newContext();
  try { expect((await anonymous.request.get(source!)).status()).toBe(404); } finally { await anonymous.close(); }

  await mkdir("artifacts/resource-upload", { recursive: true });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `artifacts/resource-upload/course-editor-${width}.png`, fullPage: true });
    const tools = page.locator('[data-course-path="tools"]');
    await tools.screenshot({ path: `artifacts/resource-upload/course-tools-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.locator(".course-workspace-title")).toHaveText("Inspected course image workflow");
  await page.locator(".course-workspace-header").getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Course Dashboard", exact: true })).toBeVisible();
  await expect(page.locator(".page-head")).toContainText("Inspected course image workflow");
  console.log("COURSE_EDITOR_VERIFIED", JSON.stringify({ imageCount: 1, imageResponses: contentResponses.slice(0, 1), retainedDraft: true, titleSurfaces: ["editor", "dashboard"], widths: [1440, 1024, 390], anonymousDraftImageStatus: 404 }));
});
