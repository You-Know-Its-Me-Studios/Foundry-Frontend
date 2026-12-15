import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const policyKinds: Record<string, string> = {
  guidelines: "guidelines",
  terms: "terms",
  privacy: "privacy",
  "commercial-access-agreement": "commercial-access",
};

// Uses the isolated API harness; never point it at a hosted database.
async function capture(page: Page, name: string, width: number) {
  await mkdir("artifacts/identity/integration", { recursive: true });
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  // The header re-fits itself a moment after a resize, so the width is checked once the layout settles.
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: `artifacts/identity/integration/${name}-${width}.png`,
    fullPage: true,
  });
}

export function registerInformationSpec() {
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
      ["help", "Help & Support"],
    ]) {
      await page.goto("/" + path);
      await expect(
        page.getByRole("heading", { level: 1, name: title, exact: true }),
      ).toBeVisible();
      await expect(page).toHaveTitle(`${title} | Foundry`);
      expect(
        await page.locator('meta[name="description"]').getAttribute("content"),
      ).toBeTruthy();
      const kind = policyKinds[path];
      if (kind) {
        // The isolated API starts from the baseline documents, so the page is checked
        // against the version that API has in force, not production's.
        const current = await (
          await page.request.get(`${process.env.FOUNDRY_INFO_API}/policies/${kind}`)
        ).json();
        await expect(page.locator(".policy-version")).toContainText(
          "Version " + (current.publicVersion || current.version),
        );
      }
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
    const faqItem = page
      .locator(".help-faq-item")
      .filter({ hasText: "How Do I Join?" });
    await expect(faqItem).toContainText(
      "Create a free account with email and password, Google, or GitHub.",
    );
    await page.goto("/");
    await expect(page.getByText("Explore the Demo", { exact: true })).toHaveCount(
      0,
    );
    expect(errors).toEqual([]);
  });
}
