import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../app/theme";
import type { ChartConfig, PreviewResult, PreviewSeries } from "./custom-report-types";
import { SectionLoader } from "../components/loading/Loaders";

type ChartInstance = {
  setOption(option: Record<string, unknown>, notMerge?: boolean): void;
  resize(): void;
  dispose(): void;
  getDataURL(options: { type: "png"; pixelRatio: number; backgroundColor: string }): string;
};
type ChartLibrary = {
  init(element: HTMLElement, theme?: string, options?: { renderer: "canvas" }): ChartInstance;
};
const library = () => (window as unknown as { echarts?: ChartLibrary }).echarts;
let loading: Promise<ChartLibrary> | undefined;
function loadLibrary(): Promise<ChartLibrary> {
  const ready = library();
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  const pending = new Promise<ChartLibrary>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${import.meta.env.BASE_URL}vendor/echarts/echarts.min.js`;
    script.async = true;
    script.dataset.reportCharts = "true";
    script.onload = () => {
      const loaded = library();
      if (loaded) resolve(loaded);
      else reject(new Error("Charts could not load."));
    };
    script.onerror = () => reject(new Error("Charts could not load."));
    document.head.appendChild(script);
  }).catch(error => {
    loading = undefined;
    document.querySelector('script[data-report-charts="true"]')?.remove();
    throw error;
  });
  loading = pending;
  return pending;
}

const chartColor = (key: string, fallback: string) => {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.body).getPropertyValue(key).trim() || fallback;
};
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!
  );
const format = (value: unknown, unit: string) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value)))
    return "Unavailable";
  const amount = Number(value);
  if (unit === "usd_cents" || unit === "usd-cents")
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
      amount / 100
    );
  if (unit === "usd")
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
  if (unit === "percent" || unit === "%")
    return `${amount.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
  return amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
};
const unitLabel = (unit: string) =>
  unit === "usd_cents" || unit === "usd" ? "USD" : unit === "percent" ? "%" : "Count";

function visibleSeries(config: ChartConfig, preview: PreviewResult): PreviewSeries[] {
  const selected = config.display.visibleSeries;
  if (!selected.length) return preview.series;
  const matches = preview.series.filter(series => selected.includes(series.id));
  return matches.length ? matches : preview.series;
}
function displaySeries(config: ChartConfig, preview: PreviewResult) {
  const rows = visibleSeries(config, preview);
  const percent =
    config.display.percent && rows.length > 1 && rows.every(row => row.unit === rows[0].unit);
  if (!percent) return rows;
  return rows.map(row => ({
    ...row,
    unit: "percent",
    values: row.values.map((value, index) => {
      const parts = rows.map(item => item.values[index]);
      if (parts.some(part => part === null || part === undefined || part < 0)) return null;
      const total = parts.reduce<number>((sum, part) => sum + (part || 0), 0);
      return value === null || total <= 0 ? null : Math.round((value / total) * 1000) / 10;
    })
  }));
}
const DAY = 86400000;
function bucketStart(value: string, interval: ChartConfig["interval"]): Date {
  const at = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (interval === "week") at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7));
  if (interval === "month") at.setUTCDate(1);
  return at;
}
function shiftedPreviousKey(config: ChartConfig, key: string): string {
  if (config.dimension !== "date") return key;
  const current = bucketStart(config.from, config.interval);
  const duration =
    Date.parse(`${config.to}T00:00:00.000Z`) - Date.parse(`${config.from}T00:00:00.000Z`) + DAY;
  const previous = bucketStart(
    new Date(Date.parse(`${config.from}T00:00:00.000Z`) - duration).toISOString(),
    config.interval
  );
  const source = bucketStart(key, config.interval);
  if (config.interval === "month") {
    const offset =
      (source.getUTCFullYear() - previous.getUTCFullYear()) * 12 +
      source.getUTCMonth() -
      previous.getUTCMonth();
    current.setUTCMonth(current.getUTCMonth() + offset);
  } else
    current.setUTCDate(
      current.getUTCDate() +
        Math.round(
          (source.getTime() - previous.getTime()) / (config.interval === "week" ? 7 * DAY : DAY)
        ) *
          (config.interval === "week" ? 7 : 1)
    );
  return current.toISOString().slice(0, 10);
}

