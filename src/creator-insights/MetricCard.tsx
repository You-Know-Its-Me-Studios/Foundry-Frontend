import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChartBar, ChartLine, ChartPie, Hash, type Icon } from "@/components/icons";
import { dollars } from "../components/ExpansionUI";
import { AnalyticsChart } from "./InsightsChart";
import { useMetricCardPreferences, type MetricCardStyle } from "./MetricPreferences";

type Category = { label: string; value: number };
type ChartContext = {
  categories: Record<string, { categories: Category[] }>;
  audienceBuckets: string[];
  marketBuckets: string[];
  since: Record<string, string | null>;
  interval: "day" | "week" | "month";
};
const ChartData = createContext<ChartContext>({
  categories: {},
  audienceBuckets: [],
  marketBuckets: [],
  since: {},
  interval: "day"
});

export function MetricChartDataProvider({
  children,
  categories,
  audienceBuckets,
  marketBuckets,
  since,
  interval
}: ChartContext & { children: ReactNode }) {
  return (
    <ChartData.Provider value={{ categories, audienceBuckets, marketBuckets, since, interval }}>
      {children}
    </ChartData.Provider>
  );
}

const styles: { id: MetricCardStyle; label: string; Icon: Icon }[] = [
  { id: "number", label: "Plain Number", Icon: Hash },
  { id: "donut", label: "Donut Chart", Icon: ChartPie },
  { id: "line", label: "Line Chart", Icon: ChartLine },
  { id: "bar", label: "Bar Chart", Icon: ChartBar }
];
/** The donut is 75px with its legend in a row this tall under it (creator-insights.css matches). */
const DONUT = 75, DONUT_LEGEND = 22;
const colors = ["#b5472e", "#2b746a", "#ad812e", "#4779aa", "#7462a1", "#6b8a55"];
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!
  );

