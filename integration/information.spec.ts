import { test, expect, type Page } from "@playwright/test";
import { mkdir,readFile } from "node:fs/promises";
const policies=JSON.parse(await readFile(new URL("../src/content/policies.json",import.meta.url),"utf8")) as {kind:string;publicVersion?:string}[];
// Uses the isolated API harness; never point it at a hosted database.
async function capture(page: Page, name: string, width: number) {
  await mkdir("artifacts/identity/integration", { recursive: true });
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/identity/integration/${name}-${width}.png`,
    fullPage: true,
  });
}
test("public pages retain metadata, current policies, accessible FAQ", async ({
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
    "Verification alone never signs an agreement",
  );
  await page.goto("/");
  await expect(page.getByText("Explore the Demo", { exact: true })).toHaveCount(
    0,
  );
  expect(errors).toEqual([]);
});