export function chartOption(
  config: ChartConfig,
  preview: PreviewResult,
  theme?: { text: string; line: string }
): Record<string, unknown> {
  const axisColor = theme?.text || chartColor("--text", "#1f2623");
  const gridColor = theme?.line || chartColor("--line", "#d9dcd2");
  const axis = {
    axisLine: { lineStyle: { color: gridColor } },
    axisLabel: { color: axisColor },
    splitLine: { lineStyle: { color: gridColor } }
  };
  const colors = [
    chartColor("--accent", "#b5472e"),
    "#2b746a",
    "#ad812e",
    "#4779aa",
    "#7462a1",
    "#6b8a55",
    "#c1676c",
    "#5b8f9f"
  ];
  const categories = preview.categories;
  const rows = displaySeries(config, preview);
  const unit = rows[0]?.unit || "count";
  const common = {
    color: colors,
    textStyle: { color: axisColor },
    animationDuration: 240,
    aria: { enabled: true, decal: { show: true } },
    tooltip: {
      trigger: "axis",
      formatter: (
        input:
          | { axisValueLabel?: string; name?: string; seriesName?: string; value?: unknown }
          | { axisValueLabel?: string; name?: string; seriesName?: string; value?: unknown }[]
      ) => {
        const points = Array.isArray(input) ? input : [input];
        const header = escapeHtml(String(points[0]?.axisValueLabel || points[0]?.name || ""));
        return [
          header,
          ...points.map(point => {
            const label = String(point.seriesName || "Value");
            const matched = rows.find(
              row => row.label === label || `${row.label} · previous` === label
            );
            return `${escapeHtml(label)}: ${format(point.value, matched?.unit || unit)}`;
          })
        ].join("<br/>");
      }
    },
    legend: {
      show: config.display.legend && rows.length > 1,
      type: "scroll",
      bottom: 0,
      textStyle: { color: axisColor }
    }
  };
  const type = config.visualization;
  const single = rows[0];
  if (type === "pie" || type === "donut")
    return {
      ...common,
      tooltip: {
        trigger: "item",
        formatter: (item: { name: string; value: number; percent: number }) =>
          `${escapeHtml(item.name)}: ${config.display.percent ? format(item.percent, "percent") : format(item.value, unit)}`
      },
      legend: {
        show: config.display.legend,
        type: "scroll",
        bottom: 0,
        textStyle: { color: axisColor }
      },
      series: [
        {
          name: single?.label,
          type: "pie",
          radius: type === "donut" ? ["42%", "73%"] : "72%",
          center: ["50%", "44%"],
          label: {
            show: config.display.labels,
            formatter: (item: { name: string; value: number; percent: number }) =>
              `${item.name}: ${config.display.percent ? format(item.percent, "percent") : format(item.value, unit)}`
          },
          data: categories.flatMap((name, index) =>
            single?.values[index] === null || single?.values[index] === undefined
              ? []
              : [{ name, value: single.values[index] }]
          )
        }
      ]
    };
  if (type === "funnel")
    return {
      ...common,
      tooltip: {
        trigger: "item",
        formatter: (item: { name: string; value: number }) =>
          `${escapeHtml(item.name)}: ${format(item.value, unit)}`
      },
      series: [
        {
          type: "funnel",
          left: "8%",
          top: 12,
          bottom: 45,
          width: "84%",
          sort: "none",
          label: {
            show: config.display.labels,
            position: "inside",
            formatter: (item: { name: string; value: number }) =>
              `${item.name}: ${format(item.value, unit)}`
          },
          data: categories.flatMap((name, index) =>
            single?.values[index] === null || single?.values[index] === undefined
              ? []
              : [{ name, value: single.values[index] }]
          )
        }
      ]
    };
  if (type === "heatmap") {
    const numbers = rows.flatMap(row =>
      row.values.filter((value): value is number => value !== null)
    );
    return {
      ...common,
      tooltip: {
        trigger: "item",
        formatter: (item: { value: number[] }) =>
          `${escapeHtml(categories[item.value[0]] || "")} · ${escapeHtml(rows[item.value[1]]?.label || "")}: ${format(item.value[2], unit)}`
      },
      grid: { top: 28, right: 38, bottom: 90, left: 145, containLabel: true },
      xAxis: { type: "category", data: categories, ...axis },
      yAxis: { type: "category", data: rows.map(row => row.label), ...axis },
      dataZoom:
        categories.length > 20
          ? [
              { type: "inside", xAxisIndex: 0 },
              { type: "slider", xAxisIndex: 0, bottom: 38, height: 16 }
            ]
          : undefined,
      visualMap: {
        min: Math.min(0, ...numbers),
        max: Math.max(1, ...numbers),
        calculable: true,
        orient: "horizontal",
        left: "center",
        bottom: 5,
        inRange: { color: ["#263b37", "#5eaa98", "#e4b466"] },
        textStyle: { color: axisColor }
      },
      series: [
        {
          type: "heatmap",
          label: {
            show: config.display.labels,
            formatter: (item: { value: number[] }) =>
              format(item.value[2], rows[item.value[1]]?.unit || unit)
          },
          data: rows.flatMap((row, rowIndex) =>
            row.values.flatMap((value, categoryIndex) =>
              value === null ? [] : [[categoryIndex, rowIndex, value]]
            )
          )
        }
      ]
    };
  }
  if (type === "scatter") {
    const x = rows[0],
      y = rows[1];
    return {
      ...common,
      tooltip: {
        trigger: "item",
        formatter: (item: { name: string; value: number[] }) =>
          `${escapeHtml(item.name)}<br/>${escapeHtml(x?.label || "X")}: ${format(item.value[0], x?.unit || "count")}<br/>${escapeHtml(y?.label || "Y")}: ${format(item.value[1], y?.unit || "count")}`
      },
      grid: { top: 30, right: 35, bottom: 70, left: 85, containLabel: true },
      xAxis: {
        type: "value",
        name: `${x?.label || "X"} (${unitLabel(x?.unit || "count")})`,
        ...axis,
        axisLabel: {
          color: axisColor,
          formatter: (value: number) => format(value, x?.unit || "count")
        }
      },
      yAxis: {
        type: "value",
        name: `${y?.label || "Y"} (${unitLabel(y?.unit || "count")})`,
        ...axis,
        axisLabel: {
          color: axisColor,
          formatter: (value: number) => format(value, y?.unit || "count")
        }
      },
      dataZoom: [
        { type: "inside", xAxisIndex: 0 },
        { type: "inside", yAxisIndex: 0 }
      ],
      series: [
        {
          type: "scatter",
          symbolSize: 15,
          data: categories.flatMap((name, index) =>
            x?.values[index] === null ||
            y?.values[index] === null ||
            x?.values[index] === undefined ||
            y?.values[index] === undefined
              ? []
              : [{ name, value: [x.values[index], y.values[index]] }]
          )
        }
      ]
    };
  }
  const horizontal = type === "horizontal-bar";
  const stacked = type === "stacked-bar" || type === "stacked-area";
  const area = type === "area" || type === "stacked-area";
  const line = ["line", "smooth-line", "area", "stacked-area"].includes(type);
  const dual =
    type === "dual-axis" || (type === "combo" && rows.length > 1 && rows[0].unit !== rows[1].unit);
  const series = rows.map((row, index) => ({
    name: row.label,
    type:
      line || (type === "dual-axis" && index === 1) || (type === "combo" && index === 1)
        ? "line"
        : "bar",
    smooth: type === "smooth-line",
    stack: stacked ? "total" : undefined,
    areaStyle: area ? { opacity: 0.22 } : undefined,
    yAxisIndex: dual && index > 0 ? 1 : 0,
    xAxisIndex: 0,
    showSymbol: categories.length < 20,
    barMaxWidth: 48,
    label: {
      show: config.display.labels && categories.length <= 25,
      position: "top",
      formatter: (item: { value: number | null }) => format(item.value, row.unit)
    },
    data: row.values
  }));
  if (preview.comparison && !["stacked-bar", "stacked-area", "dual-axis", "combo"].includes(type)) {
    const currentKeys = preview.categoryKeys || categories;
    const previousKeys = preview.comparison.categoryKeys || preview.comparison.categories;
    for (const previous of preview.comparison.series) {
      const current = rows.find(row => row.id === previous.id);
      if (!current) continue;
      const byKey = new Map(
        previousKeys.map((key, index) => [shiftedPreviousKey(config, key), previous.values[index]])
      );
      series.push({
        name: `${current.label} · previous`,
        type: "line",
        smooth: false,
        stack: undefined,
        areaStyle: undefined,
        yAxisIndex: 0,
        xAxisIndex: 0,
        showSymbol: false,
        barMaxWidth: 48,
        label: {
          show: false,
          position: "top",
          formatter: (item: { value: number | null }) => format(item.value, current.unit)
        },
        data: currentKeys.map(key => byKey.get(key) ?? null)
      });
    }
  }
  const valueAxis = (valueUnit: string) => ({
    type: "value",
    name: unitLabel(valueUnit),
    ...axis,
    axisLabel: { color: axisColor, formatter: (value: number) => format(value, valueUnit) }
  });
  return {
    ...common,
    grid: {
      top: 38,
      right: dual ? 75 : 32,
      bottom: categories.length > 8 ? 100 : 70,
      left: horizontal ? 145 : 75,
      containLabel: true
    },
    xAxis: horizontal
      ? { ...valueAxis(unit), min: 0 }
      : {
          type: "category",
          data: categories,
          ...axis,
          axisLabel: { color: axisColor, rotate: categories.length > 9 ? 35 : 0 }
        },
    yAxis: horizontal
      ? { type: "category", data: categories, ...axis }
      : dual
        ? [valueAxis(rows[0]?.unit || "count"), valueAxis(rows[1]?.unit || "count")]
        : valueAxis(unit),
    dataZoom:
      categories.length > 20
        ? [
            { type: "inside" },
            { type: "slider", bottom: 38, height: 18, textStyle: { color: axisColor } }
          ]
        : undefined,
    series
  };
}

