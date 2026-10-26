import { test, expect, type Page } from "@playwright/test";
import { mkdir,readFile } from "node:fs/promises";
const policies=JSON.parse(await readFile(new URL("../src/content/policies.json",import.meta.url),"utf8")) as {kind:string;publicVersion?:string}[];
// Existing manually started isolated API harness on 3001; live/demo Vite on
// 5174/5178. Never point this integration configuration at a hosted database.
const demo = process.env.FOUNDRY_INFO_DEMO || "http://localhost:5178",
  api =
    process.env.FOUNDRY_INFO_API || "http://localhost:3001/api/showcase/domain";
async function capture(page: Page, name: string, width: number) {
  await mkdir("artifacts/didit/integration", { recursive: true });
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/didit/integration/${name}-${width}.png`,
    fullPage: true,
  });
}
test("demo has no Discord entry, sharing, simulations or callable backend connection routes", async ({
  page,
}) => {
  const session = await (
    await page.request.get(api + "/auth/session", { headers: { Origin: demo } })
  ).json();
  expect(
    (
      await page.request.post(api + "/auth/demo", {
        headers: { Origin: demo, "X-CSRF-Token": session.csrfToken },
        data: { profileId: "morgan" },
      })
    ).status(),
  ).toBe(204);
  for (const path of [
    "/workspace/account?connect=discord#discord",
    "/demo/controls",
    "/projects/afterlight",
  ]) {
    await page.goto(demo + path);
    await expect(
      page.getByRole("button", {
        name: /Connect Discord|Share to Discord|Join Server|Verify Identity With Didit/,
      }),
    ).toHaveCount(0);
    await expect(
      page.locator(
        'a[href*="connect=discord"],a[href*="discord.gg"],a[href*="discord.com/invite"],a[href*="discord.com/channels"]',
      ),
    ).toHaveCount(0);
  }
  for (const path of [
    "/discord/connect",
    "/discord/join",
    "/discord/consent",
    "/discord/demo/link",
    "/discord/identity/start",
  ])
    expect(
      (
        await page.request.post(api + path, {
          headers: { Origin: demo, "X-CSRF-Token": session.csrfToken },
          data: {},
        })
      ).status(),
    ).toBe(403);
  await capture(page, "demo-no-discord", 375);
});
test("public pages retain metadata, current policies, accessible FAQ and production/demo separation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [path, title] of [
    ["about", "About Foundry"],
    ["how-it-works", "How It Works"],
    ["guidelines", "Community Guidelines"],
    ["terms", "Terms of Service"],
    ["privacy", "Privacy Policy"],
    ["commercial-access-agreement", "Foundry Commercial Access Agreement"],
    ["help", "Help & FAQ"],
  ]) {
    await page.goto("/" + path);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Foundry`);
    expect(
      await page.locator('meta[name="description"]').getAttribute("content"),
    ).toBeTruthy();
    const policy = policies.find(
      (p) =>
        p.kind ===
        (path === "commercial-access-agreement" ? "commercial-access" : path),
    );
    if (policy)
      await expect(page.locator(".policy-version")).toContainText(
        "Version " + policy.publicVersion,
      );
    const broken = await page
      .locator('main a[href^="#"]')
      .evaluateAll((links) =>
        links
          .filter(
            (a) => !document.getElementById(a.getAttribute("href")!.slice(1)),
          )
          .map((a) => a.textContent),
      );
    expect(broken).toEqual([]);
    for (const width of [1440, 768, 375]) await capture(page, path, width);
  }
  const question = page
    .locator("summary")
    .filter({ hasText: "How Do Identity Verification and Signing Work?" });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("details[open]")).toContainText(
    "Enter your full legal name",
  );
  await page.goto("/");
  await expect(page.getByText("Explore the Demo", { exact: true })).toHaveCount(
    0,
  );
  await page.goto(demo + "/help");
  await expect(
    page.getByText("Demo Environment", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("summary").filter({ hasText: "How Do I Connect Discord?" }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});
