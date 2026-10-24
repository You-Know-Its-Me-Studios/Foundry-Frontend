import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
const ids = [
  "patchwork",
  "fieldnotes",
  "quiet-hours",
  "waypoint",
  "threadline",
  "relay",
  "afterlight",
  "tidemark",
  "orbit-salvage",
  "palinode",
  "mossbound",
  "rust-country",
];
test("every project showcase image resolves consistently on desktop and mobile", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/media/")) errors.push(r.url());
  });
  const sources = new Set<string>();
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const id of ids) {
      await page.goto(`/projects?search=${id.replace("-", " ")}`);
      const card = page
        .locator(".project-card")
        .filter({ has: page.locator(`a[href="/projects/${id}"]`) })
        .first();
      const image = card.locator("img.project-art");
      await expect(image).toBeVisible();
      await expect(image).toHaveAttribute("alt", /.+/);
      const src = await image.getAttribute("src");
      sources.add(src!);
      const response = await page.request.get(src!);
      expect(await response.body()).toEqual(await readFile(`public${src}`));
      const badge = card.locator(".image-label");
      expect(await badge.evaluate((el) => getComputedStyle(el).position)).toBe(
        "absolute",
      );
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          image.evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
          ),
        )
        .toBe(true);
      await card.screenshot({ path: `screenshots/${id}-card-${width}.png` });
      await page.goto(`/projects/${id}`);
      const detail = page.locator(".project-cover img.project-art");
      await expect(detail).toHaveAttribute("src", src!);
      await expect
        .poll(() =>
          detail.evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
          ),
        )
        .toBe(true);
      if (await detail.evaluate((el) => el.classList.contains("product-art")))
        expect(
          await detail.evaluate((el) => getComputedStyle(el).objectFit),
        ).toBe("contain");
      await detail.evaluate(el => el.scrollIntoView({block: "center"}));
      await detail.screenshot({ path: `screenshots/${id}-large-${width}.png` });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `screenshots/${id}-detail-${width}.png`,
        fullPage: true,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
  expect(sources.size).toBe(12);
  expect(errors).toEqual([]);
});
