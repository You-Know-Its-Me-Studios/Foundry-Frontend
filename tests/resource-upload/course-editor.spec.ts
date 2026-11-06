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
  await expect(page.getByRole("button", { name: "Account menu for Resource Upload QA" })).toBeVisible();
  const session = await (await page.request.get("http://localhost:3017/api/auth/session", { headers: { "X-Foundry-App": "foundry" } })).json();
  const headers = { "X-Foundry-App": "foundry", "X-CSRF-Token": session.csrfToken, Origin: "http://localhost:5187" };
  const created = await page.request.post("http://localhost:3017/api/courses", { headers, data: { requestId: crypto.randomUUID() } });
  expect(created.status()).toBe(201);
  const draft = await created.json();
  const editorUrl = `/workspace/courses/${draft.courseId}/edit?area=details`;
  await page.goto(editorUrl);
  const editor = page.locator(".course-editor");
  const requirements = page.getByRole("region", { name: "Requirements for Course Details" });
  const verifyPersistentControls = async () => {
    await expect(editor.getByRole("link", { name: "My Courses", exact: true })).toHaveCount(0);
    await expect(page.locator(".course-workspace-sidebar").getByRole("region", { name: "Course Files", exact: true })).toBeVisible();
    await expect(page.locator(".course-workspace-header").getByRole("button", { name: "Save Draft", exact: true })).toBeVisible();
  };
  await verifyPersistentControls();
  await expect(page.getByText("No learning materials attached yet.", { exact: true })).toBeVisible();
  await expect(requirements).not.toContainText(/Content Rights|Instructions Tested|Outcomes Complete/);
  await page.getByLabel("Course Title", { exact: true }).fill("Inspected course image workflow");
  await page.getByLabel("Summary", { exact: true }).fill("Build a small browser project and inspect its working behavior.");
  await page.getByLabel("Course Overview", { exact: true }).fill("Create a browser project using named tools, following explicit instruction and checking the results.");
  await page.getByLabel("Difficulty", { exact: true }).selectOption("beginner");
  await page.locator('[data-course-path="categories"] input[type="checkbox"]').first().check();
  await page.getByLabel("Learning Outcomes", { exact: true }).fill("Create a browser project\nVerify its displayed result");
  await page.getByLabel("Prerequisites (Optional)", { exact: true }).fill("Basic familiarity with a web browser.");
  await page.getByLabel("Additional Learner Costs (Optional)", { exact: true }).fill("None.");
  await page.getByRole("button", { name: "Add Tool", exact: true }).click();
  await page.locator('[data-course-path="tools.0.name"] input').fill("Visual Studio Code");
  await page.getByRole("button", { name: "Add Tool", exact: true }).click();
  await page.locator('[data-course-path="tools.1.name"] input').fill("Node.js");
  await expect(page.getByLabel("Version (Optional)").first()).toHaveValue("");
  await page.getByLabel("Learners Build a Finished Result", { exact: true }).check();
  await page.getByLabel("Finished Result", { exact: true }).fill("A small browser project with a visible, inspectable result.");
  await expect(page.getByText("Actual Result Screenshots or Video", { exact: true })).toHaveCount(0);
  await expect(page.getByText("The Finished Result Can Be Shared as Reference Files", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Finished Reference Files", { exact: true })).toHaveCount(0);

  const gallery = page.locator('section[data-course-path="imageIds"]');
  const contentResponses: { status: number; type?: string }[] = [];
  page.on("response", response => { if (/\/courses\/[^/]+\/files\/[^/]+\/content/.test(response.url())) contentResponses.push({ status: response.status(), type: response.headers()["content-type"] }); });
  await gallery.getByRole("button", { name: "Upload File(s)", exact: true }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles([0, 1, 2].map(index => ({ name: `course-image-${index + 1}.png`, mimeType: "image/png", buffer: Buffer.from(index === 1 ? fixture.replacementImage : fixture.image, "base64") })));
  await expect(page.getByRole("dialog").getByText("Inspection Passed", { exact: true })).toHaveCount(3, { timeout: 30000 });
  await page.keyboard.press("Escape");
  const images = gallery.locator("img");
  await expect(images).toHaveCount(3);
  await expect.poll(async () => images.evaluateAll(imgs => imgs.length === 3 && imgs.every(img => (img as HTMLImageElement).naturalWidth === 960))).toBe(true);
  expect(contentResponses.slice(0, 3)).toEqual(Array(3).fill({ status: 200, type: "image/png" }));
  for (const image of await images.all()) await expect(image).toHaveAttribute("crossorigin", "use-credentials");
  await gallery.getByRole("button", { name: "Move Image 3 Earlier", exact: true }).click();
  await gallery.getByRole("button", { name: "Move Image 2 Earlier", exact: true }).click();
  const order = await images.evaluateAll(imgs => imgs.map(img => new URL((img as HTMLImageElement).src).pathname.split("/").at(-2)));
  const footerSave = page.locator(".course-workspace-header").getByRole("button", { name: "Save Draft", exact: true });
  const saveNearBottom = async () => {
    await footerSave.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    const response = page.waitForResponse(response => response.request().method() === "PUT" && new URL(response.url()).pathname.endsWith("/draft"));
    await footerSave.click(); expect((await response).status()).toBe(200);
    await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/courses/${draft.courseId}/edit\\?area=details$`));
    expect(Math.abs(await page.evaluate(() => window.scrollY) - y)).toBeLessThanOrEqual(3);
  };
  await saveNearBottom();
  await page.getByLabel("Finished Result", { exact: true }).fill("A verified browser project whose displayed result can be inspected.");
  await saveNearBottom();
  await page.reload();
  await expect(images).toHaveCount(3);
  await expect.poll(async () => images.evaluateAll(imgs => imgs.length === 3 && imgs.every(img => (img as HTMLImageElement).naturalWidth === 960))).toBe(true);
  expect(await images.evaluateAll(imgs => imgs.map(img => new URL((img as HTMLImageElement).src).pathname.split("/").at(-2)))).toEqual(order);
  const persisted = await (await page.request.get(`http://localhost:3017/api/courses/${draft.courseId}/draft`, { headers })).json();
  expect(persisted.data.tools.map((tool: any) => tool.name)).toEqual(["Visual Studio Code", "Node.js"]);
  expect(persisted.data.tools.every((tool: any) => !tool.version)).toBe(true);
  expect(persisted.data.imageIds).toEqual(order);
  expect(persisted.data.thumbnailId).toBe(order[0]);
  // Presentation images remain course uploads, not learner Course Files.
  await expect(page.locator(".course-workspace-sidebar .course-file-list li")).toHaveCount(0);
  expect(persisted.data.downloadIds).toEqual([]);

  // A transport failure gets a real retry control rather than a broken-image icon.
  const source = await images.first().getAttribute("src");
  await page.route(source!, route => route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"Temporary isolated delivery failure"}' }));
  await page.reload();
  await expect(gallery.getByRole("button", { name: "Retry Loading Image", exact: true })).toBeVisible();
  await page.unroute(source!);
  await gallery.getByRole("button", { name: "Retry Loading Image", exact: true }).click();
  await expect.poll(async () => images.evaluateAll(imgs => imgs.length === 3 && imgs.every(img => (img as HTMLImageElement).naturalWidth === 960))).toBe(true);
  const anonymous = await browser.newContext();
  try { expect((await anonymous.request.get(source!)).status()).toBe(404); } finally { await anonymous.close(); }

  await page.getByLabel("Course Title", { exact: true }).fill("X".repeat(201));
  await page.getByRole("button", { name: "Save Draft", exact: true }).first().click();
  await expect(page.getByLabel("Course Title", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Course Title", { exact: true })).toBeFocused();
  await expect(page.locator('[data-course-path="title"]')).toContainText(/200/);
  await expect(page.locator(".course-validation-summary")).not.toContainText(/Invalid input|Too big/);
  await page.getByLabel("Course Title", { exact: true }).fill("Inspected course image workflow");
  await page.goto(`/workspace/courses/${draft.courseId}`);
  await expect(page.getByRole("heading", { name: "Inspected course image workflow", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Delete Course", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Publication", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Course Dashboard", exact: true })).toBeVisible();
  await expect(page.locator(".page-head")).toContainText("Inspected course image workflow");

  await mkdir("artifacts/resource-upload", { recursive: true });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `artifacts/resource-upload/course-editor-${width}.png`, fullPage: true });
    const tools = page.locator('[data-course-path="tools"]');
    await tools.screenshot({ path: `artifacts/resource-upload/course-tools-${width}.png` });
  }
  console.log("COURSE_EDITOR_VERIFIED", JSON.stringify({ imageCount: order.length, imageResponses: contentResponses.slice(0, 3), retainedDraft: true, titleSurfaces: ["editor", "management", "dashboard"], widths: [1440, 1024, 390], anonymousDraftImageStatus: 404 }));
});
