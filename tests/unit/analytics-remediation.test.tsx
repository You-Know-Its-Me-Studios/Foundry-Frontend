// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chartOption } from "../../src/creator-insights/custom-report-chart";
import type { ChartConfig, PreviewResult } from "../../src/creator-insights/custom-report-types";

const state = vi.hoisted(() => ({ style: "line", chart: {} as Record<string, unknown> }));
vi.mock("../../src/creator-insights/MetricPreferences", () => ({
  useMetricCardPreferences: () => ({
    styles: { "overview:gross-sales": state.style },
    setStyle: vi.fn()
  })
}));
vi.mock("../../src/creator-insights/InsightsChart", () => ({
  AnalyticsChart: ({ option }: { option: Record<string, unknown> }) => {
    state.chart = option;
    return <div data-rendered-chart />;
  }
}));
import { MetricCard, MetricChartDataProvider } from "../../src/creator-insights/MetricCard";

const config: ChartConfig = {
  dataset: "sales",
  dimension: "date",
  metrics: [{ id: "revenue", aggregation: "sum" }],
  breakdown: null,
  visualization: "line",
  from: "2026-11-01",
  to: "2026-11-07",
  interval: "day",
  filters: { logic: "and", rules: [] },
  sort: { by: "dimension", direction: "asc" },
  limit: 100,
  comparison: "none",
  display: { legend: true, labels: true, percent: false, visibleSeries: [] }
};
const preview: PreviewResult = {
  categories: ["Product"],
  series: [{ id: "revenue", label: "Gross product sales", unit: "usd_cents", values: [125000] }],
  coverage: { status: "recorded", note: "" }
};
type Series = {
  data: unknown[];
  label: { formatter: (item: unknown) => string };
  showSymbol?: boolean;
};

describe("analytics chart units", () => {
  it.each(["line", "bar", "donut", "pie", "funnel", "heatmap"] as const)(
    "uses currency units in %s labels without changing the values",
    visualization => {
      const result = chartOption({ ...config, visualization }, preview);
      const series = (result.series as Series[])[0];
      const item =
        visualization === "heatmap"
          ? { value: [0, 0, 125000] }
          : { name: "Product", value: 125000, percent: 100 };
      expect(series.label.formatter(item)).toContain("$1,250.00");
      expect(JSON.stringify(series.data)).toContain("125000");
    }
  );
});

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  state.chart = {};
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});
async function render(style: string, trend: (number | null)[]) {
  state.style = style;
  await act(() =>
    root.render(
      <MetricChartDataProvider
        categories={{}}
        audienceBuckets={[]}
        marketBuckets={trend.map((_, index) => `2026-11-0${index + 1}`)}
        since={{}}
        interval="day"
      >
        <MetricCard
          id="overview:gross-sales"
          label="Gross product sales"
          current={0}
          currency
          trend={trend}
        />
      </MetricChartDataProvider>
    )
  );
}
it.each(["line", "bar"])("retains recorded zero history in a %s chart", async style => {
  await render(style, [0, null, 0]);
  expect((state.chart.series as Series[])[0].data).toEqual([0, null, 0]);
  expect(host.textContent).not.toContain("No data recorded yet");
});
it("shows a visible point for one recorded time bucket", async () => {
  await render("line", [0]);
  expect((state.chart.series as Series[])[0]).toMatchObject({ data: [0], showSymbol: true });
});
