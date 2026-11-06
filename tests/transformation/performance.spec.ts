import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
test.beforeEach(async ({ request }) => {
  const fixture = await (await request.get("http://localhost:3030")).json();
  expect((await request.post("http://localhost:3030/test-boundary", { headers: { "X-Fixture-Key": fixture.fixtureKey } })).status()).toBe(204);
});

test("production workshop lab measurements", async ({ browser }) => {
  test.skip(process.env.FOUNDRY_PRODUCTION_QA !== "true", "Requires the explicitly built local production candidate.");
  const samples: unknown[] = [];
  for (const width of [390, 1440]) for (let run = 1; run <= 3; run++) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: "reduce" });
    const page = await context.newPage(), cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: width === 390 ? 4 : 1 });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: width === 390 ? 80 : 0, downloadThroughput: width === 390 ? 1250000 : -1, uploadThroughput: width === 390 ? 500000 : -1 });
    await page.addInitScript(() => {
      const measurements = { lcp: 0, shifts: [] as { at: number; value: number }[], events: [] as number[] };
      (window as any).workshopLab = measurements;
      new PerformanceObserver(list => { for (const entry of list.getEntries()) measurements.lcp = entry.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver(list => { for (const entry of list.getEntries() as any[]) if (!entry.hadRecentInput) measurements.shifts.push({ at: entry.startTime, value: entry.value }); }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver(list => { for (const entry of list.getEntries() as any[]) if (entry.interactionId) measurements.events.push(entry.duration); }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    });
    await page.goto("http://localhost:5196/");
    await expect(page.getByRole("heading", { name: "Build with AI. Get better together." })).toBeVisible();
    await page.waitForTimeout(2000);
    await page.getByRole("button", { name: "Start 5-minute focus", exact: true }).click();
    await page.getByRole("button", { name: "Pause focus timer", exact: true }).click();
    await page.waitForTimeout(300);
    const metrics = await page.evaluate(() => {
      const data = (window as any).workshopLab;
      let cls = 0, score = 0, start = 0, last = -Infinity;
      for (const shift of data.shifts) {
        if (shift.at - last > 1000 || shift.at - start > 5000) { start = shift.at; score = 0; }
        score += shift.value; cls = Math.max(cls, score); last = shift.at;
      }
      return { lcpMs: data.lcp, cls, largestObservedInteractionMs: data.events.length ? Math.max(...data.events) : null, resources: performance.getEntriesByType("resource").map((entry: any) => ({ path: new URL(entry.name).pathname, transferBytes: entry.transferSize, durationMs: entry.duration })) };
    });
    expect(metrics.resources.some((r: { path: string }) => /\/assets\/AlloyApp-/.test(r.path))).toBe(false);
    samples.push({ width, run, cpuRate: width === 390 ? 4 : 1, latencyMs: width === 390 ? 80 : 0, ...metrics });
    await context.close();
  }
  await writeFile("artifacts/transformation/performance-lab.json", JSON.stringify({ measuredAt: new Date().toISOString(), environment: "Local Vite production preview, isolated real API/MongoDB, installed Chrome; mobile4xCPU/80ms/10Mbps; cold browser cache. Preview compression and hosting differ from production. Two timer interactions are a lab responsiveness sample, not field INP or p75. Null interaction means no event at the16ms observation threshold.", targets: { lcpMs: 2500, inpMs: 200, cls: 0.1 }, samples }, null, 2));
});
