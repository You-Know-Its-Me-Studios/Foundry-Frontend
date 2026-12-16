import { useState } from "react";
import { useNavigate } from "../../components/ApplicationNavigation";
import { AnalyticsChart } from "../InsightsChart";
import { MetricCard as Metric } from "../MetricCard";
import { contentPath } from "./ContentAndFunnelSections";
import {
  ChartCard,
  axis,
  barOption,
  hasRecorded,
  number,
  palette,
  sectionEmpty,
  tooltipText,
  type Visual
} from "./shared";

export function AdvancedSection({ visual }: { visual: Visual }) {
  const navigate = useNavigate();
  const advanced = visual.advanced!;
  const [metric, setMetric] = useState<"views" | "downloads" | "enrollments" | "purchases">(
    "views"
  );
  const items = advanced.comparisons.items.filter(item => item[metric] !== null).slice(0, 12);
  const cohorts = advanced.retention.cohorts;
  const weeks = Math.max(0, ...cohorts.map(row => row.returningByWeek.length));
  const values = cohorts.flatMap((row, y) => row.returningByWeek.map((value, x) => [x, y, value]));
  const max = Math.max(1, ...values.map(row => row[2]));
  const segment = advanced.segment.productViews;
  const segmentItems = visual.content.items.filter(item =>
    segment.some(row => row.productId === item.id)
  );
  const revenuePairs = advanced.comparisons.items.filter(
    item => item.kind === "product" && item.views !== null && item.grossCents !== null
  );
  const paidCustomers = advanced.retention.paidCustomers;
  const repeatCustomers = advanced.retention.repeatCustomers;
  return (
    <>
      <h3>Advanced insights</h3>
      {paidCustomers !== undefined && repeatCustomers !== undefined && (
        <div className="creator-analytics-metrics">
          <Metric id="advanced:paid-customers" label="Paid customers" current={paidCustomers} />
          <Metric
            id="advanced:repeat-customers"
            label="Repeat customers"
            current={repeatCustomers}
            progress={
              paidCustomers !== null && repeatCustomers !== null
                ? {
                    numerator: repeatCustomers,
                    denominator: paidCustomers,
                    label: "Share of paid customers who bought again"
                  }
                : undefined
            }
          />
        </div>
      )}
      <ChartCard>
        <div className="creator-analytics-heading">
          <h3>Compare content</h3>
          <label>
            Outcome{" "}
            <select
              value={metric}
              onChange={event => setMetric(event.target.value as typeof metric)}
            >
              <option value="views">Views</option>
              <option value="downloads">Downloads</option>
              <option value="enrollments">Enrollments</option>
              <option value="purchases">Purchases</option>
            </select>
          </label>
        </div>
        {items.length && hasRecorded(items.map(item => item[metric])) ? (
          <AnalyticsChart
            title={`${metric[0].toUpperCase()}${metric.slice(1)} by item`}
            description="Select a bar to open the item."
            height={Math.max(290, items.length * 40)}
            option={barOption(
              items.map(item => item.title),
              [{ name: metric, values: items.map(item => item[metric]) }],
              true
            )}
            onSelect={(name, index) => {
              const item =
                index !== undefined ? items[index] : items.find(row => row.title === name);
              if (item) navigate(contentPath(item));
            }}
          />
        ) : (
          sectionEmpty("No data for this metric in the selected range.")
        )}
      </ChartCard>
      <ChartCard>
        <h3>Views and product sales</h3>
        {revenuePairs.length > 1 &&
        revenuePairs.some(item => (item.views || 0) > 0 || (item.grossCents || 0) > 0) ? (
          <AnalyticsChart
            title="Product views vs. gross sales"
            description="Each point is one of your products. Click a point to open it."
            option={{
              color: palette,
              tooltip: {
                trigger: "item",
                formatter: (params: { name: string; value: number[] }) =>
                  `${tooltipText(params.name)}<br/>${number(params.value[0])} views · ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(params.value[1])} gross sales`
              },
              grid: { top: 20, right: 25, bottom: 55, left: 75 },
              xAxis: { type: "value", name: "Recorded views", min: 0, ...axis },
              yAxis: { type: "value", name: "Gross sales (USD)", min: 0, ...axis },
              series: [
                {
                  type: "scatter",
                  symbolSize: 14,
                  data: revenuePairs.map(item => ({
                    name: item.title,
                    value: [item.views, (item.grossCents || 0) / 100]
                  }))
                }
              ]
            }}
            onSelect={(name, index) => {
              const item =
                index !== undefined
                  ? revenuePairs[index]
                  : revenuePairs.find(row => row.title === name);
              if (item) navigate(contentPath(item));
            }}
          />
        ) : (
          sectionEmpty(
            "You need at least two products with views and sales to compare them."
          )
        )}
      </ChartCard>
      {paidCustomers !== undefined && repeatCustomers !== undefined && (
        <ChartCard>
          <h3>Customer mix</h3>
          {paidCustomers > 0 ? (
            <AnalyticsChart
              title="One-time and repeat paid buyers"
              description="Unique buyers in this period. Repeat buyers placed two or more paid orders."
              height={275}
              option={{
                color: palette,
                tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
                legend: { bottom: 0 },
                series: [
                  {
                    type: "pie",
                    radius: ["48%", "72%"],
                    center: ["50%", "44%"],
                    data: [
                      { name: "One-time", value: Math.max(0, paidCustomers - repeatCustomers) },
                      { name: "Repeat", value: repeatCustomers }
                    ]
                  }
                ]
              }}
            />
          ) : (
            sectionEmpty("No paid buyers in this period.")
          )}
        </ChartCard>
      )}
      <ChartCard>
        <h3>Weekly returning visitors</h3>
        {advanced.retention.available && cohorts.length && weeks ? (
          <AnalyticsChart
            title="Visitor retention cohorts"
            description="Each row groups visitors by their first week. Later columns show how many returned."
            height={Math.max(290, cohorts.length * 34 + 120)}
            option={{
              tooltip: {
                position: "top",
                formatter: (params: { value: number[] }) =>
                  `${cohorts[params.value[1]]?.week}, week ${params.value[0]}: ${number(params.value[2])} ${params.value[0] === 0 ? "first observed" : "returning"}`
              },
              grid: { top: 20, right: 40, bottom: 70, left: 95 },
              xAxis: {
                type: "category",
                data: Array.from({ length: weeks }, (_, index) => `Week ${index}`),
                ...axis
              },
              yAxis: { type: "category", data: cohorts.map(row => row.week), ...axis },
              visualMap: {
                min: 0,
                max,
                calculable: true,
                orient: "horizontal",
                left: "center",
                bottom: 0,
                inRange: { color: ["#e8f2ef", "#27877b", "#154c49"] }
              },
              series: [
                {
                  type: "heatmap",
                  data: values,
                  label: {
                    show: true,
                    formatter: (params: { value: number[] }) => String(params.value[2])
                  }
                }
              ]
            }}
          />
        ) : (
          sectionEmpty("Not enough repeat-visitor data to show retention cohorts yet.")
        )}
      </ChartCard>
      <ChartCard>
        <h3>Who viewed your products?</h3>
        {advanced.segment.available && segmentItems.length ? (
          <AnalyticsChart
            title="Product views by visitor type"
            description="Signed-in vs. anonymous views. Click a bar to open a product."
            height={Math.max(290, segmentItems.length * 44)}
            option={barOption(
              segmentItems.map(item => item.title),
              [
                {
                  name: "Signed in",
                  values: segmentItems.map(
                    item =>
                      segment.find(row => row.productId === item.id && row.audience === "signed-in")
                        ?.views ?? 0
                  )
                },
                {
                  name: "Anonymous",
                  values: segmentItems.map(
                    item =>
                      segment.find(row => row.productId === item.id && row.audience === "anonymous")
                        ?.views ?? 0
                  )
                }
              ],
              true,
              true
            )}
            onSelect={(name, index) => {
              const item =
                index !== undefined
                  ? segmentItems[index]
                  : segmentItems.find(row => row.title === name);
              if (item) navigate(contentPath(item));
            }}
          />
        ) : (
          sectionEmpty("Signed-in vs. anonymous view data isn't available for this range.")
        )}
      </ChartCard>
    </>
  );
}
