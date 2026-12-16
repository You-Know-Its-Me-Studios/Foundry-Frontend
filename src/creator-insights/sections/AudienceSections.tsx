import { useState } from "react";
import { AnalyticsChart } from "../InsightsChart";
import { MetricCard as Metric } from "../MetricCard";
import {
  ChartCard,
  audienceMeasures,
  barOption,
  hasRecorded,
  lineOption,
  number,
  palette,
  sectionEmpty,
  type Visual
} from "./shared";

export function AudienceTrend({ visual }: { visual: Visual }) {
  const rows = visual.audience.trend;
  const series = [
    { name: "Profile views", values: rows.map(row => row.profileViews), area: true },
    { name: "Project views", values: rows.map(row => row.projectViews), area: true },
    { name: "Storefront views", values: rows.map(row => row.storefrontViews), area: true },
    { name: "Product views", values: rows.map(row => row.productViews), area: true },
    { name: "Course views", values: rows.map(row => row.courseViews), area: true }
  ].filter(row => row.values.some(value => value !== null));
  const unavailable =
    !series.length ||
    !rows.length ||
    series.every(row => row.values.every(value => value === null));
  return (
    <ChartCard>
      {rows.length && series.length && hasRecorded(series.flatMap(row => row.values)) ? (
        <AnalyticsChart
          title="Views over time"
          description={`Views by ${visual.interval}.`}
          option={lineOption(
            rows.map(row => row.bucket),
            series
          )}
        />
      ) : (
        <>
          <h3>Views over time</h3>
          {sectionEmpty(
            unavailable
              ? "View history is unavailable for this range."
              : "No views in this date range."
          )}
        </>
      )}
    </ChartCard>
  );
}

export function AudienceSection({ visual }: { visual: Visual }) {
  const sources = visual.trafficSources.filter(source => source.count > 0);
  const visitor =
    visual.audience.current.productUniqueVisitors ?? visual.audience.current.uniqueVisitors;
  return (
    <>
      <div className="creator-analytics-metrics">
        <Metric
          id="audience:profile-views"
          label="Profile views"
          current={visual.audience.current.profileViews}
          previous={visual.audience.previous.profileViews}
          trend={visual.audience.trend.map(row => row.profileViews)}
        />
        <Metric
          id="audience:project-views"
          label="Project views"
          current={visual.audience.current.projectViews}
          previous={visual.audience.previous.projectViews}
          trend={visual.audience.trend.map(row => row.projectViews)}
        />
        <Metric
          id="audience:unique-visitors"
          label="Product unique visitors"
          current={visitor}
          previous={
            visual.audience.previous.productUniqueVisitors ??
            visual.audience.previous.uniqueVisitors
          }
          trend={visual.audience.trend.map(row => row.productUniqueVisitors ?? row.uniqueVisitors)}
        />
        <Metric
          id="audience:storefront-views"
          label="Storefront views"
          current={visual.audience.current.storefrontViews}
          previous={visual.audience.previous.storefrontViews}
          trend={visual.audience.trend.map(row => row.storefrontViews)}
        />
      </div>
      <AudienceTrend visual={visual} />
      <AudienceComparison visual={visual} />
      <ChartCard>
        <h3>How people found your work</h3>
        {sources.length ? (
          <div className="creator-analytics-split">
            <AnalyticsChart
              title="Traffic sources"
              description="Where your visits came from."
              height={275}
              option={{
                color: palette,
                tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
                legend: { orient: "vertical", right: 0, top: "middle" },
                series: [
                  {
                    type: "pie",
                    radius: ["48%", "72%"],
                    center: ["37%", "50%"],
                    data: sources.map(row => ({ name: row.source, value: row.count }))
                  }
                ]
              }}
            />
            <ul className="creator-analytics-list">
              {sources.map(row => (
                <li key={row.source}>
                  <span>{row.source}</span>
                  <strong>{number(row.count)}</strong>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          sectionEmpty(
            visual.coverage.measures.trafficSources?.status === "unavailable"
              ? "Traffic source data isn't available for these views."
              : "No traffic sources found for this date range."
          )
        )}
      </ChartCard>
    </>
  );
}

export function AudienceComparison({ visual }: { visual: Visual }) {
  const [measure, setMeasure] = useState<(typeof audienceMeasures)[number]["key"]>("profileViews");
  const selected = audienceMeasures.find(row => row.key === measure)!;
  const current = visual.audience.trend;
  const previous = visual.audience.previousTrend;
  const dailyPair =
    visual.interval === "day" &&
    previous &&
    previous.length === current.length &&
    current.length > 0;
  const currentTotal = visual.audience.current[measure],
    previousTotal = visual.audience.previous[measure];
  const data = dailyPair
    ? [
        { name: "Current", values: current.map(row => row[measure]) },
        { name: "Previous", values: previous.map(row => row[measure]) }
      ]
    : [];
  const option: Record<string, unknown> = dailyPair
    ? lineOption(
        current.map(row => row.bucket),
        data
      )
    : barOption(
        ["Current period", "Previous period"],
        [{ name: selected.label, values: [currentTotal, previousTotal] }]
      );
  if (dailyPair)
    option.tooltip = {
      trigger: "axis",
      formatter: (points: { dataIndex: number; seriesName: string; value: number | null }[]) => {
        const index = points[0]?.dataIndex ?? 0;
        return `${current[index]?.bucket} vs ${previous[index]?.bucket}<br/>${points.map(point => `${point.seriesName}: ${number(point.value)}`).join("<br/>")}`;
      }
    };
  return (
    <ChartCard>
      <div className="creator-analytics-heading">
        <h3>Period comparison</h3>
        <label>
          Measure{" "}
          <select
            value={measure}
            onChange={event => setMeasure(event.target.value as typeof measure)}
          >
            {audienceMeasures.map(row => (
              <option key={row.key} value={row.key}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {currentTotal !== null &&
      previousTotal !== null &&
      hasRecorded([currentTotal, previousTotal]) ? (
        <AnalyticsChart
          title={`${selected.label}: current vs. previous`}
          description={
            dailyPair
              ? "Daily totals across both periods."
              : "Total counts for each period."
          }
          option={option}
        />
      ) : (
        sectionEmpty(
          "No comparison data for this metric in this range."
        )
      )}
    </ChartCard>
  );
}
