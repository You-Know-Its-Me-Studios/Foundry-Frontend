// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";
import { ServiceError } from "../domain/models";
import type { DashboardLayout, PreviewResult, SavedReport } from "./custom-report-types";

const api = vi.hoisted(() => ({ tool: vi.fn() }));
let resources: PageResourceCache;
vi.mock("../app/state", () => ({
  useApp: () => ({
    resources,
    application: "foundry",
    appLoading: false,
    data: { session: { profileId: "creator" } }
  }),
  usePerson: () => ({ id: "creator" })
}));
vi.mock("../components/MembershipTools", async original => ({
  ...(await original<typeof import("../components/MembershipTools")>()),
  tool: api.tool,
  useMembership: () => ({ data: { features: { "advanced-reporting": true } } })
}));
vi.mock("./custom-report-chart", () => ({
  ReportChart: ({
    title,
    preview,
    height
  }: {
    title: string;
    preview: PreviewResult;
    height: number;
  }) => (
    <div role="img" aria-label={title} style={{ height }}>
      {preview.series[0]?.values.join(",")}
    </div>
  )
}));
import { ChartsGraphsTab } from "./ChartsGraphsTab";
import { CustomReportBuilder } from "./CustomReportBuilder";

const range = { from: "2026-10-01", to: "2026-10-31", interval: "day" as const };
const report: SavedReport = {
  id: "audience",
  name: "My audience",
  description: "",
  revision: 1,
  createdAt: "2026-10-01",
  updatedAt: "2026-10-01",
  config: {
    ...range,
    dataset: "audience",
    dimension: "date",
    metrics: [{ id: "views", aggregation: "count" }],
    breakdown: null,
    visualization: "line",
    filters: { logic: "and", rules: [] },
    sort: { by: "dimension", direction: "asc" },
    limit: 100,
    comparison: "none",
    display: { legend: true, labels: false, percent: false, visibleSeries: [] }
  }
};
const dashboard: DashboardLayout = {
  revision: 1,
  layout: [{ reportId: report.id, width: "full", height: "standard", order: 0 }]
};
const preview: PreviewResult = {
  categories: ["2026-10-01"],
  series: [{ id: "views", label: "Views", unit: "count", values: [7] }],
  coverage: { status: "recorded", note: "" }
};
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
let root: Root, container: HTMLDivElement;
const button = (text: string) =>
  [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    node => node.textContent?.trim() === text
  )!;
const mount = () => act(async () => root.render(<ChartsGraphsTab inheritedRange={range} />));
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  resources = new PageResourceCache();
  api.tool.mockReset().mockImplementation(async (path: string) => {
    if (path === "/custom-reports") return { items: [report] };
    if (path === "/custom-dashboard") return dashboard;
    if (path === "/custom-reports/preview") return preview;
    throw new Error(`Unexpected fixture endpoint ${path}`);
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  resources.clear();
  container.remove();
});

it("retains chart nodes and results while the library refreshes, including a failed refresh", async () => {
  await mount();
  const chart = container.querySelector('[role="img"]');
  const pending = deferred<{ items: SavedReport[] }>();
  api.tool.mockImplementation((path: string) =>
    path === "/custom-reports" ? pending.promise : Promise.resolve(dashboard)
  );
  await act(async () => button("Refresh library").click());
  expect(container.querySelector('[role="img"]')).toBe(chart);
  expect(container.textContent).toContain("7");
  await act(async () => pending.reject(new Error("Connection unavailable")));
  expect(container.querySelector('[role="img"]')).toBe(chart);
  expect(container.textContent).toContain("Connection unavailable");
});

it("restores fresh charts and range preference after leaving the tab without refetching", async () => {
  await mount();
  const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  await act(async () => checkbox.click());
  const calls = api.tool.mock.calls.length;
  await act(async () => root.render(<p>Another tab</p>));
  await mount();
  expect(api.tool).toHaveBeenCalledTimes(calls);
  expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(false);
  expect(container.querySelector('[role="img"]')?.textContent).toBe("7");
});

it("reserves the same chart body space while data loads, arrives or is empty", async () => {
  const pending = deferred<PreviewResult>();
  api.tool.mockImplementation(async (path: string) =>
    path === "/custom-reports/preview"
      ? pending.promise
      : path === "/custom-reports"
        ? { items: [report] }
        : dashboard
  );
  await mount();
  const body = container.querySelector<HTMLElement>(".charts-dashboard-chart-body")!;
  const reserved = body.style.minHeight;
  expect(reserved).toBe("489px");
  expect(body.querySelector('[role="status"]')).not.toBeNull();
  await act(async () => pending.resolve(preview));
  expect(container.querySelector(".charts-dashboard-chart-body")).toBe(body);
  expect(body.style.minHeight).toBe(reserved);
  api.tool.mockResolvedValue({ ...preview, series: [] });
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Refresh My audience"]')!.click()
  );
  expect(body.style.minHeight).toBe(reserved);
  expect(body.textContent).toContain("No data for this report");
});

it("removes retained private reports when the server denies access", async () => {
  await mount();
  api.tool.mockRejectedValue(new ServiceError("PERMISSION", "Analytics access removed"));
  await act(async () => button("Refresh library").click());
  expect(container.querySelector('[role="img"]')).toBeNull();
  expect(container.textContent).not.toContain("My audience");
  expect(container.textContent).toContain("Analytics access removed");
});

it("keeps the builder frame and cancel action usable while the field catalog loads", async () => {
  const pending = deferred<unknown>(),
    cancel = vi.fn();
  api.tool.mockReturnValue(pending.promise);
  await act(async () =>
    root.render(<CustomReportBuilder inheritedRange={range} onSaved={vi.fn()} onCancel={cancel} />)
  );
  expect(container.querySelector(".custom-report-builder-grid")).not.toBeNull();
  expect(container.querySelector("h2")?.textContent).toBe("Create chart");
  await act(async () => button("Cancel").click());
  expect(cancel).toHaveBeenCalledOnce();
});
