import { useState } from "react";
import { Link, useNavigate } from "../../components/ApplicationNavigation";
import { recordPath } from "../../components/ExpansionUI";
import { AnalyticsChart } from "../InsightsChart";
import {
  ChartCard,
  barOption,
  contentKind,
  hasRecorded,
  number,
  palette,
  sectionEmpty,
  type ContentItem,
  type Visual
} from "./shared";

export function contentPath(item: ContentItem) {
  if (item.kind === "project") return `/projects/${item.id}`;
  if (item.kind === "course") return `/learning/courses/${item.id}`;
  if (item.kind === "resource") return recordPath("resources", item.id);
  return `/marketplace/products/${item.id}`;
}

export function ContentSection({ visual }: { visual: Visual }) {
  const navigate = useNavigate();
  const [metric, setMetric] = useState<"views" | "downloads" | "enrollments" | "purchases">(
    "views"
  );
  const items = visual.content.items;
  const ranked = items
    .filter(item => item[metric] !== null)
    .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
    .slice(0, 10);
  return (
    <>
      <h3>Content performance</h3>
      {items.length ? (
        <>
          <ChartCard>
            <div className="creator-analytics-heading">
              <h3>Content ranking</h3>
              <label>
                Rank by{" "}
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
            {ranked.length && hasRecorded(ranked.map(item => item[metric])) ? (
              <AnalyticsChart
                title={`Most ${metric} by content`}
                description="Total counts (views include repeat visits). Click a bar to open the item."
                height={Math.max(280, ranked.length * 42)}
                option={barOption(
                  ranked.map(item => `${item.title} · ${contentKind(item)}`),
                  [{ name: metric, values: ranked.map(item => item[metric]) }],
                  true
                )}
                onSelect={(name, index) => {
                  const item =
                    index !== undefined
                      ? ranked[index]
                      : ranked.find(row => `${row.title} · ${contentKind(row)}` === name);
                  if (item) navigate(contentPath(item));
                }}
              />
            ) : (
              sectionEmpty(`No ${metric} in this date range.`)
            )}
          </ChartCard>
          <ChartCard>
            <h3>Activity by content</h3>
            {items.length ? (
              <div className="creator-analytics-content-list">
                {items.map(item => (
                  <Link key={`${item.kind}:${item.id}`} to={contentPath(item)}>
                    <strong>{item.title?.trim() || `Untitled ${contentKind(item)}`}</strong>
                    <small>
                      {contentKind(item)} · {item.state}
                    </small>
                    {/* A measure that does not apply to this content shows a dash. */}
                    {(
                      [
                        [item.views, "views"],
                        [item.downloads, "downloads"],
                        [item.enrollments, "enrollments"],
                        [item.purchases, "purchases"]
                      ] as const
                    ).map(([value, label]) => (
                      <span key={label}>
                        {value === null || value === undefined ? "-" : `${number(value)} ${label}`}
                      </span>
                    ))}
                  </Link>
                ))}
              </div>
            ) : (
              sectionEmpty("You don't have any content to compare yet.")
            )}
          </ChartCard>
        </>
      ) : (
        sectionEmpty("No content to compare yet.")
      )}
      <FunnelSection visual={visual} />
      {visual.content.truncated && <p className="small muted">Showing the first 100 items.</p>}
    </>
  );
}

export function FunnelSection({ visual }: { visual: Visual }) {
  const [chosen, setChosen] = useState(visual.funnels[0]?.id || "");
  const funnel = visual.funnels.find(row => row.id === chosen) || visual.funnels[0];
  if (!funnel)
    return (
      <ChartCard>
        <h3>Conversion paths</h3>
        {sectionEmpty("No conversion data for this date range.")}
      </ChartCard>
    );
  const steps = funnel.steps.filter(step => step.count !== null);
  return (
    <ChartCard>
      <div className="creator-analytics-heading">
        <h3>Recorded stages</h3>
        <label>
          Path{" "}
          <select value={funnel.id} onChange={event => setChosen(event.target.value)}>
            {visual.funnels.map(row => (
              <option value={row.id} key={row.id}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {steps.length > 1 && hasRecorded(steps.map(step => step.count)) ? (
        <AnalyticsChart
          title={funnel.label}
          description="Total counts per stage. Stages aren't tracked per individual visitor."
          // The legend sits below the funnel in its own space, so it never covers the last stage.
          height={Math.max(270, steps.length * 72) + 36}
          option={{
            color: palette,
            tooltip: { trigger: "item", formatter: "{b}: {c}" },
            legend: { bottom: 0, type: "scroll" },
            series: [
              {
                type: "funnel",
                left: "10%",
                top: 20,
                bottom: 56,
                width: "80%",
                minSize: "15%",
                maxSize: "100%",
                sort: "none",
                gap: 3,
                label: { show: true, position: "inside", formatter: "{b}: {c}" },
                data: steps.map(step => ({ name: step.label, value: step.count }))
              }
            ]
          }}
        />
      ) : (
        sectionEmpty("Not enough data to show this funnel yet.")
      )}
      <ol className="creator-analytics-steps">
        {funnel.steps.map(step => (
          <li key={step.key}>
            <span>{step.label}</span>
            <strong>{number(step.count)}</strong>
          </li>
        ))}
      </ol>
    </ChartCard>
  );
}