export function ReportChart({
  config,
  preview,
  title,
  height = 440,
  allowImageExport = true,
  showTitle = true
}: {
  config: ChartConfig;
  preview: PreviewResult;
  title: string;
  height?: number;
  allowImageExport?: boolean;
  showTitle?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ChartInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const { value: themeValue } = useTheme();
  const theme = useMemo(() => {
    return {
      text: chartColor("--text", themeValue >= 0.5 ? "#ece6d9" : "#1f2623"),
      line: chartColor("--line", themeValue >= 0.5 ? "#414a43" : "#d9dcd2")
    };
  }, [themeValue]);
  const option = useMemo(() => chartOption(config, preview, theme), [config, preview, theme]);
  const hasValues = preview.series.some(row =>
    row.values.some(value => value !== null && value !== undefined)
  );
  const hasPrevious = !!preview.comparison?.series.some(row =>
    row.values.some(value => value !== null && value !== undefined)
  );
  const separatePrevious =
    hasPrevious &&
    (!hasValues ||
      [
        "pie",
        "donut",
        "funnel",
        "heatmap",
        "stacked-bar",
        "stacked-area",
        "dual-axis",
        "combo"
      ].includes(config.visualization));
  useEffect(() => {
    if (!hasValues || preview.coverage.status === "unavailable") return;
    let mounted = true;
    void loadLibrary()
      .then(() => {
        if (mounted) {
          setReady(true);
          setError("");
        }
      })
      .catch(cause => {
        if (mounted) setError(cause instanceof Error ? cause.message : "Charts could not load.");
      });
    return () => {
      mounted = false;
    };
  }, [retry, hasValues, preview.coverage.status]);
  useEffect(() => {
    if (!ready || error || !host.current) return;
    const lib = library();
    if (!lib) return;
    try {
      chart.current = lib.init(host.current, undefined, { renderer: "canvas" });
    } catch {
      setError("Chart could not initialize.");
      return;
    }
    const resize = () => chart.current?.resize();
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(resize);
      observer.observe(host.current);
    } else window.addEventListener("resize", resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      chart.current?.dispose();
      chart.current = null;
    };
  }, [ready, error, hasValues, preview.coverage.status]);
  useEffect(() => {
    if (!chart.current) return;
    try {
      chart.current.setOption(option, true);
    } catch {
      setError("Chart could not render.");
    }
  }, [option, ready]);
  const exportImage = () => {
    if (!chart.current) return;
    try {
      const panel =
        host.current?.closest<HTMLElement>(
          ".custom-report-preview, .charts-dashboard-card, .saved-chart-card, .creator-analytics-card"
        ) || host.current?.parentElement;
      const background = panel
        ? getComputedStyle(panel).backgroundColor
        : getComputedStyle(document.body).backgroundColor;
      const image = chart.current.getDataURL({
        type: "png",
        pixelRatio: 2,
        backgroundColor:
          background === "transparent" || background === "rgba(0, 0, 0, 0)"
            ? getComputedStyle(document.body).backgroundColor
            : background
      });
      const link = document.createElement("a");
      link.href = image;
      link.download = `${
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 60) || "foundry-chart"
      }.png`;
      link.click();
    } catch {
      setError("Chart image could not be exported.");
    }
  };
  const description = `${title}. ${preview.categories.length} categories and ${preview.series.length} series. ${preview.coverage.note}`;
  return (
    <figure className="custom-report-chart" aria-label={description}>
      {(showTitle || allowImageExport) && (
        <figcaption>
          {showTitle && <strong>{title}</strong>}
          {allowImageExport && (
            <button
              type="button"
              className="button subtle small"
              disabled={!ready || !hasValues || !!error}
              onClick={exportImage}
            >
              Export PNG
            </button>
          )}
        </figcaption>
      )}
      {error ? (
        <div
          className="custom-report-chart-message"
          style={{ height, minHeight: height }}
          role="alert"
        >
          {error}{" "}
          <button
            type="button"
            className="button subtle small"
            onClick={() => {
              setReady(false);
              setError("");
              setRetry(value => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : preview.coverage.status === "unavailable" || !hasValues ? (
        <p className="custom-report-chart-message" style={{ height, minHeight: height }}>
          {preview.coverage.note || "No recorded results for this report."}
        </p>
      ) : (
        <div className="foundry-loader-overlay-host">
          <div ref={host} style={{ height }} role="img" aria-label={description} />
          {!ready && (
            <div className="foundry-loader-overlay">
              <SectionLoader label="Loading chart…" />
            </div>
          )}
        </div>
      )}
      {separatePrevious && preview.comparison && (
        <div className="custom-report-comparison">
          <ReportChart
            config={{ ...config, comparison: "none" }}
            preview={{
              categories: preview.comparison.categories,
              categoryKeys: preview.comparison.categoryKeys,
              series: preview.comparison.series,
              coverage: { status: "recorded", note: "Previous equal period." }
            }}
            title={`${title} · previous period`}
            height={Math.max(260, Math.round(height * 0.64))}
            allowImageExport={false}
          />
        </div>
      )}
    </figure>
  );
}
