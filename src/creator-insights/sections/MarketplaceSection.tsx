import { AnalyticsChart } from "../InsightsChart";
import { MetricCard as Metric } from "../MetricCard";
import { FunnelSection } from "./ContentAndFunnelSections";
import {
  ChartCard,
  barOption,
  hasRecorded,
  lineOption,
  palette,
  sectionEmpty,
  type Visual
} from "./shared";

export function MarketplaceSection({ visual }: { visual: Visual }) {
  const rows = visual.marketplace.trend;
  const totals = visual.marketplace.current;
  const prior = visual.marketplace.previous;
  const canClassify = totals.freeDownloads !== null && totals.paidDownloads !== null;
  const downloadTotal = (totals.freeDownloads || 0) + (totals.paidDownloads || 0);
  return (
    <>
      <div className="creator-analytics-metrics">
        <Metric
          id="marketplace:paid-orders"
          label="Paid orders"
          current={totals.orders}
          previous={prior.orders}
          trend={rows.map(row => row.orders)}
        />
        <Metric
          id="marketplace:gross-sales"
          label="Gross product sales"
          current={totals.grossCents}
          previous={prior.grossCents}
          trend={rows.map(row => row.grossCents)}
          currency
        />
        <Metric
          id="marketplace:refunds"
          label="Refunds on orders"
          current={totals.refundCents}
          previous={prior.refundCents}
          trend={rows.map(row => row.refundCents)}
          currency
        />
        <Metric
          id="marketplace:platform-fees"
          label="Net platform fees"
          current={totals.platformFeesCents}
          previous={prior.platformFeesCents}
          trend={rows.map(row => row.platformFeesCents)}
          currency
        />
        <Metric
          id="marketplace:creator-proceeds"
          label="Creator proceeds"
          current={totals.proceedsCents}
          previous={prior.proceedsCents}
          trend={rows.map(row => row.proceedsCents)}
          currency
        />
        <Metric
          id="marketplace:free-downloads"
          label="Free downloads"
          current={totals.freeDownloads}
          previous={prior.freeDownloads}
          trend={rows.map(row => row.freeDownloads)}
        />
        <Metric
          id="marketplace:paid-downloads"
          label="Paid downloads"
          current={totals.paidDownloads}
          previous={prior.paidDownloads}
          trend={rows.map(row => row.paidDownloads)}
        />
      </div>
      <ChartCard>
        {rows.length && hasRecorded(rows.map(row => row.grossCents)) ? (
          <AnalyticsChart
            title="Sales and proceeds over time"
            description={`Paid orders in USD, grouped by order date (${visual.interval}). Refunds are tied to the original order date.`}
            option={lineOption(
              rows.map(row => row.bucket),
              [
                {
                  name: "Gross sales",
                  values: rows.map(row => (row.grossCents === null ? null : row.grossCents / 100))
                },
                {
                  name: "Refunds on orders",
                  values: rows.map(row => (row.refundCents === null ? null : row.refundCents / 100))
                },
                {
                  name: "Net platform fees",
                  values: rows.map(row =>
                    row.platformFeesCents === null ? null : row.platformFeesCents / 100
                  )
                },
                {
                  name: "Creator proceeds",
                  values: rows.map(row =>
                    row.proceedsCents === null ? null : row.proceedsCents / 100
                  )
                }
              ],
              true
            )}
          />
        ) : (
          <>
            <h3>Sales and proceeds over time</h3>
            {sectionEmpty("No paid sales in this date range.")}
          </>
        )}
      </ChartCard>
      <ChartCard>
        {rows.length && hasRecorded(rows.map(row => row.orders)) ? (
          <AnalyticsChart
            title="Paid orders"
            description={`Orders grouped by ${visual.interval}.`}
            option={barOption(
              rows.map(row => row.bucket),
              [{ name: "Paid orders", values: rows.map(row => row.orders) }]
            )}
          />
        ) : (
          <>
            <h3>Paid orders</h3>
            {sectionEmpty("No paid orders in this date range.")}
          </>
        )}
      </ChartCard>
      <ChartCard>
        <h3>Free and paid downloads</h3>
        {canClassify && downloadTotal > 0 ? (
          <div className="creator-analytics-split">
            <AnalyticsChart
              title="Download mix"
              description="Full product downloads, split by free and paid orders."
              height={280}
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
                      { name: "Free", value: totals.freeDownloads },
                      { name: "Paid", value: totals.paidDownloads }
                    ]
                  }
                ]
              }}
            />
            <AnalyticsChart
              title="Downloads over time"
              description={`Free and paid downloads by ${visual.interval}.`}
              height={280}
              option={barOption(
                rows.map(row => row.bucket),
                [
                  { name: "Free", values: rows.map(row => row.freeDownloads) },
                  { name: "Paid", values: rows.map(row => row.paidDownloads) }
                ],
                false,
                true
              )}
            />
          </div>
        ) : (
          sectionEmpty(
            canClassify
              ? "No product downloads in this date range."
              : "Free and paid download totals aren't available because order history is incomplete."
          )
        )}
      </ChartCard>
      <FunnelSection visual={visual} />
    </>
  );
}
