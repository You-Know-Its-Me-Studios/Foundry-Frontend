// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  basic: undefined as boolean | undefined,
  pro: false,
  error: false,
  calls: [] as { key: string; enabled: boolean }[]
}));
vi.mock("../../src/components/MembershipTools", () => ({
  useMembership: () => ({
    data: {
      features: {
        ...(state.basic !== undefined ? { "basic-analytics": state.basic } : {}),
        "advanced-reporting": state.pro
      }
    }
  }),
  UpgradeLink: () => "Explore Pro",
  tool: vi.fn(async () => ({ styles: {} })),
}));
vi.mock("../../src/app/state", () => ({ usePerson: () => ({ id: "creator" }), useTask: () => ({ pending: false, error: null, run: async (work: () => Promise<unknown>) => work() }) }));
vi.mock("../../src/creator-insights/InsightsChart", () => ({ AnalyticsChart: ({ title }: { title: string }) => createElement("div", { "data-chart-title": title }) }));
vi.mock("../../src/app/expansion", () => ({
  useExpansion: (key: string, _load: unknown, options?: { enabled?: boolean }) => {
    state.calls.push({ key, enabled: options?.enabled !== false });
    if (key === "creator-analytics-free-basic-summary") {
      return {
        data: state.error
          ? null
          : {
              basicOnly: true,
              totals: {
                profileViews: 12,
                projectViews: 34,
                productViews: 56,
                courseViews: 8,
                storefrontViews: 10,
                totalViews: 120,
                downloads: 19,
                enrollments: 4,
                followers: 7,
                publishedProjects: 1,
                publishedProducts: 2,
                publishedCourses: 1
              },
              note: "Aggregate totals across your public Foundry listings."
            },
        loading: false,
        error: state.error ? new Error("Analytics temporarily unavailable") : null,
        refresh: vi.fn()
      };
    }
    return { data: state.error ? null : { visual }, loading: false, error: state.error ? new Error("Analytics temporarily unavailable") : null, refresh: vi.fn() };
  },
}));

import { CreatorAnalytics } from "../../src/creator-insights/CreatorInsights";

const emptyMoney = { orders: 0, grossCents: 0, refundCents: 0, proceedsCents: null };
const visual = {
  period: { from: "2026-11-01T00:00:00.000Z", to: "2026-11-11T00:00:00.000Z", previousFrom: "2026-10-22T00:00:00.000Z", previousTo: "2026-11-01T00:00:00.000Z" },
  interval: "day", coverage: { notes: ["Unavailable history remains unavailable."], measures: {} },
  audience: { trend: [{ bucket: "2026-11-01", profileViews: 1, projectViews: 0, storefrontViews: null, productViews: null, uniqueVisitors: null }], current: { profileViews: 1, projectViews: 0, storefrontViews: null, productViews: null, uniqueVisitors: null }, previous: { profileViews: 0, projectViews: 0, storefrontViews: null, productViews: null, uniqueVisitors: null } },
  content: { items: [] }, funnels: [], trafficSources: [],
  marketplace: { trend: [], current: emptyMoney, previous: emptyMoney },
  advanced: { retention: { cohorts: [], available: false, note: "No recorded cohort." }, learning: { courses: [], note: "No courses." }, recruitment: { projects: [], note: "No projects." }, comparisons: { items: [], note: "No comparison." }, segment: { productViews: [], available: false, note: "No segments." } },
};

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  state.basic = undefined; state.pro = false; state.error = false; state.calls = [];
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(() => root.unmount()); host.remove(); });
const render = async () => act(() => root.render(createElement(MemoryRouter, { initialEntries: ["/workspace/analytics"] }, createElement(CreatorAnalytics))));
const button = (name: string) => [...host.querySelectorAll("button")].find(item => item.textContent?.startsWith(name))!;

