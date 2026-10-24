import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
await mkdir("screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const width = Number(process.argv[2]) || 1484;
const page = await browser.newPage({
  viewport: { width, height: 1060 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await page.goto("http://127.0.0.1:4173/");
await page.locator(".hero-copy h1").waitFor();
await page.evaluate(() => document.fonts.ready);
await page.screenshot({
  path: `screenshots/home-${width}-after.png`,
  fullPage: true,
});
console.log(
  JSON.stringify(
    {
      title: await page.title(),
      errors,
      overflow: await page.evaluate(() => ({
        width: innerWidth,
        scroll: document.documentElement.scrollWidth,
      })),
      heading: await page.locator(".hero-copy h1").boundingBox(),
      metrics: await page
        .locator(".hero-copy h1")
        .evaluate((el) => ({
          font: getComputedStyle(el).fontSize,
          line: getComputedStyle(el).lineHeight,
          spans: [...el.children].map((x) => ({
            text: x.textContent,
            height: x.getBoundingClientRect().height,
            width: x.getBoundingClientRect().width,
          })),
        })),
    },
    null,
    2,
  ),
);
const widths = await page.locator(".hero-copy h1").evaluate((el) => {
  const span = el.firstElementChild.cloneNode(true);
  span.style.cssText =
    "width:max-content;white-space:nowrap;position:absolute;visibility:hidden";
  el.appendChild(span);
  const measured = span.getBoundingClientRect().width;
  span.remove();
  return { textWidth: measured, available: el.getBoundingClientRect().width };
});
console.log(JSON.stringify(widths));
await browser.close();
