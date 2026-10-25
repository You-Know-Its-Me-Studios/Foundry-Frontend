import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

// Read-only release checks, apart from entering an existing demo persona.
// Never reset the hosted demo or create test members in the live database.
const api = "https://api.joinfoundry.xyz/api";
const output = "artifacts/release";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
const errors = [],
  failedAssets = [],
  failures = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (response) => {
  if (
    response.status() >= 400 &&
    ["image", "font", "script", "stylesheet"].includes(
      response.request().resourceType(),
    )
  )
    failedAssets.push({ url: response.url(), status: response.status() });
});
async function snapshot(prefix) {
  return page.evaluate(
    async ({ api, prefix }) => {
      const base = api + prefix;
      const get = async (path) => {
        const response = await fetch(base + path, { credentials: "include" });
        if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
        return response.json();
      };
      const session = await get("/auth/session");
      const post = async (path) => {
        const response = await fetch(base + path, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": session.csrfToken,
          },
          body: JSON.stringify({ page: 1, pageSize: 50 }),
        });
        if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
        return response.json();
      };
      const [pricing, projects, people, resources] = await Promise.all([
        get("/commerce/pricing"),
        post("/catalog/projects"),
        post("/catalog/people"),
        post("/community/resources/search"),
      ]);
      return {
        profileId: session.profileId,
        mode: pricing.mode,
        pricingApproved: pricing.pricing.approved,
        projects: projects.total,
        demoProjects: projects.items.filter((p) => p.demo).length,
        people: people.total,
        demoPeople: people.items.filter((p) => p.demo).length,
        resources: resources.total,
      };
    },
    { api, prefix },
  );
}
async function capture(name, width) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: `${output}/${name}-${width}.png`,
    fullPage: true,
  });
}
async function navigate(url) {
  const response = await page.goto(url, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  if (!response?.ok()) throw new Error(`${url}: HTTP ${response?.status()}`);
  await page.locator("h1").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
const result = { checkedAt: new Date().toISOString(), pages: [], checks: {} };
try {
  for (const [name, host, prefix] of [
    ["live", "https://joinfoundry.xyz", ""],
    ["demo", "https://demo.joinfoundry.xyz", "/showcase/domain"],
  ]) {
    await navigate(host);
    await expect(
      page.getByRole("heading", {
        name: "Find the right people for your project.",
        exact: true,
      }),
    ).toBeVisible();
    const state = await snapshot(prefix);
    result.checks[name] = state;
    if (name === "live") {
      expect(state.mode).toBe("disabled");
      expect(state.demoProjects).toBe(0);
      expect(state.demoPeople).toBe(0);
    } else {
      expect(state.mode).toBe("demo");
      expect(state.demoProjects).toBeGreaterThanOrEqual(12);
      // Sixteen stored profiles; the moderator is intentionally not discoverable.
      expect(state.demoPeople).toBeGreaterThanOrEqual(15);
      await expect(
        page.getByRole("heading", { name: "Afterlight", exact: true }),
      ).toBeVisible();
    }
    for (const width of [1440, 1280, 768, 375]) {
      await capture(`${name}-home`, width);
      if (width === 768) {
        const toggle = page.getByRole("button", { name: "Open Navigation" });
        await expect(toggle).toBeVisible();
        await toggle.focus();
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("navigation", { name: "Mobile Navigation" }),
        ).toBeVisible();
        await capture(`${name}-navigation`, width);
        await page.keyboard.press("Escape");
        await expect(toggle).toBeFocused();
      }
    }
    for (const [path, heading, widths] of [
      ["/learning", "Learning", [1440, 375]],
      ["/pricing", "Plans & Pricing", [1440, 375]],
      ["/projects", "Projects", [375]],
      ["/people", "People", [375]],
      ["/help", null, []],
    ]) {
      await navigate(host + path);
      if (heading)
        await expect(
          page.getByRole("heading", { name: heading, exact: true }).first(),
        ).toBeVisible();
      for (const width of widths)
        await capture(`${name}-${path.slice(1)}`, width);
      result.pages.push(host + path);
    }
  }
  for (const path of [
    "/projects/threadline",
    "/products/demo-component-kit",
    "/learning/screening-software",
    "/portfolio/avery",
  ]) {
    await navigate("https://demo.joinfoundry.xyz" + path);
    for (const width of [1440, 375])
      await capture("demo-" + path.slice(1).replaceAll("/", "-"), width);
    result.pages.push("https://demo.joinfoundry.xyz" + path);
  }
  await navigate(
    "https://demo.joinfoundry.xyz/sign-in?next=%2Fworkspace%2Fbilling",
  );
  await page
    .locator(".persona-card")
    .filter({ hasText: /Contributor/i })
    .click();
  await expect(page).toHaveURL(
    "https://demo.joinfoundry.xyz/workspace/billing",
  );
  await expect(
    page.getByRole("heading", { name: /Introductions Available/ }),
  ).toBeVisible();
  await capture("demo-billing", 375);
  result.checks.demoSession = (await snapshot("/showcase/domain")).profileId;
  await navigate("https://joinfoundry.xyz/sign-in");
  result.checks.liveSessionAfterDemo = (await snapshot("")).profileId;
  expect(result.checks.liveSessionAfterDemo).toBeNull();
  const cookies = await context.cookies("https://api.joinfoundry.xyz");
  result.checks.cookies = cookies.map(
    ({ name, path, domain, httpOnly, secure, sameSite }) => ({
      name,
      path,
      domain,
      httpOnly,
      secure,
      sameSite,
    }),
  );
  expect(
    cookies
      .filter((cookie) => cookie.name.includes("foundry"))
      .every(
        (cookie) =>
          cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax",
      ),
  ).toBe(true);
  const metadata = await context.request.get(
    "https://demo.joinfoundry.xyz/portfolio/avery",
  );
  const html = await metadata.text();
  expect(html).toContain('property="og:title"');
  expect(html).toContain("Avery Chen");
  result.checks.socialMetadata = true;
  const blocked = await context.request.get(api + "/auth/session", {
    headers: { Origin: "https://unrelated.example" },
  });
  expect(blocked.status()).toBe(403);
  result.checks.unrelatedOriginBlocked = true;
  const canonical = await context.request.get("https://www.joinfoundry.xyz", {
    maxRedirects: 0,
  });
  expect([301, 302]).toContain(canonical.status());
  expect(canonical.headers().location).toBe("https://joinfoundry.xyz/");
  result.checks.canonicalRedirect = true;
  expect(errors).toEqual([]);
  expect(failedAssets).toEqual([]);
} catch (error) {
  failures.push(error.message);
  await page
    .screenshot({ path: `${output}/failure.png`, fullPage: true })
    .catch(() => {});
} finally {
  Object.assign(result, { errors, failedAssets, failures });
  await writeFile(`${output}/checks.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  await browser.close();
  if (failures.length) process.exitCode = 1;
}
