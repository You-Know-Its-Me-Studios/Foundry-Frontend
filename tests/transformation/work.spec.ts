import { test, expect, type Page } from "@playwright/test";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const axeScript = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
test.beforeEach(async ({ request }) => {
  const fixture = await (await request.get("http://localhost:3030")).json();
  expect((await request.post("http://localhost:3030/test-boundary", { headers: { "X-Fixture-Key": fixture.fixtureKey } })).status()).toBe(204);
});
async function audit(page: Page, name: string) {
  await page.addScriptTag({ content: axeScript });
  const result = await page.evaluate(async () => (window as any).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } }));
  await writeFile(`artifacts/transformation/axe-${name}.json`, JSON.stringify(result.violations, null, 2));
  expect(result.violations.map((v: any) => ({ id: v.id, nodes: v.nodes.map((n: any) => n.target) })), name).toEqual([]);
}
async function login(page: Page, who: "owner" | "reviewer", app = "foundry", next = "/share") {
  const fixture = await (
    await page.request.get("http://localhost:3030")
  ).json();
  await page.goto(`/sign-in?app=${app}&next=${encodeURIComponent(next)}`);
  await page.getByLabel(/^Email$/i).fill(fixture[who].email);
  await page.getByLabel(/^Password$/i).fill(fixture.password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  await expect(page).toHaveURL(new RegExp(next.split("?")[0]));
}

test("More menu stays aligned and dismisses with outside input, Escape and navigation", async ({ page }) => {
  await mkdir("artifacts/header-menu", { recursive: true });
  for (const signedIn of [false, true]) {
    if (signedIn) {
      await login(page, "owner", "foundry", "/");
      await expect(page.locator(".account-avatar-button")).toBeVisible();
    }
    await page.goto("/");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await expect(page.locator(".site-header")).toHaveAttribute("data-navigation", "inline");
    if (signedIn) await expect(page.locator(".account-avatar-button")).toBeVisible();
    const menu = page.locator(".site-more"), trigger = menu.locator("summary");
    const before = await trigger.boundingBox();
    await trigger.click();
    await expect(menu.getByRole("link", { name: "Opportunities", exact: true })).toBeVisible();
    expect(await trigger.boundingBox()).toEqual(before);
    expect(await menu.evaluate(element => getComputedStyle(element).borderBottomWidth)).toBe("0px");
    await page.screenshot({ path: `artifacts/header-menu/open-${signedIn ? "member" : "visitor"}-1440.png` });
    await page.locator("h1").click();
    await expect(menu).not.toHaveAttribute("open", "");
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(menu.getByRole("link", { name: "Opportunities", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.locator(".primary-navigation a").first().focus();
    await expect(menu).not.toHaveAttribute("open", "");
    await trigger.click();
    await menu.getByRole("link", { name: "Help", exact: true }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(menu).not.toHaveAttribute("open", "");
    await page.goto("/");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open Navigation", exact: true }).click();
    const share = page.locator(".secondary-navigation > a");
    const shareBefore = await share.boundingBox();
    const mobileBefore = await trigger.boundingBox();
    await trigger.click();
    await expect(menu.getByRole("link", { name: "Help", exact: true })).toBeVisible();
    expect(await share.boundingBox()).toEqual(shareBefore);
    expect(await trigger.boundingBox()).toEqual(mobileBefore);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `artifacts/header-menu/open-${signedIn ? "member" : "visitor"}-390.png` });
    await page.mouse.click(380, 830);
    await expect(menu).not.toHaveAttribute("open", "");
    await page.getByRole("button", { name: "Open Navigation", exact: true }).click();
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(page.locator("#app-navigation")).toHaveAttribute("data-open", "true");
    await page.keyboard.press("Escape");
    await expect(page.locator("#app-navigation")).toHaveAttribute("data-open", "false");
    await expect(page.getByRole("button", { name: "Open Navigation", exact: true })).toBeFocused();
  }
});

test("public keyboard focus, reduced motion and narrow reflow remain usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const focusEvidence: unknown[] = [];
  for (const path of ["/", "/explore", "/feedback", "/learn", "/alloy", "/work-example"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    for (let index = 0; index < 18; index++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement, rect = el.getBoundingClientRect();
        const x = Math.max(0, rect.left) + (Math.min(innerWidth, rect.right) - Math.max(0, rect.left)) / 2;
        const y = Math.max(0, rect.top) + (Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top)) / 2;
        const over = document.elementFromPoint(x, y), style = getComputedStyle(el);
        return { label: el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 100) || el.tagName, width: rect.width, height: rect.height, covered: !over || !(el === over || el.contains(over)), outline: style.outlineStyle, shadow: style.boxShadow };
      });
      expect(focus.width, `${path} ${focus.label}`).toBeGreaterThan(0);
      expect(focus.covered, `${path} ${focus.label}`).toBe(false);
      focusEvidence.push({ path, index, ...focus });
    }
    await page.screenshot({ path: `artifacts/transformation/keyboard-${path === "/" ? "home" : path.slice(1)}-390.png` });
    //320 CSS pixels is the reflow width corresponding to a1280px viewport at400%.
    //CSS zoom does not update media-query viewport widths and is not browser zoom.
    await page.setViewportSize({ width: 320, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} 320px reflow`).toBe(true);
    await page.screenshot({ path: `artifacts/transformation/reflow-${path === "/" ? "home" : path.slice(1)}-320.png` });
  }
  await writeFile("artifacts/transformation/keyboard-evidence.json", JSON.stringify({ limits: "Chrome keyboard focus checks and320 CSS-pixel reflow, not screen-reader or native browser zoom certification.", items: focusEvidence }, null, 2));
});

test("private version exports and AI assistance retain the exact scope (provider stubbed)", async ({ page }) => {
  await login(page, "owner");
  await page.getByLabel(/^Name$/i).fill("Design decision notebook");
  await page.getByLabel("What does it do or explore?").fill("A text prototype exploring how to explain a keyboard-first timer.");
  await page.getByLabel("Or paste a text artifact").fill("SelectedDesignExcerpt: Start is a native button.");
  await page.getByLabel("Type of work").selectOption("design");
  await page.getByLabel("AI tools used").fill("An AI assistant");
  await page.getByLabel("How did AI help, and what did you decide?").fill("AI drafted labels; I chose a native button. No tests were run.");
  await page.getByLabel("Visibility", { exact: true }).selectOption("private");
  await page.getByRole("button", { name: "Save work and version", exact: true }).click();
  await expect(page).toHaveURL(/\/work\//);
  const workId = new URL(page.url()).pathname.split("/").at(-1)!;
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export version notes", exact: true }).click();
  const download = await downloadPromise;
  const text = await readFile((await download.path())!, "utf8");
  expect(text).toContain("SelectedDesignExcerpt"); expect(text).toContain("Visibility: Private"); expect(text).toContain("Creator-described checks");
  const link = await page.getByRole("link", { name: "Use AI with this version in Alloy", exact: true }).getAttribute("href");
  const versionId = new URL(link!, "http://localhost").searchParams.get("version")!;
  await login(page, "owner", "alloy", link!);
  const quotes: any[] = [], sends: any[] = [];
  await page.route("**/api/alloy/flux/quote", async route => { quotes.push(route.request().postDataJSON()); await route.fulfill({ json: { enabled: true, estimateUnits: 10000, maximumUnits: 20000, balanceUnits: 100000, model: "fixture-model", rateVersion: "fixture-rate", audience: "private", chargingMode: "paid" } }); });
  await page.route("**/api/alloy/flux/requests", async route => {
    if (route.request().method() !== "POST") return route.continue();
    sends.push(route.request().postDataJSON());
    await route.fulfill({ status: 503, json: { error: { code: "STORAGE", message: "Isolated provider failure for retry verification." } } });
  });
  const assistance = page.getByRole("region", { name: "AI assistance for this version" });
  await expect(assistance).toContainText("conversation history are excluded");
  await assistance.getByLabel("Your focus").fill("Suggest one keyboard check.");
  await assistance.getByRole("button", { name: "Review scope and cost", exact: true }).click();
  await expect(assistance.getByRole("region", { name: "Selected work AI scope and cost" })).toContainText("maximum 2 credits");
  expect(quotes[0].workContext).toEqual({ workId, versionId }); expect(sends).toEqual([]);
  await assistance.getByRole("button", { name: "Run selected-version assistance", exact: true }).click();
  await expect(assistance.getByText("Isolated provider failure for retry verification.", { exact: true })).toBeVisible();
  await assistance.getByRole("button", { name: "Run selected-version assistance", exact: true }).click();
  await expect.poll(() => sends.length).toBe(2);
  expect(sends[1]).toEqual(sends[0]); expect(sends[0].workContext).toEqual({ workId, versionId });
  expect(sends[0].body).not.toContain("SelectedDesignExcerpt");
  await page.screenshot({ path: "artifacts/transformation/work-ai-scope-1440.png", fullPage: true });
});
test("AI scope and maximum charge require confirmation before submission (provider responses stubbed)", async ({ page }) => {
  const submissions: Record<string, unknown>[] = [];
  await page.route("**/api/alloy/flux/quote", route => route.fulfill({ json: { enabled: true, estimateUnits: 10000, maximumUnits: 20000, balanceUnits: 100000, model: "fixture-model", rateVersion: "fixture-rate", audience: "private", chargingMode: "paid" } }));
  await page.route("**/api/alloy/flux/requests", async route => {
    if (route.request().method() !== "POST") return route.continue();
    submissions.push(route.request().postDataJSON());
    await route.fulfill({ status: 503, json: { error: { code: "STORAGE", message: "The isolated provider is unavailable." } } });
  });
  await login(page, "owner", "alloy", "/alloy/messages");
  await page.goto("/alloy/messages/new?to=flux-ai");
  const input = page.locator(".alloy-composer textarea");
  await input.fill("Suggest checks for my keyboard timer. Do not claim you ran it.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const scope = page.getByRole("region", { name: "AI scope and cost" });
  await expect(scope).toContainText("maximum 2 credits");
  await expect(scope).toContainText("private AI conversation");
  await expect(scope).toContainText("does not run code");
  expect(submissions).toEqual([]);
  await input.fill("Explain the first interaction instead.");
  await expect(scope).toHaveCount(0);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(scope).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  expect(submissions).toEqual([]);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(scope).toBeVisible();
  await page.screenshot({ path: "artifacts/transformation/ai-scope-cost-1440.png", fullPage: true });
  await page.getByRole("button", { name: "Run AI assistance", exact: true }).click();
  await expect.poll(() => submissions.length).toBe(1);
  expect(submissions[0]).toMatchObject({ body: "Explain the first interaction instead.", maxChargeUnits: 20000 });
  await expect(page.getByText("The isolated provider is unavailable.", { exact: true })).toBeVisible();
});

test("creator shares, reviewer observes, creator revises, reviewer separately rechecks", async ({
  page,
  browser,
}) => {
  await login(page, "owner");
  await page.getByLabel(/^Name$/i).fill("Keyboard timer experiment");
  await page
    .getByLabel("What does it do or explore?")
    .fill(
      "A small focus timer exploring whether its first action is understandable and usable with a keyboard.",
    );
  await page
    .getByLabel("Artifact, preview or demo link")
    .fill("https://example.test/timer");
  await page.getByLabel("AI tools used").fill("An AI coding assistant");
  await page
    .getByLabel("How did AI help, and what did you decide?")
    .fill(
      "AI drafted the controls. I chose the focus duration and reviewed the visible labels.",
    );
  await page.getByLabel("I would like feedback").check();
  await page
    .getByLabel("What would you like someone to look at?")
    .fill("Can you start the timer using only a keyboard?");
  await page.getByRole("button", { name: "Publish work", exact: true }).click();
  await expect(page).toHaveURL(/\/work\//);
  const firstUrl = page.url();
  await expect(
    page.getByRole("heading", {
      name: "Keyboard timer experiment",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("No checks documented yet.", { exact: true }),
  ).toBeVisible();
  const context = await browser.newContext({
    baseURL: "http://localhost:5196",
  });
  const reviewer = await context.newPage();
  await login(reviewer, "reviewer");
  await reviewer.goto("/feedback");
  await reviewer.getByRole("button", { name: "Your review availability", exact: true }).click();
  await reviewer.getByLabel("Reviews you can offer in the next seven days").selectOption("2");
  await reviewer.getByLabel("What can you help inspect?").fill("A five-minute keyboard check of a small web interface.");
  await reviewer.getByRole("button", { name: "Save availability", exact: true }).click();
  await expect(reviewer.getByText("Up to 2 more reviews offered", { exact: false })).toBeVisible();
  await reviewer.goto(firstUrl);
  await reviewer.getByRole("button", { name: "Follow updates", exact: true }).click();
  await reviewer
    .getByLabel(/^Your\ observation$/i)
    .fill(
      "Tab skips the start action, so I cannot start the timer with the keyboard.",
    );
  await reviewer.getByLabel(/^Where\?$/i).fill("First screen: start control");
  await reviewer.goto("/explore");
  await reviewer.goto(firstUrl);
  await expect(reviewer.getByLabel(/^Your\ observation$/i)).toHaveValue("Tab skips the start action, so I cannot start the timer with the keyboard.");
  await expect(reviewer.getByLabel(/^Where\?$/i)).toHaveValue("First screen: start control");
  await reviewer
    .getByRole("button", { name: "Share feedback", exact: true })
    .click();
  await expect(
    reviewer.getByText("Tab skips the start action", { exact: false }).first(),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Mark helpful", exact: true }).click();
  await expect(page.getByText("Marked helpful by the creator", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add version", exact: true }).click();
  await page
    .getByLabel(/^Version\ title$/i)
    .fill("Keyboard-accessible control");
  await page
    .getByLabel(/^Artifact\ or\ demo\ link$/i)
    .fill("https://example.test/timer-v2");
  await page
    .getByLabel("What changed and why?")
    .fill(
      "Replaced the clickable element with a native button so keyboard users can reach the timer action.",
    );
  await page
    .getByLabel(/^How\ AI\ helped$/i)
    .fill("AI suggested a button; I inspected the markup.");
  await page
    .getByLabel(/^What\ you\ checked$/i)
    .fill("Tab and Enter work in desktop Chrome.");
  await page
    .getByLabel(/^Limitations\ and\ uncertainty$/i)
    .fill("Screen reader use and mobile behavior have not been tested.");
  await page.getByLabel(/^Version\ visibility$/i).selectOption("public");
  await page.getByLabel("This changes what someone can do or understand, beyond a minor edit.").check();
  await page.getByRole("button", { name: "Save version", exact: true }).click();
  await expect(
    page.getByRole("link", {
      name: "Version 2 · Keyboard-accessible control",
      exact: true,
    }),
  ).toBeVisible();
  await reviewer.goto("/activity");
  await expect(reviewer.getByText("A followed work has a substantive revision", { exact: false })).toBeVisible();
  await reviewer.goto(firstUrl);
  await page.getByRole("button", { name: "Respond", exact: true }).click();
  await page.getByLabel(/^Response$/i).selectOption("addressed");
  await page
    .getByLabel(/^Version$/i)
    .selectOption({ label: "Version 2: Keyboard-accessible control" });
  await page
    .getByLabel(/^Explanation$/i)
    .fill("I changed the control. This still needs your recheck.");
  await page
    .getByRole("button", { name: "Save response", exact: true })
    .click();
  await expect(
    page.getByText("Addressed by creator; reviewer recheck is separate", {
      exact: true,
    }),
  ).toBeVisible();
  await reviewer.reload();
  await reviewer
    .getByRole("button", { name: "Record a recheck", exact: true })
    .click();
  await reviewer
    .getByLabel(/^Version$/i)
    .selectOption({ label: "Version 2: Keyboard-accessible control" });
  await reviewer
    .getByLabel(/^What\ did\ you\ recheck\?$/i)
    .fill(
      "Tab reaches Start and Enter begins the timer in desktop Chrome. I did not check mobile.",
    );
  await reviewer
    .getByRole("button", { name: "Save recheck", exact: true })
    .click();
  await expect(
    reviewer.getByText(/Reviewer recheck · confirmed · Version 2/),
  ).toBeVisible();
  await reviewer.goto("/feedback");
  await expect(reviewer.getByText("Up to 1 more reviews offered", { exact: false })).toBeVisible();
  await reviewer.goto(firstUrl);
  await reviewer.getByRole("button", { name: "Mute updates", exact: true }).click();
  await expect(reviewer.getByRole("button", { name: "Unmute updates", exact: true })).toBeVisible();
  await reviewer.getByRole("button", { name: "Unfollow work", exact: true }).click();
  await reviewer.reload();
  await expect(reviewer.getByRole("heading", { name: "Keyboard timer experiment", exact: true })).toBeVisible();
  await expect(reviewer.getByText(/Reviewer recheck · confirmed · Version 2/)).toBeVisible();
  await expect(reviewer.getByRole("button", { name: "Follow updates", exact: true })).toBeVisible();
  await page.reload();
  await mkdir("artifacts/transformation", { recursive: true });
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `artifacts/transformation/work-${width}.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await audit(page, "work-dark-1440");
  const workPath = new URL(firstUrl).pathname + new URL(firstUrl).search;
  const alloyPath = `/alloy${workPath}`;
  await login(page, "owner", "alloy", alloyPath);
  await expect(page.getByRole("heading", { name: "Keep developing this work" })).toBeVisible();
  await page.getByRole("button", { name: "Create personal workspace", exact: true }).click();
  await expect(page).toHaveURL(/\/alloy\/communities\//);
  const workspaceUrl = page.url();
  await page.goto(alloyPath);
  await page.getByRole("button", { name: "Make a linked task", exact: true }).click();
  await page.getByRole("button", { name: "Create linked task", exact: true }).click();
  await page.getByRole("link", { name: "Open linked task", exact: true }).click();
  await expect(page).toHaveURL(/task=/);
  await expect(page.getByRole("link", { name: /Feedback on Keyboard timer experiment, version 1/ })).toBeVisible();
  await page.getByRole("link", { name: /Feedback on Keyboard timer experiment, version 1/ }).click();
  await expect(page).toHaveURL(/\/alloy\/work\/.*request=/);
  await expect(page.getByText("Tab skips the start action", { exact: false }).first()).toBeVisible();
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `artifacts/transformation/alloy-work-${width}.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await audit(page, "alloy-work-dark-1440");
  await page.goto("/alloy/settings");
  await page.getByLabel("Appearance on this browser").selectOption("light");
  await page.goto(alloyPath);
  await expect(page.getByRole("heading", { name: "Keep developing this work" })).toBeVisible();
  await page.screenshot({ path: "artifacts/transformation/alloy-work-light-1440.png", fullPage: true });
  await audit(page, "alloy-work-light-1440");
  await page.goto(workspaceUrl);
  await page.getByRole("button", { name: "Add to Workbench", exact: true }).click();
  await page.locator(".alloy-workbench-room-choice a").first().click();
  await page.getByLabel("Title", { exact: true }).fill("Private timer process");
  await page.getByLabel("Text", { exact: true }).fill("Public excerpt: keyboard focus order is start, pause, reset.\nPrivate note: an unfinished experiment that stays in this workspace.");
  await page.getByRole("button", { name: "Add to Workbench", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Private timer process", exact: true })).toBeVisible();
  const artifactUrl = page.url();
  await expect(page.getByRole("combobox", { name: "Displayed Version", exact: true })).toHaveText("Version 1");
  await page.getByLabel("Observation", { exact: true }).fill("Version 1 observation: explain whether Reset also pauses the timer.");
  await page.getByRole("button", { name: "Add an Observation", exact: true }).click();
  await expect(page.getByText("Version 1 observation: explain whether Reset also pauses the timer.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Version History", exact: true }).click();
  await page.getByRole("button", { name: "Add a Version", exact: true }).click();
  await page.getByLabel("Updated Content").fill("Version 2: Reset pauses the timer and returns it to five minutes. Private note: this remains an unexecuted specification.");
  await page.getByLabel("What Changed?").fill("Clarified Reset after the version 1 observation. Runtime behavior still needs testing.");
  await page.getByRole("button", { name: "Add a Version", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Displayed Version", exact: true })).toHaveText("Version 2");
  await expect(page.getByText("Version 1 observation: explain whether Reset also pauses the timer.", { exact: true })).toHaveCount(0);
  await page.locator(".alloy-viewer-toolbar").getByRole("button", { name: "Compare Versions", exact: true }).click();
  await expect(page.locator(".alloy-viewer")).toContainText("Version 2: Reset pauses");
  await expect(page.locator(".alloy-viewer")).toContainText("Public excerpt: keyboard focus order");
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `artifacts/transformation/alloy-comparison-${width}.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "Back to Contribution", exact: true }).click();
  await page.getByRole("combobox", { name: "Displayed Version", exact: true }).click();
  await page.getByRole("option", { name: "Version 1", exact: true }).click();
  await expect(page.getByText("Version 1 observation: explain whether Reset also pauses the timer.", { exact: true })).toBeVisible();
  const discussionUrl = new URL(artifactUrl); discussionUrl.search = "";
  await page.goto(discussionUrl.href);
  await page.getByRole("button", { name: "Anchors", exact: true }).click();
  await page.getByRole("button", { name: "Add Anchor", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Title", { exact: true }).fill("Reset pauses the timer");
  await page.getByRole("dialog").getByLabel("Context", { exact: true }).fill("Design decision: Reset returns the timer to five minutes and pauses it. This is not approval of implementation.");
  await page.getByRole("button", { name: "Create an Anchor", exact: true }).click();
  const overviewUrl = new URL(workspaceUrl); overviewUrl.searchParams.delete("view");
  await page.goto(overviewUrl.href);
  await expect(page.locator(".alloy-briefing-section.decisions")).toContainText("Reset pauses the timer");
  await page.locator(".alloy-briefing-section.decisions").getByRole("link").filter({ hasText: "Reset pauses the timer" }).click();
  await expect(page.locator(".alloy-anchor-row")).toContainText("This is not approval of implementation.");
  await page.goto(artifactUrl);
  await page.getByRole("combobox", { name: "Displayed Version", exact: true }).click();
  await page.getByRole("option", { name: "Version 1", exact: true }).click();
  await page.getByRole("button", { name: "Publish selected version to Foundry", exact: true }).click();
  await page.getByLabel(/^Public work page$/i).selectOption({ label: "Keyboard timer experiment" });
  await page.getByLabel(/^Selected excerpt$/i).fill("Public excerpt: keyboard focus order is start, pause, reset.");
  await page.getByLabel(/^How AI helped$/i).fill("AI suggested a control order; I selected this sequence.");
  await page.getByLabel(/^What you checked$/i).fill("I inspected the names; actual keyboard execution remains unchecked for this excerpt.");
  await page.getByLabel(/^Limitations$/i).fill("This excerpt describes intent, not a running implementation.");
  await page.getByRole("button", { name: "Preview publication", exact: true }).click();
  const publication = page.locator("section.work-form");
  await expect(publication).toContainText("Public excerpt: keyboard focus order");
  await expect(publication).not.toContainText("Private note:");
  await page.screenshot({ path: "artifacts/transformation/alloy-publication-preview-1440.png", fullPage: true });
  await page.getByRole("button", { name: "Publish this selected version", exact: true }).click();
  await expect(page).toHaveURL(/\/work\/.*version=/);
  const publicUrl = page.url();
  const anonymous = await browser.newContext({ baseURL: "http://localhost:5196" }), visitor = await anonymous.newPage();
  await visitor.goto(publicUrl!);
  await expect(visitor.getByText("Public excerpt: keyboard focus order is start, pause, reset.", { exact: true })).toBeVisible();
  await expect(visitor.getByText("Private note:", { exact: false })).toHaveCount(0);
  await visitor.goto(artifactUrl);
  await expect(visitor.getByText("Private note:", { exact: false })).toHaveCount(0);
  await page.goto(publicUrl!);
  await page.locator("#versions li").filter({ hasText: "Private timer process" }).getByRole("button", { name: "Make version private", exact: true }).click();
  await visitor.goto(publicUrl!);
  await expect(visitor.getByText("Public excerpt: keyboard focus order is start, pause, reset.", { exact: true })).toHaveCount(0);
  await page.goto(artifactUrl);
  await page.getByRole("combobox", { name: "Displayed Version", exact: true }).click();
  await page.getByRole("option", { name: "Version 1", exact: true }).click();
  await expect(page.getByText("Private note: an unfinished experiment", { exact: false }).first()).toBeVisible();
  await anonymous.close();
  expect(workspaceUrl).toContain("view=work");
  await context.close();
});
test("anonymous home, example and goal-based learning are usable at narrow widths", async ({
  page,
}) => {
  await mkdir("artifacts/transformation", { recursive: true });
  for (const path of [
    "/",
    "/explore",
    "/feedback",
    "/learn",
    "/alloy",
    "/work-example",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
        path: `artifacts/transformation/${path === "/" ? "home" : path.slice(1)}-${width}.png`,
        fullPage: true,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      ).toBe(true);
    }
  }
  await page.goto("/");
  await audit(page, "home-dark-1440");
  await page.getByLabel("Appearance on this browser").selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByLabel("Appearance on this browser")).toBeVisible();
  await page.screenshot({ path: "artifacts/transformation/home-light-1440.png", fullPage: true });
  await audit(page, "home-light-1440");
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.screenshot({ path: "artifacts/transformation/home-light-390.png", fullPage: true });
  for (const path of ["/explore", "/feedback", "/learn", "/alloy"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await audit(page, `${path.slice(1)}-light-390`);
    await page.screenshot({ path: `artifacts/transformation/${path.slice(1)}-light-390.png`, fullPage: true });
  }
  await page.goto("/");
  await page.getByLabel("Appearance on this browser").selectOption("dark");
  await page.goto("/work-example");
  await page
    .getByRole("button", { name: "Start 5-minute focus", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Pause focus timer" }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", {
      name: /Start 5-minute focus|Resume focus timer/,
    }),
  ).toBeVisible();
  await page.goto("/learn?goal=test-improve");
  await expect(page.getByRole("heading", { name: "Test and improve a project", exact: true })).toBeVisible();
  await page.goto("/learn");
  await expect(
    page.getByRole("heading", {
      name: "Make a first useful thing",
      exact: true,
    }),
  ).toBeVisible();
});
test("a learner saves private progress, resumes a draft, publishes one selected version and revokes it", async ({ page, browser }) => {
  await login(page, "owner", "foundry", "/learn");
  await page.getByRole("link", { name: "Save the work you make" }).click();
  await expect(page.getByLabel("Visibility", { exact: true })).toHaveValue("private");
  await page.getByLabel("Name", { exact: true }).fill("Private learning experiment");
  await page.getByLabel("What does it do or explore?").fill("An example input and output that I am inspecting before sharing anything publicly.");
  await page.getByLabel("Or paste a text artifact").fill("Input: hello. Output: HELLO. Unicode behavior is not understood yet.");
  await page.getByLabel("AI tools used").fill("An AI assistant");
  await page.getByLabel("How did AI help, and what did you decide?").fill("It suggested an example. I selected the input and will inspect its assumptions.");
  await page.getByRole("button", { name: "Save private draft", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Private draft saved" })).toBeVisible();
  await page.goto("/my-work");
  await page.getByRole("link", { name: "Private learning experiment", exact: true }).click();
  const draftUrl = page.url();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Private learning experiment");
  await page.goto("/share");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("");
  await page.goto(draftUrl);
  await expect(page.getByLabel("Or paste a text artifact")).toContainText("Unicode behavior");
  await page.getByRole("button", { name: "Save work and version", exact: true }).click();
  await expect(page).toHaveURL(/\/work\//);
  const workUrl = page.url(), workId = new URL(workUrl).pathname.split("/").pop()!;
  await expect(page.getByRole("heading", { name: "Your learning record", exact: true })).toBeVisible();
  const anonymous = await browser.newContext({ baseURL: "http://localhost:5196" }), visitor = await anonymous.newPage();
  await visitor.goto(workUrl);
  await expect(visitor.getByText("Input: hello.", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Record learning progress", exact: true }).click();
  await page.getByLabel("What did you make, inspect or learn?").fill("I compared ASCII and Unicode examples and documented that runtime execution is still unchecked.");
  await page.getByLabel("Learning state").selectOption("self-checked");
  await page.getByRole("button", { name: "Save learning progress", exact: true }).click();
  await expect(page.getByText("Learner self-check recorded", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Preview public work page", exact: true }).click();
  await page.getByRole("button", { name: "Publish this selected version", exact: true }).click();
  await expect(page.getByRole("button", { name: "Make work private", exact: true })).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText("Input: hello. Output: HELLO. Unicode behavior is not understood yet.", { exact: true })).toBeVisible();
  await expect(visitor.getByRole("heading", { name: "Your learning record" })).toHaveCount(0);
  await page.getByRole("button", { name: "Make work private", exact: true }).click();
  await page.getByRole("button", { name: "Confirm make work private", exact: true }).click();
  await expect(page.getByRole("button", { name: "Preview public work page", exact: true })).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText("Input: hello. Output: HELLO. Unicode behavior is not understood yet.", { exact: true })).toHaveCount(0);
  await visitor.goto(`/explore?q=${encodeURIComponent("Private learning experiment")}`);
  await expect(visitor.getByRole("link", { name: "Private learning experiment", exact: true })).toHaveCount(0);
  expect((await visitor.request.get(`http://localhost:3029/api/work/${workId}`)).status()).toBe(404);
  await anonymous.close();
});

test("learning author feedback requires optional publication and explicit notes sharing", async ({ page, browser }) => {
  const { challengeId } = await (await page.request.get("http://localhost:3030")).json();
  await login(page, "owner", "foundry", `/learning/sessions/${challengeId}`);
  await page.getByRole("link", { name: "Start a private learning output", exact: true }).click();
  await expect(page.getByLabel("Visibility", { exact: true })).toHaveValue("private");
  await page.getByLabel("Name", { exact: true }).fill("Learning output awaiting optional feedback");
  await page.getByLabel("What does it do or explore?").fill("I am inspecting how a small text transformation handles empty input.");
  await page.getByLabel("Or paste a text artifact").fill("Empty input should produce an empty result. This statement is not a runtime test.");
  await page.getByLabel("AI tools used").fill("An AI assistant");
  await page.getByLabel("How did AI help, and what did you decide?").fill("AI suggested the edge case; I wrote the expected result and chose what to inspect.");
  await page.getByRole("button", { name: "Save work and version", exact: true }).click();
  await expect(page).toHaveURL(/\/work\//); const workUrl = page.url();
  const authorContext = await browser.newContext({ baseURL: "http://localhost:5196" }), author = await authorContext.newPage();
  await login(author, "reviewer", "foundry", `/learning/sessions/${challengeId}`);
  await expect(author.getByText("No accessible submissions on this page.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Record learning progress", exact: true }).click();
  await page.getByLabel("What did you make, inspect or learn?").fill("Private learning note: I can explain the empty-input case; execution is still unchecked.");
  await page.getByLabel("Learning state").selectOption("self-checked");
  await page.getByRole("button", { name: "Save learning progress", exact: true }).click();
  await expect(page.getByText("Learner self-check recorded", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Preview public work page", exact: true }).click();
  await page.getByRole("button", { name: "Publish this selected version", exact: true }).click();
  await author.reload();
  await expect(author.getByText("No accessible submissions on this page.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Record learning progress", exact: true }).click();
  await page.getByLabel("What did you make, inspect or learn?").fill("Please inspect the stated empty-input result; I have not executed it.");
  await page.getByRole("checkbox", { name: /Share these notes and this public version/ }).check();
  await page.getByRole("button", { name: "Save learning progress", exact: true }).click();
  await author.reload();
  await expect(author.getByText("Please inspect the stated empty-input result; I have not executed it.", { exact: true })).toBeVisible();
  await expect(author.getByText("Private learning note:", { exact: false })).toHaveCount(0);
  await author.getByLabel("What did you inspect, observe and leave unchecked?").fill("I inspected the written expectation only. Explain whitespace behavior; I did not execute the transformation.");
  await author.getByRole("button", { name: "Record feedback for this submission", exact: true }).click();
  await page.goto(workUrl);
  await expect(page.getByText("I inspected the written expectation only. Explain whitespace behavior; I did not execute the transformation.", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: "Make work private", exact: true }).click();
  await page.getByRole("button", { name: "Confirm make work private", exact: true }).click();
  await author.reload();
  await expect(author.getByText("No accessible submissions on this page.", { exact: true })).toBeVisible();
  await authorContext.close();
});