export function MetricCard({
  id,
  label,
  current,
  previous,
  currency = false,
  trend,
  progress
}: {
  id: string;
  label: string;
  current: number | null | undefined;
  previous?: number | null;
  currency?: boolean;
  trend?: (number | null)[];
  progress?: { numerator: number; denominator: number; label: string };
}) {
  const { styles: preferences, setStyle } = useMetricCardPreferences();
  const chartData = useContext(ChartData);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const show = (value: number | null | undefined) =>
    value === null || value === undefined
      ? "Unavailable"
      : currency
        ? dollars(value)
        : value.toLocaleString();
  const amount = typeof current === "number" && Number.isFinite(current) ? current : null;
  const rawCategories = chartData.categories[id]?.categories || [];
  const candidates = rawCategories.filter(
    row => Number.isFinite(row.value) && row.value >= 0 && !!row.label
  );
  const categoryTotal = candidates.reduce((sum, row) => sum + row.value, 0);
  const completeCategories =
    amount !== null &&
    candidates.length === rawCategories.length &&
    candidates.length > 0 &&
    Math.abs(categoryTotal - amount) < 0.000001;
  const repeatDistribution =
    id === "advanced:repeat-customers" &&
    amount !== null &&
    !!progress &&
    progress.denominator > 0 &&
    progress.numerator === amount &&
    amount >= 0 &&
    amount <= progress.denominator;
  const categories = completeCategories
    ? candidates
    : repeatDistribution && amount !== null && progress
      ? [
          { label: "Repeat customers", value: amount },
          { label: "Other paid customers", value: progress.denominator - amount }
        ]
      : [];
  const canDonut = categories.some(row => row.value > 0);
  const bucketLabels =
    id.startsWith("marketplace:") || id === "overview:paid-orders" || id === "overview:gross-sales"
      ? chartData.marketBuckets
      : chartData.audienceBuckets;
  const observedSince = chartData.since[id];
  const firstObserved = observedSince ? Date.parse(observedSince) : null;
  const timeSeries =
    trend && trend.length === bucketLabels.length
      ? trend.map((value, index) => {
          const label = bucketLabels[index];
          const bucketEnd = new Date(`${label}T00:00:00.000Z`);
          if (chartData.interval === "month") bucketEnd.setUTCMonth(bucketEnd.getUTCMonth() + 1);
          else
            bucketEnd.setUTCDate(bucketEnd.getUTCDate() + (chartData.interval === "week" ? 7 : 1));
          return {
            label,
            value: firstObserved && bucketEnd.getTime() <= firstObserved ? null : value
          };
        })
      : [];
  const finitePoints = timeSeries.filter(
    row => typeof row.value === "number" && Number.isFinite(row.value)
  );
  const hasRecordedHistory = finitePoints.length > 0;
  const canLine = hasRecordedHistory;
  const canBar = completeCategories || hasRecordedHistory;
  const style: MetricCardStyle = preferences[id] || "number";
  const delta =
    amount !== null && typeof previous === "number" && Number.isFinite(previous)
      ? amount - previous
      : null;
  const chartCategories =
    style === "bar" && completeCategories
      ? categories
      : (style === "line" && canLine) || (style === "bar" && canBar)
        ? timeSeries
        : [];
  const emptyChart =
    style === "donut" ? !canDonut : style === "line" ? !canLine : style === "bar" && !canBar;
  const chartOption =
    style === "donut"
      ? {
          color: colors,
          tooltip: {
            trigger: "item",
            formatter: (item: { name: string; value: number }) =>
              `${escapeHtml(item.name)}: ${escapeHtml(show(item.value))}`
          },
          graphic: !canDonut
            ? [
                {
                  type: "circle",
                  left: "center",
                  top: "middle",
                  shape: { cx: 0, cy: 0, r: 27 },
                  style: { fill: "transparent", stroke: "#7a8379", lineWidth: 8, opacity: 0.38 },
                  silent: true
                }
              ]
            : undefined,
          // The legend has its own row under the donut, so it never covers it.
          legend: { bottom: 0, type: "scroll", itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 10 } },
          series: [
            {
              type: "pie",
              bottom: DONUT_LEGEND,
              radius: ["62%", "88%"],
              center: ["50%", "50%"],
              label: { show: false },
              emphasis: { scaleSize: 2 },
              data: canDonut ? categories.map(row => ({ name: row.label, value: row.value })) : []
            }
          ]
        }
      : {
          color: colors,
          grid: { left: 29, right: 5, top: 7, bottom: 16, containLabel: false },
          tooltip: {
            trigger: "axis",
            formatter: (points: { axisValueLabel?: string; value?: number | null }[]) => {
              const point = points[0];
              return `${escapeHtml(point?.axisValueLabel || "")}: ${escapeHtml(show(point?.value))}`;
            }
          },
          xAxis: {
            type: "category",
            data: chartCategories.map(row => row.label),
            axisLabel: { color: "#8d9790", fontSize: 8, hideOverlap: true, interval: "auto" },
            axisTick: { show: false },
            axisLine: { lineStyle: { color: "#58635b" } }
          },
          yAxis: {
            type: "value",
            axisLabel: {
              color: "#8d9790",
              fontSize: 8,
              formatter: (value: number) => (currency ? dollars(value) : value.toLocaleString())
            },
            axisTick: { show: false },
            axisLine: { show: false },
            splitLine: { lineStyle: { color: "#52605b", opacity: 0.2 } }
          },
          series: [
            {
              name: label,
              type: style === "line" ? "line" : "bar",
              data: chartCategories.map(row => row.value),
              showSymbol: style === "line" && finitePoints.length === 1,
              connectNulls: false,
              barMaxWidth: 14,
              lineStyle: { width: 2 }
            }
          ]
        };

  return (
    <div
      className={`creator-metric creator-metric--${style}${show(current).length > 11 ? " creator-metric--long" : ""}`}
      data-metric={id}
    >
      <div className="creator-metric-head">
        <span title={label}>{label}</span>
        <div className="creator-metric-menu" ref={menu}>
          <button
            type="button"
            className="creator-metric-more"
            aria-label={`Change visualization for ${label}`}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen(value => !value)}
            onKeyDown={event => {
              if (event.key === "Escape") setOpen(false);
            }}
          >
            ⋮
          </button>
          {open && (
            <div
              className="creator-metric-options"
              role="menu"
              aria-label={`${label} visualization`}
              onKeyDown={event => {
                if (event.key === "Escape") {
                  setOpen(false);
                  menu.current?.querySelector<HTMLButtonElement>(".creator-metric-more")?.focus();
                  return;
                }
                if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                event.preventDefault();
                const choices = [
                  ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")
                ];
                if (!choices.length) return;
                const index = choices.indexOf(document.activeElement as HTMLButtonElement);
                const next =
                  event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? choices.length - 1
                      : event.key === "ArrowDown"
                        ? (index + 1) % choices.length
                        : (index - 1 + choices.length) % choices.length;
                choices[next]?.focus();
              }}
            >
              {styles.map(({ id: option, label: optionLabel, Icon }) => (
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={style === option}
                  key={option}
                  onClick={() => {
                    setOpen(false);
                    setStyle(id, option);
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                  {optionLabel}
                </button>
              ))}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setStyle(id, "default");
                }}
              >
                <span className="creator-metric-reset-icon" aria-hidden="true">
                  ↺
                </span>
                Reset to Default
              </button>
            </div>
          )}
        </div>
      </div>
      {style === "number" ? (
        <>
          {/* A metric with nothing recorded reads as a quiet note, not a bold "Unavailable". */}
          <strong
            className={`creator-metric-value${current === null || current === undefined ? " is-empty" : ""}`}
            title={current === null || current === undefined ? "No data yet" : show(current)}
          >
            {current === null || current === undefined ? "No data yet" : show(current)}
          </strong>
          {previous !== undefined && (
            <small>
              {delta === null
                ? "Comparison unavailable"
                : `${delta > 0 ? "+" : ""}${show(delta)} vs previous period`}
            </small>
          )}
        </>
      ) : (
        <div className={`creator-metric-visual creator-metric-visual--${style}`}>
          {style === "donut" ? (
            <>
              <AnalyticsChart
                title={`${label} distribution`}
                description={
                  canDonut
                    ? `${show(current)} total. ${categories.map(row => `${row.label}: ${show(row.value)}`).join("; ")}`
                    : `${show(current)} total; no complete category breakdown recorded.`
                }
                option={chartOption}
                height={DONUT + DONUT_LEGEND}
              />
              <strong title={amount === null ? "No recorded total" : show(current)}>
                {amount === null ? "No Data" : show(current)}
              </strong>
            </>
          ) : (
            <>
              <strong title={show(current)}>{show(current)}</strong>
              <AnalyticsChart
                title={`${label} ${style === "line" ? "trend" : "breakdown"}`}
                description={
                  emptyChart
                    ? "No time-series or category values recorded for this view."
                    : `${show(current)} total. Values by ${style === "bar" && completeCategories ? "category" : "time"}.`
                }
                option={chartOption}
                height={54}
              />
              {emptyChart && (
                <span className="creator-metric-empty" role="status">
                  {finitePoints.length
                    ? "Not enough history yet"
                    : amount
                      ? "No chart history yet"
                      : "No data recorded yet"}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