describe("creator analytics presentation with controlled API fixtures", () => {
  it("renders Free basic aggregate summary metrics above an upgrade card without hitting paid endpoints", async () => {
    state.basic = false;
    await render();
    expect(host.textContent).toContain("Total Views");
    expect(host.textContent).toContain("120");
    expect(host.textContent).toContain("Downloads");
    expect(host.textContent).toContain("19");
    expect(host.textContent).toContain("Followers");
    expect(host.textContent).toContain("Unlock Daily Trends, Funnels, Attribution & CSV Exports");
    expect(state.calls.some(call => call.key === "creator-analytics-free-basic-summary" && call.enabled)).toBe(true);
    expect(state.calls.some(call => call.key.startsWith("creator-analytics-plus:") && call.enabled)).toBe(false);
    expect(state.calls.some(call => call.key.startsWith("creator-analytics-pro:") && call.enabled)).toBe(false);
  });

  it("keeps Plus data available while Pro tabs stay locked and Pro requests disabled", async () => {
    await render();
    expect(host.textContent).toContain("Profile views");
    // A metric with nothing recorded reads as a quiet note.
    expect(host.textContent).toContain("No data yet");
    await act(async () => button("Advanced Insights").click());
    expect(host.textContent).toContain("included with Creator and Studio");
    expect(state.calls.some(call => call.key.startsWith("creator-analytics-pro:") && call.enabled)).toBe(false);
  });

  it("enables the Pro report only on a Pro section and refreshes the query when interval changes", async () => {
    state.pro = true;
    await render();
    expect(button("Export CSV").disabled).toBe(false);
    expect(state.calls.some(call => call.key.startsWith("creator-analytics-pro:") && call.enabled)).toBe(false);
    await act(async () => button("Advanced Insights").click());
    expect(state.calls.some(call => call.key.startsWith("creator-analytics-pro:") && call.enabled)).toBe(true);
    const interval = host.querySelector("select")!;
    await act(async () => { interval.value = "week"; interval.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(state.calls.some(call => call.key.includes("interval=week"))).toBe(true);
  });

  it("shows a usable failure state without inventing analytics values", async () => {
    state.error = true;
    await render();
    expect(host.textContent).toContain("Analytics temporarily unavailable");
    expect(host.textContent).not.toContain("Gross product sales");
  });

  it("loads the local chart library on demand, retries a failed load, and connects chart clicks", async () => {
    const { AnalyticsChart: RealChart } = await vi.importActual<typeof import("../../src/creator-insights/InsightsChart")>("../../src/creator-insights/InsightsChart");
    const selected = vi.fn(), resize = vi.fn(), dispose = vi.fn(), setOption = vi.fn();
    let onClick: ((event: { name?: string; dataIndex?: number }) => void) | undefined;
    const chart = { setOption, resize, dispose, on: vi.fn((_event: string, handler: typeof onClick) => { onClick = handler; }), off: vi.fn() };
    const browser = window as Window & { echarts?: unknown };
    delete browser.echarts;
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    await act(async () => root.render(createElement("main", null,
      createElement("p", null, "Core page remains usable"),
      createElement(RealChart, { title: "Audience", description: "Recorded views", option: { series: [] }, onSelect: selected }),
    )));
    expect(host.textContent).toContain("Loading chart");
    const firstScript = document.querySelector<HTMLScriptElement>('script[data-creator-charts="true"]');
    expect(firstScript?.src).toContain("/vendor/echarts/echarts.min.js");
    await act(async () => firstScript?.dispatchEvent(new Event("error")));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Couldn't load the chart");
    expect(host.textContent).toContain("Core page remains usable");
    browser.echarts = { init: () => chart, getInstanceByDom: () => chart };
    await act(async () => host.querySelector<HTMLButtonElement>(".creator-analytics-chart-failure button")?.click());
    expect(setOption).toHaveBeenCalledWith(expect.objectContaining({ series: [] }), true);
    await act(async () => onClick?.({ name: "Product A", dataIndex: 2 }));
    expect(selected).toHaveBeenCalledWith("Product A", 2);
    expect(resize).not.toHaveBeenCalled();
    await act(async () => root.unmount());
    expect(dispose).toHaveBeenCalledTimes(1);
    browser.echarts = undefined;
    vi.unstubAllGlobals();
    root = createRoot(host);
  });
});
