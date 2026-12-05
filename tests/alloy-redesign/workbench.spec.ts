import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { api, capture, fixture, headers, login, post, read } from "./helpers";

test("references 09 and 13–18: Briefing, Workbench, exact iterations, creation and Board drawer", async ({ page, context }) => {
  await login(context);
  const data = await fixture(context), hub = `/alloy/communities/${data.hub}`, room = `/alloy/messages/${data.room}`;
  await page.goto(hub);
  await expect(page.getByRole("heading", { name: "Briefing", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Problems and Blockers", exact: true })).toBeVisible();
  await expect(page.locator(".alloy-briefing-section.work li")).toHaveCount(3);
  await capture(page, "09-Hub-Briefing.png");
  await page.getByRole("button", { name: "View All Current Work", exact: true }).click();
  expect(await page.locator(".alloy-briefing-section.work li").count()).toBeGreaterThan(3);
  await page.locator(".alloy-briefing-section.work").getByRole("button", { name: "Show Less", exact: true }).click();
  await expect(page.locator(".alloy-briefing-section.work li")).toHaveCount(3);

  await page.goto(`${hub}?view=work`);
  await expect(page.getByRole("table", { name: "Hub Contributions" })).toBeVisible();
  await expect.poll(() => page.locator(".alloy-contribution-row").count()).toBeGreaterThanOrEqual(5);
  await capture(page, "13-Workbench.png");
  await page.getByRole("combobox", { name: "Filter by Room", exact: true }).focus();
  await expect(page.locator(".alloy-workbench-room-filter")).toHaveCSS("outline-style", "solid");
  await expect(page.locator(".alloy-workbench-room-filter")).toHaveCSS("outline-width", "2px");
  const search = page.getByRole("searchbox", { name: "Find a Contribution", exact: true });
  await search.fill("Garden save compatibility"); await search.press("Enter");
  await expect(page).toHaveURL(/q=Garden\+save\+compatibility/);
  await expect.poll(() => page.locator(".alloy-contribution-row").count()).toBeGreaterThanOrEqual(1);
  expect((await page.locator(".alloy-contribution-identity > span > a").allTextContents()).every(title => title === "Garden save compatibility")).toBe(true);
  await page.reload(); await expect(search).toHaveValue("Garden save compatibility");
  await search.fill(""); await search.press("Enter");
  await expect.poll(() => page.locator(".alloy-contribution-row").count()).toBeGreaterThanOrEqual(5);

  const image = `${room}?artifact=${data.artifacts.image.id}&iteration=${data.versions.image[1]}&returnTo=${encodeURIComponent(`${hub}?view=work`)}`;
  await page.goto(image);
  await expect(page.locator(".alloy-worktable h1")).toHaveText("Working Reference");
  await expect(page.locator(".alloy-image-canvas img")).toBeVisible();
  await expect.poll(() => page.locator(".alloy-image-canvas img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".alloy-annotation")).toHaveCount(2);
  await page.getByRole("button", { name: "Spot 1", exact: true }).click();
  await capture(page, "14-Contribution-and-Observations.png");

  await page.goto(`${room}?artifact=${data.artifacts.text.id}&iteration=${data.versions.text[2]}&compare=${data.versions.text[1]}`);
  await expect(page.locator(".alloy-text-comparison .alloy-text-preview")).toHaveCount(2);
  await page.locator(".alloy-text-preview").last().getByRole("button", { name: "Add an observation on line 4", exact: true }).click();
  await capture(page, "15-Compare-Iterations.png");
  const observations = page.locator(".alloy-annotations");
  await observations.getByRole("button", { name: "Add an Observation", exact: true }).click();
  await observations.getByRole("textbox", { name: "Observation", exact: true }).fill("Exact iteration browser regression observation");
  await observations.getByRole("button", { name: "Add an Observation", exact: true }).click();
  await expect.poll(async () => { const saved = await read(context, `/artifacts/${data.artifacts.text.id}?versionId=${data.versions.text[2]}`); return saved.annotations.some((item: { body: string; versionId: string }) => item.body === "Exact iteration browser regression observation" && item.versionId === data.versions.text[2]); }).toBe(true);
  await page.getByRole("button", { name: "Back to Contribution", exact: true }).click();
  await expect(page.locator(".alloy-text-comparison .alloy-text-preview")).toHaveCount(1);

  await page.goto(`${room}?uploadWork=text&returnTo=${encodeURIComponent(`${hub}?view=work`)}`);
  await expect(page.getByRole("heading", { name: "Add to Workbench", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Garden save compatibility");
  await page.getByRole("combobox", { name: "Sharing Purpose", exact: true }).click();
  await page.getByRole("option", { name: "Help Shape This", exact: true }).click();
  await page.getByRole("textbox", { name: "Text", exact: true }).fill("# Save compatibility\n\nExisting garden saves load correctly.\nOne planting bed moves after restoring a changed layout.\nPlease check the smallest failing example before changing the format.");
  await capture(page, "16-Add-Contribution.png");
  await page.getByRole("button", { name: "Add to Workbench", exact: true }).click();
  await expect(page.locator(".alloy-worktable h1")).toHaveText("Garden save compatibility");

  const beforeIteration = await read(context, `/artifacts/${data.artifacts.text.id}`);
  await page.goto(`${room}?artifact=${data.artifacts.text.id}&version=new`);
  await expect(page.getByRole("heading", { name: "Add an Iteration", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "What Changed?", exact: true }).fill("Preserved bed identifiers and added the failing example.");
  await capture(page, "17-Add-an-Iteration.png");
  await page.getByRole("button", { name: "Add an Iteration", exact: true }).click();
  await expect(page.locator(".alloy-worktable h1")).toHaveText("Garden save compatibility");
  const current = await read(context, `/artifacts/${data.artifacts.text.id}`);
  expect(current.artifact.latestVersion).toBe(beforeIteration.artifact.latestVersion + 1);
  expect(current.versions.some((item: { notes: string }) => item.notes === "Preserved bed identifiers and added the failing example.")).toBe(true);
  await expect(page.getByRole("combobox", { name: "Displayed Iteration", exact: true })).toHaveText(`Iteration ${current.artifact.latestVersion}`);

  await sidebarDestination(page, "Kanban Board");
  await page.getByRole("button", { name: /^Verify garden save compatibility/ }).click();
  const drawer = page.locator(".alloy-task-drawer");
  await expect(drawer).toBeVisible();
  // The isolated fixture is shared by repeated visual runs; restore earlier edits.
  const initialTitle = drawer.getByRole("textbox", { name: "Title", exact: true });
  await expect(initialTitle).toHaveValue(/garden save compatibility/);
  if (await initialTitle.inputValue() !== "Verify garden save compatibility") {
    await initialTitle.fill("Verify garden save compatibility");
    await drawer.getByRole("button", { name: "Save Changes", exact: true }).click();
    await expect.poll(async () => (await read(context, `/communities/${data.hub}/board/tasks/${data.task}`)).title).toBe("Verify garden save compatibility");
  }
  await expect(drawer.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("Verify garden save compatibility");
  await capture(page, "18-Kanban-Board-and-Task-Details.png");
  const drawerWidth = await drawer.evaluate(node => node.getBoundingClientRect().width);
  expect(drawerWidth).toBe(400);
  const saveBounds = await drawer.getByRole("button", { name: "Save Changes", exact: true }).boundingBox();
  expect(saveBounds!.y + saveBounds!.height).toBeLessThanOrEqual(992);
  const title = drawer.getByRole("textbox", { name: "Title", exact: true });
  await title.fill("Verify garden save compatibility — edited");
  await page.route(`**/api/alloy/communities/${data.hub}/board/tasks/${data.task}`, route => route.request().method() === "PATCH" ? route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { message: "Controlled task-save failure" } }) }) : route.continue(), { times: 1 });
  await drawer.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(drawer.getByRole("alert")).toContainText("Controlled task-save failure");
  await expect(title).toHaveValue("Verify garden save compatibility — edited");
  await page.goBack();
  await expect(drawer.locator(".alloy-task-confirm")).toContainText("Discard your unsaved task edits and leave this view?");
  await drawer.getByRole("button", { name: "Keep Editing", exact: true }).click();
  await expect(title).toHaveValue("Verify garden save compatibility — edited");
  await page.getByRole("link", { name: "My Files", exact: true }).click();
  await expect(drawer.locator(".alloy-task-confirm")).toContainText("Discard your unsaved task edits and leave this view?");
  await drawer.getByRole("button", { name: "Keep Editing", exact: true }).click();
  let continueSave!: () => void;
  const saveGate = new Promise<void>(resolve => { continueSave = resolve; });
  await page.route(`**/api/alloy/communities/${data.hub}/board/tasks/${data.task}`, async route => { await saveGate; await route.continue(); }, { times: 1 });
  await drawer.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(drawer.getByRole("button", { name: "Saving…", exact: true })).toBeDisabled();
  await page.getByRole("link", { name: "My Files", exact: true }).click();
  await expect(drawer.locator(".alloy-task-confirm")).toContainText("Your task is saving. Wait for it to finish before leaving.");
  await expect(drawer.getByRole("button", { name: "Discard and Leave", exact: true })).toBeDisabled();
  await drawer.getByRole("button", { name: "Keep Editing", exact: true }).click();
  continueSave();
  await expect(drawer.getByRole("alert")).toHaveCount(0);
  await expect.poll(async () => (await read(context, `/communities/${data.hub}/board/tasks/${data.task}`)).title).toBe("Verify garden save compatibility — edited");
  await title.fill("Verify garden save compatibility");
  await drawer.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect.poll(async () => (await read(context, `/communities/${data.hub}/board/tasks/${data.task}`)).title).toBe("Verify garden save compatibility");
  await drawer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(drawer).toHaveCount(0);
  const working = page.locator(".alloy-board-working");
  expect(await working.evaluate(node => node.getBoundingClientRect().width)).toBeGreaterThan(1200);
  const move = page.getByRole("button", { name: "Move Options for Document save format", exact: true });
  await move.click();
  await page.getByRole("dialog", { name: "Move Task", exact: true }).getByRole("combobox").selectOption("in-progress");
  await expect(page.locator('[data-column="in-progress"]')).toContainText("Document save format");
  await move.click();
  await page.getByRole("dialog", { name: "Move Task", exact: true }).getByRole("combobox").selectOption("backlog");
  await expect(page.locator('[data-column="backlog"]')).toContainText("Document save format");

  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 992 });
    await sidebarDestination(page, "Kanban Board");
    await page.getByRole("button", { name: "Verify garden save compatibility", exact: true }).click();
    await expect(drawer).toBeVisible();
    if (width < 900) await expect(page.locator(".alloy-board-working")).toHaveAttribute("inert", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await drawer.getByRole("button", { name: "Close", exact: true }).click();
    await sidebarDestination(page, "Workbench");
    await page.locator(`.alloy-contribution-identity a[href*="artifact=${data.artifacts.text.id}"]`).click();
    await expect(page.locator(".alloy-worktable h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("iteration completion preserves its editor and settled Workbench does not loop requests", async ({ page, context }) => {
  await login(context); const data = await fixture(context);
  let workReads = 0;
  page.on("request", request => { if (/\/(?:artifacts\/|sections\/work)/.test(new URL(request.url()).pathname)) workReads++; });
  await page.goto(`/alloy/messages/${data.room}?artifact=${data.artifacts.text.id}&version=new`);
  await expect(page.getByRole("heading", { name: "Add an Iteration", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "What Changed?", exact: true }).fill("Isolated canonical iteration completion check.");
  await page.getByRole("button", { name: "Add an Iteration", exact: true }).click();
  await expect(page.locator(".alloy-worktable h1")).toHaveText("Garden save compatibility");
  await expect(page).not.toHaveURL(/version=new/);
  const settled = workReads;
  await page.waitForTimeout(2000);
  expect(workReads - settled).toBeLessThanOrEqual(6);
  await expect(page.locator(".alloy-worktable h1")).toHaveText("Garden save compatibility");
});

test("contribution preview retry and author-only iteration controls remain truthful", async ({ page, context }) => {
  await login(context); const data = await fixture(context), room = `/alloy/messages/${data.room}`;
  await page.route("**/api/alloy/media/*/content?app=alloy", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { message: "Controlled preview delivery failure" } }) }), { times: 1 });
  await page.goto(`${room}?artifact=${data.artifacts.image.id}&iteration=${data.versions.image[1]}`);
  await expect(page.locator(".alloy-worktable").getByRole("alert")).toContainText("could not be displayed");
  await expect(page.getByRole("button", { name: "Download Contribution", exact: true })).toBeEnabled();
  await page.locator(".alloy-worktable").getByRole("button", { name: "Retry", exact: true }).click();
  await expect.poll(() => page.locator(".alloy-image-canvas img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".alloy-worktable").getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Iteration History", exact: true }).click();
  await page.locator(".alloy-version-history .alloy-iteration-compare").click();
  await expect(page.locator(".alloy-image-comparison img")).toHaveCount(2);
  await expect.poll(() => page.locator(".alloy-image-comparison img").evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await page.getByRole("button", { name: "Back to Contribution", exact: true }).click();
  await page.goto(`${room}?artifact=${data.artifacts.code.id}&version=new`);
  await expect(page.getByRole("alert")).toContainText("You do not have permission to publish a new iteration here.");
  await expect(page.getByRole("textbox", { name: "What Changed?", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to Workbench", exact: true }).click();
  await expect(page.locator(".alloy-worktable h1")).toBeVisible();
  await page.getByRole("button", { name: "Iteration History", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add an Iteration", exact: true })).toHaveCount(0);
});

async function sidebarDestination(page: import("@playwright/test").Page, label: string) {
  const link = page.getByRole("link", { name: label, exact: true }).first();
  if (!await link.isVisible()) await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await link.click();
}

test("Board persists create, archive, restore and pointer move, and preserves a stale edit through a real conflict", async ({ page, context }) => {
  await login(context); const data = await fixture(context), hub = `/alloy/communities/${data.hub}`;
  const taskPath = (id: string) => `/communities/${data.hub}/board/tasks/${id}`;
  let createdId: string | undefined;
  try {
    await page.goto(`${hub}?view=board&task=${data.task}`);
    const drawer = page.locator(".alloy-task-drawer");
    await expect(drawer.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("Verify garden save compatibility");
    await capture(page, "18-Kanban-Board-and-Task-Details.png");
    expect(await drawer.evaluate(node => node.getBoundingClientRect().width)).toBe(400);
    // Task fields stack their value under the label (workbench.css .alloy-task-field), so Status
    // starts at the field's own left edge.
    const valueOffset = await drawer
      .locator(".alloy-task-field")
      .filter({ has: page.locator('[data-task-field="column"]') })
      .evaluate(node => {
        const value = node.querySelector('[data-task-field="column"]')!;
        return value.getBoundingClientRect().x - node.getBoundingClientRect().x;
      });
    expect(valueOffset).toBe(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(drawer).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await drawer.getByRole("button", { name: "Close", exact: true }).click();
    await page.setViewportSize({ width: 1586, height: 992 });

    const title = `Isolated Board conflict ${Date.now()}`;
    await page.getByRole("button", { name: "Create Task", exact: true }).click();
    await drawer.getByRole("textbox", { name: "Title", exact: true }).fill(title);
    await drawer.getByRole("textbox", { name: "Description", exact: true }).fill("Initial task description.");
    await drawer.getByRole("button", { name: "Create Task", exact: true }).click();
    await expect(page).not.toHaveURL(/task=new/);
    createdId = new URL(page.url()).searchParams.get("task")!; expect(createdId).toBeTruthy();
    await expect.poll(async () => (await read(context, taskPath(createdId!))).title).toBe(title);

    await drawer.getByRole("button", { name: "Task Actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Archive Task", exact: true }).click();
    await expect(drawer).toHaveCount(0);
    expect((await read(context, taskPath(createdId))).archivedAt).toBeTruthy();
    await page.getByRole("button", { name: "Kanban Board Options", exact: true }).click();
    await page.getByRole("menuitem", { name: "Show Archived Tasks", exact: true }).click();
    await page.getByRole("button", { name: title, exact: true }).click();
    await drawer.getByRole("button", { name: "Task Actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Restore Task", exact: true }).click();
    await expect(drawer).toHaveCount(0);
    expect((await read(context, taskPath(createdId))).archivedAt).toBeFalsy();
    await page.getByRole("button", { name: "Kanban Board Options", exact: true }).click();
    await page.getByRole("menuitem", { name: "Show Current Tasks", exact: true }).click();
    const card = page.locator(".alloy-task-card").filter({ has: page.getByRole("button", { name: title, exact: true }) });
    await card.dragTo(page.locator('[data-column="in-progress"]'), { targetPosition: { x: 80, y: 35 } });
    await expect.poll(async () => (await read(context, taskPath(createdId!))).column).toBe("in-progress");
    await expect(page.locator('[data-column="in-progress"]')).toContainText(title);

    await page.getByRole("button", { name: title, exact: true }).click();
    await drawer.getByRole("textbox", { name: "Description", exact: true }).fill("Local draft to preserve after a stale save.");
    const baseline = await read(context, taskPath(createdId));
    const { csrfToken } = await (await context.request.get(`${api}/auth/session`, { headers })).json();
    const remoteTitle = `${title} — remote`;
    const remote = await context.request.patch(`${api}/alloy${taskPath(createdId)}`, { headers: { ...headers, "X-CSRF-Token": csrfToken }, data: { revision: baseline.revision, data: { title: remoteTitle, description: "Authoritative remote description." } } });
    expect(remote.ok(), await remote.text()).toBe(true);
    const response = page.waitForResponse(response => response.url() === `${api}/alloy${taskPath(createdId!)}` && response.request().method() === "PATCH");
    await drawer.getByRole("button", { name: "Save Changes", exact: true }).click();
    expect((await response).status()).toBe(409);
    await expect(drawer.getByRole("textbox", { name: "Description", exact: true })).toHaveValue("Local draft to preserve after a stale save.");
    await expect(drawer.locator(".alloy-task-conflict")).toContainText("Your edits are still here.");
    await drawer.locator(".alloy-task-conflict").getByRole("button", { name: "Reload Latest", exact: true }).click();
    await expect(drawer.locator(".alloy-task-confirm")).toContainText("Your Unsaved Edits Will Be Discarded.");
    await drawer.locator(".alloy-task-confirm").getByRole("button", { name: "Reload Latest", exact: true }).click();
    await expect(drawer.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(remoteTitle);
    await expect(drawer.getByRole("textbox", { name: "Description", exact: true })).toHaveValue("Authoritative remote description.");
    await drawer.getByRole("button", { name: "Task Actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Delete Task", exact: true }).click();
    await drawer.locator(".alloy-task-confirm").getByRole("button", { name: "Delete Task", exact: true }).click();
    await expect(drawer).toHaveCount(0);
    expect((await context.request.get(`${api}/alloy${taskPath(createdId)}`, { headers })).status()).toBe(404);
    createdId = undefined;
  } finally {
    if (createdId) {
      const response = await context.request.get(`${api}/alloy${taskPath(createdId)}`, { headers });
      if (response.ok()) { const task = await response.json(); await post(context, `${taskPath(createdId)}/lifecycle`, { action: "delete", revision: task.revision, orderRevision: task.orderRevision }); }
    }
  }
});

test("image contribution and iteration upload preserve both real media versions", async ({ page, context }, testInfo) => {
  await login(context); const data = await fixture(context), room = `/alloy/messages/${data.room}`;
  const title = `Isolated image upload ${Date.now()}`;
  await page.goto(`${room}?uploadWork=image`);
  await expect(page.getByRole("heading", { name: "Add to Workbench", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  await page.locator(".alloy-contribution-editor").getByText("Upload File(s)", { exact: true }).click();
  const uploads = page.getByRole("dialog", { name: "Upload File(s)", exact: true });
  await uploads.locator('input[type="file"]').setInputFiles({ name: "unsupported.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 unsupported image fixture") });
  await expect(uploads.getByRole("alert")).toContainText("Choose a supported file type for this destination.");
  await uploads.locator('input[type="file"]').setInputFiles(resolve("public/media/products/patchwork-component-inspector.webp"));
  await expect(uploads.locator(".upload-queue-row").filter({ hasText: "patchwork-component-inspector.webp" }).getByText("Uploaded", { exact: true })).toBeVisible();
  await uploads.getByRole("button", { name: "Close Dialog", exact: true }).click();
  await expect(page.getByText("patchwork-component-inspector.webp uploaded", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add to Workbench", exact: true }).click();
  await expect(page.locator(".alloy-worktable h1")).toHaveText(title);
  await expect.poll(() => page.locator(".alloy-image-canvas img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const id = new URL(page.url()).searchParams.get("artifact")!;
  const first = await read(context, `/artifacts/${id}`);
  expect(first.versions).toHaveLength(1); expect(first.versions[0].mediaId).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath("created-image-contribution.png") });
  await page.getByRole("button", { name: "Iteration History", exact: true }).click();
  await page.getByRole("button", { name: "Add an Iteration", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Add an Iteration", exact: true })).toBeVisible();
  await page.locator(".alloy-contribution-editor").getByText("Upload File(s)", { exact: true }).click();
  await uploads.locator('input[type="file"]').setInputFiles(resolve("public/media/products/fieldnotes-observation-notebook.webp"));
  await expect(uploads.locator(".upload-queue-row").filter({ hasText: "fieldnotes-observation-notebook.webp" }).getByText("Uploaded", { exact: true })).toBeVisible();
  await uploads.getByRole("button", { name: "Close Dialog", exact: true }).click();
  await expect(page.getByText("fieldnotes-observation-notebook.webp uploaded", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "What Changed?", exact: true }).fill("Real replacement image upload; earlier media must remain available.");
  await page.getByRole("button", { name: "Add an Iteration", exact: true }).click();
  await expect(page.locator(".alloy-worktable h1")).toHaveText(title);
  await expect(page).not.toHaveURL(/version=new/);
  await expect.poll(() => page.locator(".alloy-image-canvas img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const updated = await read(context, `/artifacts/${id}?history=true`);
  expect(updated.artifact.latestVersion).toBe(2); expect(updated.versions).toHaveLength(2);
  const newest = updated.versions.find((version: { version: number }) => version.version === 2);
  expect(newest.mediaId).toBeTruthy(); expect(newest.mediaId).not.toBe(first.versions[0].mediaId);
  expect(updated.versions.find((version: { version: number }) => version.version === 1).mediaId).toBe(first.versions[0].mediaId);
  await page.screenshot({ path: testInfo.outputPath("new-image-iteration.png") });
  await page.goto(`${room}?artifact=${id}&iteration=${first.versions[0].id}`);
  await expect.poll(() => page.locator(".alloy-image-canvas img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".alloy-worktable h1")).toHaveText(title);
});
