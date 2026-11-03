import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const routes = [
  "/",
  "/projects",
  "/people",
  "/people/avery",
  "/projects/afterlight",
  "/projects/afterlight/roles/role-afterlight-1",
  "/how-it-works",
  "/about",
  "/help",
  "/guidelines",
  "/terms",
  "/privacy",
  "/sign-in",
  "/register",
];
const records = [];
async function inspect(route) {
  await page.goto("http://127.0.0.1:4173" + route);
  await page.locator(".site-header").waitFor();
  await page
    .locator(".skeleton")
    .first()
    .waitFor({ state: "hidden" })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  records.push({
    route,
    labels: await page
      .locator("button,nav a,select option,label,legend,summary,.badge,dt")
      .evaluateAll((nodes) => [
        ...new Set(
          nodes
            .map((n) => (n.textContent || "").replace(/\s+/g, " ").trim())
            .filter((t) => t && t.length < 120),
        ),
      ]),
    body: await page.locator("main").innerText(),
  });
}
for (const route of routes) await inspect(route);
await page.goto("http://127.0.0.1:4173/sign-in");
await page.getByRole("button", { name: /Morgan Vale/ }).click();
await page.locator(".account-avatar-button").waitFor();
for (const route of [
  "/workspace",
  "/workspace/projects",
  "/workspace/recruitment",
  "/workspace/applications/application-noor",
  "/workspace/offers/offer-eli",
  "/workspace/invitations/invitation-avery",
  "/workspace/messages/conversation-avery",
  "/workspace/saved",
  "/workspace/updates",
  "/workspace/notifications",
  "/workspace/settings",
  "/workspace/settings?tab=availability",
  "/workspace/settings?tab=experience",
  "/workspace/settings?tab=portfolio",
  "/workspace/settings?tab=preferences",
  "/projects/new",
  "/manage/afterlight/recruitment",
  "/manage/afterlight/team",
  "/manage/afterlight/updates",
  "/manage/afterlight/milestones",
  "/manage/afterlight/terms",
  "/manage/afterlight/settings",
  "/preview",
])
  await inspect(route);
await page.goto("http://127.0.0.1:4173/sign-in?next=/moderation");
await page.getByRole("button", { name: /Jules Reed/ }).click();
await page.locator(".account-avatar-button").waitFor();
await inspect("/moderation");
await mkdir("qa", { recursive: true });
await writeFile("qa/interface-review.json", JSON.stringify(records, null, 2));
const labels = [...new Set(records.flatMap((r) => r.labels))].sort();
console.log(
  JSON.stringify(
    { routes: records.length, uniqueLabels: labels.length, labels },
    null,
    2,
  ),
);
await browser.close();
