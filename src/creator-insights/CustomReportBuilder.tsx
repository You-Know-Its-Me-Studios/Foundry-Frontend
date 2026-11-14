import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ChartLine as ChartArea,
  ChartBarHorizontal as ChartBar,
  ChartBar as ChartBarStacked,
  ChartBar as ChartColumn,
  ChartBar as ChartColumnStacked,
  ChartLine,
  ChartLineUp as ChartNoAxesCombined,
  ChartPie,
  ChartScatter,
  ChartLine as ChartSpline,
  Funnel,
  GridFour as Grid3x3,
  Stack as Layers,
  type Icon
} from "@phosphor-icons/react";
import { tool, UpgradeLink } from "../components/MembershipTools";
import { usePageResource } from "../app/usePageResource";
import { ReportChart } from "./custom-report-chart";
import { ReportItemFilter } from "./ReportItemFilter";
import type {
  CatalogFilter,
  ChartConfig,
  DatasetCatalog,
  PreviewResult,
  ReportAggregation,
  ReportCatalog,
  ReportFilter,
  ReportInterval,
  ReportVisualization,
  SavedReport
} from "./custom-report-types";
import { InlineLoader, SectionLoader } from "../components/loading/Loaders";
import "./custom-report-builder.css";

const filterKeys = new WeakMap<ReportFilter, string>();
function filterKey(filter: ReportFilter) {
  let key = filterKeys.get(filter);
  if (!key) {
    key = crypto.randomUUID();
    filterKeys.set(filter, key);
  }
  return key;
}
function editedFilter(current: ReportFilter, next: ReportFilter) {
  filterKeys.set(next, filterKey(current));
  return next;
}

type BuilderProps = {
  initial?: SavedReport;
  inheritedRange: { from: string; to: string; interval: ReportInterval };
  onSaved: (report: SavedReport) => void;
  onCancel: () => void;
};
const visualLabels: Record<ReportVisualization, string> = {
  line: "Line",
  "smooth-line": "Smooth line",
  area: "Area",
  "stacked-area": "Stacked area",
  bar: "Vertical bar",
  "horizontal-bar": "Horizontal bar",
  "grouped-bar": "Grouped bar",
  "stacked-bar": "Stacked bar",
  pie: "Pie",
  donut: "Donut",
  scatter: "Scatter",
  funnel: "Funnel",
  heatmap: "Heatmap",
  combo: "Combination",
  "dual-axis": "Dual axis"
};
const visualIcons: Record<ReportVisualization, Icon> = {
  line: ChartLine,
  "smooth-line": ChartSpline,
  area: ChartArea,
  "stacked-area": Layers,
  bar: ChartColumn,
  "horizontal-bar": ChartBar,
  "grouped-bar": ChartColumn,
  "stacked-bar": ChartColumnStacked,
  pie: ChartPie,
  donut: ChartPie,
  scatter: ChartScatter,
  funnel: Funnel,
  heatmap: Grid3x3,
  combo: ChartNoAxesCombined,
  "dual-axis": ChartBarStacked
};
const allowedAggregations: { id: ReportAggregation; label: string }[] = [
  { id: "count", label: "Count" },
  { id: "sum", label: "Sum" },
  { id: "avg", label: "Average" },
  { id: "min", label: "Minimum" },
  { id: "max", label: "Maximum" },
  { id: "distinct", label: "Distinct count" }
];
const defaultDisplay = () => ({
  legend: true,
  labels: false,
  percent: false,
  visibleSeries: [] as string[]
});
const shortError = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;
const textFile = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

function firstConfig(
  dataset: DatasetCatalog,
  range: BuilderProps["inheritedRange"],
  catalog: ReportCatalog
): ChartConfig {
  const visual =
    catalog.visualizations?.find(row => !row.pro || catalog.tier === "pro")?.id || "line";
  return {
    dataset: dataset.id,
    dimension: dataset.dimensions[0]?.id || "date",
    metrics: dataset.metrics[0]
      ? [{ id: dataset.metrics[0].id, aggregation: dataset.metrics[0].aggregations[0] || "count" }]
      : [],
    breakdown: null,
    visualization: visual,
    from: range.from,
    to: range.to,
    interval: range.interval,
    filters: { logic: "and", rules: [] },
    sort: { by: "dimension", direction: "asc" },
    limit: 100,
    comparison: "none",
    display: defaultDisplay()
  };
}
function compatibleVisualization(
  id: ReportVisualization,
  config: ChartConfig,
  dataset: DatasetCatalog,
  catalog: ReportCatalog
): boolean {
  const listed = catalog.visualizations?.find(row => row.id === id);
  if (!listed || (listed.pro && catalog.tier !== "pro")) return false;
  if (dataset.visualizations && !dataset.visualizations.includes(id)) return false;
  const metrics = config.metrics.map(row => dataset.metrics.find(field => field.id === row.id));
  const mixed = metrics.some(field => field?.unit !== metrics[0]?.unit);
  if (mixed && id !== "dual-axis" && id !== "combo") return false;
  if (["pie", "donut", "funnel"].includes(id) && (metrics.length !== 1 || !!config.breakdown))
    return false;
  if (
    id === "funnel" &&
    (dataset.id !== "recruitment" ||
      config.dimension !== "stage" ||
      config.metrics[0]?.id !== "activity")
  )
    return false;
  if (["scatter", "dual-axis"].includes(id) && (metrics.length !== 2 || !!config.breakdown))
    return false;
  if (id === "combo" && (metrics.length !== 2 || !!config.breakdown)) return false;
  if (id === "heatmap" && !config.breakdown) return false;
  if (["stacked-bar", "stacked-area"].includes(id) && metrics.length < 2 && !config.breakdown)
    return false;
  return true;
}
function fitVisualization(
  next: ChartConfig,
  dataset: DatasetCatalog,
  catalog: ReportCatalog
): ChartConfig {
  const limitedBreakdown = next.metrics.some(
    row => dataset.metrics.find(field => field.id === row.id)?.dimensions?.length
  );
  const prepared = {
    ...next,
    breakdown: limitedBreakdown || next.breakdown === next.dimension ? null : next.breakdown,
    display:
      next.display.percent &&
      !["pie", "donut", "stacked-bar", "stacked-area"].includes(next.visualization)
        ? { ...next.display, percent: false }
        : next.display
  };
  if (compatibleVisualization(prepared.visualization, prepared, dataset, catalog)) return prepared;
  const replacement = catalog.visualizations?.find(row =>
    compatibleVisualization(row.id, prepared, dataset, catalog)
  )?.id;
  return {
    ...prepared,
    visualization: replacement || "line",
    display: { ...prepared.display, percent: false }
  };
}
function validConfig(config: ChartConfig, dataset: DatasetCatalog, catalog: ReportCatalog): string {
  if (!dataset.dimensions.some(row => row.id === config.dimension))
    return "Choose an X-axis field.";
  if (!config.metrics.length) return "Choose a Y-axis metric.";
  if (
    config.metrics.some(
      row =>
        !dataset.metrics.some(
          field => field.id === row.id && field.aggregations.includes(row.aggregation)
        )
    )
  )
    return "Choose compatible metrics and aggregations.";
  if (
    config.metrics.some(
      row =>
        dataset.metrics.find(field => field.id === row.id)?.dimensions &&
        !dataset.metrics.find(field => field.id === row.id)?.dimensions?.includes(config.dimension)
    )
  )
    return "This metric needs a different X-axis.";
  if (
    config.breakdown &&
    config.metrics.some(
      row => dataset.metrics.find(field => field.id === row.id)?.dimensions?.length
    )
  )
    return "This metric cannot use a breakdown.";
  if (config.breakdown === config.dimension) return "Choose a different breakdown field.";
  const from = Date.parse(`${config.from}T00:00:00Z`),
    to = Date.parse(`${config.to}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(config.from) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(config.to) ||
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    new Date(from).toISOString().slice(0, 10) !== config.from ||
    new Date(to).toISOString().slice(0, 10) !== config.to ||
    from > to ||
    to > Date.now() ||
    to - from > 365 * 86400000
  )
    return "Choose a valid date range of up to 366 days.";
  if (!Number.isInteger(config.limit) || config.limit < 1 || config.limit > 100)
    return "Top results must be between 1 and 100.";
  if (config.filters.rules.some(row => !row.values.length))
    return "Choose a value for every filter.";
  if (
    config.filters.rules.some(
      row => row.values.length > 20 || row.values.some(value => value.length > 120)
    )
  )
    return "Use up to 20 short values per filter.";
  if (config.display.visibleSeries.length > 40) return "Select no more than 40 visible series.";
  if (
    config.display.percent &&
    !["pie", "donut", "stacked-bar", "stacked-area"].includes(config.visualization)
  )
    return "Percent view requires a share-of-total chart.";
  if (!compatibleVisualization(config.visualization, config, dataset, catalog))
    return "Choose a compatible chart type.";
  if (
    catalog.tier === "plus" &&
    (config.metrics.length > 1 ||
      config.breakdown ||
      config.comparison !== "none" ||
      config.filters.logic === "or" ||
      config.filters.rules.length > 2)
  )
    return "This configuration requires Pro.";
  return "";
}

export function CustomReportBuilder({ initial, inheritedRange, onSaved, onCancel }: BuilderProps) {
  const fields = usePageResource<ReportCatalog>("custom-report-catalog", () =>
    tool<ReportCatalog>("/custom-reports/catalog")
  );
  const { data: catalog, error: catalogError, loading: catalogLoading } = fields;
  const [config, setConfig] = useState<ChartConfig | null>(initial?.config || null);
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [previewRevision, setPreviewRevision] = useState(0);
  const inheritedRangeRef = useRef(inheritedRange);
  inheritedRangeRef.current = inheritedRange;

  useEffect(() => {
    if (catalog)
      setConfig(
        existing =>
          existing ||
          (catalog.datasets[0]
            ? firstConfig(catalog.datasets[0], inheritedRangeRef.current, catalog)
            : null)
      );
  }, [catalog]);

  const dataset = catalog?.datasets.find(row => row.id === config?.dataset);
  const issue = config && dataset && catalog ? validConfig(config, dataset, catalog) : "";
  useEffect(() => {
    if (!config || !dataset || !catalog || issue) {
      setPreview(null);
      setPreviewError("");
      setPreviewLoading(false);
      return;
    }
    let active = true;
    setPreview(null);
    setPreviewError("");
    setPreviewLoading(true);
    const timer = window.setTimeout(() => {
      void tool<PreviewResult>("/custom-reports/preview", "POST", { config })
        .then(value => {
          if (active) {
            setPreview(value);
            setPreviewError("");
          }
        })
        .catch(cause => {
          if (active) {
            setPreview(null);
            setPreviewError(shortError(cause, "Preview could not load."));
          }
        })
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [config, catalog, dataset, issue, previewRevision]);

  const availableVisuals = useMemo(
    () =>
      config && dataset && catalog
        ? (catalog.visualizations || []).filter(row =>
            compatibleVisualization(row.id, config, dataset, catalog)
          )
        : [],
    [config, dataset, catalog]
  );
  const selectedMetric = config?.metrics.map(row =>
    dataset?.metrics.find(field => field.id === row.id)
  );
  const breakdownAvailable = !selectedMetric?.some(row => row?.dimensions?.length);
  const percentAvailable =
    !!config &&
    (["pie", "donut"].includes(config.visualization) ||
      (["stacked-bar", "stacked-area"].includes(config.visualization) &&
        (!!config.breakdown ||
          (!!selectedMetric &&
            selectedMetric.length > 1 &&
            selectedMetric.every(row => row?.unit === selectedMetric[0]?.unit)))));
  const update = (change: (value: ChartConfig) => ChartConfig) => {
    if (!config || !catalog || !dataset) return;
    setConfig(fitVisualization(change(config), dataset, catalog));
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!config || !dataset || !catalog || issue || !name.trim()) return;
    setSaving(true);
    setSaveError("");
    try {
      const saved = await tool<SavedReport>(
        initial ? `/custom-reports/${encodeURIComponent(initial.id)}` : "/custom-reports",
        initial ? "PATCH" : "POST",
        {
          name: name.trim(),
          description: description.trim(),
          ...(initial ? { revision: initial.revision ?? 0 } : {}),
          config
        }
      );
      onSaved(saved);
    } catch (cause) {
      setSaveError(shortError(cause, "Report could not be saved."));
    } finally {
      setSaving(false);
    }
  };
  const exportData = () => {
    if (!preview || !config || catalog?.tier !== "pro") return;
    const selected = config.display.visibleSeries.length
      ? preview.series.filter(row => config.display.visibleSeries.includes(row.id))
      : preview.series;
    const series = selected.length ? selected : preview.series;
    const previous = preview.comparison;
    const previousSeries = previous
      ? config.display.visibleSeries.length
        ? previous.series.filter(row => config.display.visibleSeries.includes(row.id))
        : previous.series
      : [];
    const length = Math.max(preview.categories.length, previous?.categories.length || 0);
    const lines = [
      [
        dataset?.dimensions.find(row => row.id === config.dimension)?.label || "Dimension",
        ...series.map(row => `${row.label} (${row.unit})`),
        ...(previous
          ? ["Previous period", ...previousSeries.map(row => `${row.label} (previous)`)]
          : [])
      ]
        .map(csvCell)
        .join(","),
      ...Array.from({ length }, (_, index) =>
        [
          preview.categories[index] || "",
          ...series.map(row => row.values[index]),
          ...(previous
            ? [previous.categories[index] || "", ...previousSeries.map(row => row.values[index])]
            : [])
        ]
          .map(csvCell)
          .join(",")
      )
    ];
    textFile(
      `${(name.trim() || "foundry-report")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 60)}.csv`,
      lines.join("\r\n"),
      "text/csv;charset=utf-8"
    );
  };
  const setDataset = (id: string) => {
    if (!catalog) return;
    const next = catalog.datasets.find(row => row.id === id);
    if (next) setConfig(firstConfig(next, inheritedRange, catalog));
  };
  const addMetric = (id: string) => {
    if (!id || !dataset || !catalog || !config || config.metrics.some(row => row.id === id)) return;
    const field = dataset.metrics.find(row => row.id === id);
    if (!field || catalog.tier !== "pro" || config.metrics.length >= 3) return;
    update(value => ({
      ...value,
      metrics: [...value.metrics, { id, aggregation: field.aggregations[0] || "count" }],
      display: { ...value.display, percent: false }
    }));
  };
  const addFilter = () => {
    if (
      !config ||
      !dataset ||
      !catalog ||
      config.filters.rules.length >= (catalog.tier === "pro" ? 8 : 2)
    )
      return;
    const field = dataset.filters[0];
    if (!field) return;
    update(value => ({
      ...value,
      filters: {
        ...value.filters,
        rules: [
          ...value.filters.rules,
          { field: field.id, op: field.operators?.[0] || "eq", values: [] }
        ]
      }
    }));
  };
  const changeFilter = (index: number, change: (row: ReportFilter) => ReportFilter) =>
    update(value => ({
      ...value,
      filters: {
        ...value.filters,
        rules: value.filters.rules.map((row, at) =>
          at === index ? editedFilter(row, change(row)) : row
        )
      }
    }));
  const valuesFor = (field: CatalogFilter | undefined, filter: ReportFilter, index: number) =>
    field?.searchable ? (
      <ReportItemFilter
        key={field.id}
        field={field}
        filter={filter}
        onChange={values =>
          changeFilter(index, row => ({
            ...row,
            values,
            op: row.op === "eq" && values.length > 1 ? "in" : row.op
          }))
        }
      />
    ) : field?.values?.length ? (
      <div className="custom-report-filter-choices">
        {field.values.map(value => (
          <label key={value.id}>
            <input
              type="checkbox"
              checked={filter.values.includes(value.id)}
              disabled={!filter.values.includes(value.id) && filter.values.length >= 20}
              onChange={event =>
                changeFilter(index, row => {
                  const values = event.target.checked
                    ? [...row.values, value.id]
                    : row.values.filter(id => id !== value.id);
                  return {
                    ...row,
                    op: row.op === "eq" && values.length > 1 ? "in" : row.op,
                    values
                  };
                })
              }
            />
            <span>{value.label}</span>
          </label>
        ))}
      </div>
    ) : (
      <input
        aria-label={`Filter ${index + 1} values`}
        value={filter.values.join(", ")}
        onChange={event =>
          changeFilter(index, row => ({
            ...row,
            values: event.target.value
              .split(",")
              .map(value => value.trim())
              .filter(Boolean)
          }))
        }
        placeholder="Value"
      />
    );

  if (!catalog || !dataset || !config)
    return (
      <div className="custom-report-builder" aria-busy={catalogLoading || undefined}>
        <div className="custom-report-builder-top">
          <div>
            <span className="custom-report-eyebrow">CUSTOM REPORT</span>
            <h2>{initial ? "Edit report" : "Create chart"}</h2>
          </div>
          <div className="custom-report-top-actions">
            <button type="button" className="button subtle" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
        <div className="custom-report-builder-grid custom-report-builder-pending">
          <aside className="custom-report-controls" aria-label="Chart configuration">
            <section>
              <h3>Report</h3>
              <span>{name || "Chart configuration"}</span>
            </section>
          </aside>
          <section className="custom-report-preview" aria-label="Live chart preview">
            <div className="custom-report-preview-head">
              <div>
                <span className="custom-report-eyebrow">LIVE PREVIEW</span>
                <h3>{name || "Create chart"}</h3>
                <p aria-hidden="true">&nbsp;</p>
              </div>
            </div>
            <div className="custom-report-visuals" aria-hidden="true">
              {(Object.keys(visualLabels) as ReportVisualization[]).map(id => {
                const Icon = visualIcons[id];
                return (
                  <button key={id} type="button" disabled tabIndex={-1}>
                    <Icon size={18} />
                    <span>{visualLabels[id]}</span>
                  </button>
                );
              })}
            </div>
            {catalogError ? (
              <div className="custom-report-preview-state" role="alert">
                {catalogError.message}
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() => void fields.refresh()}
                >
                  Retry
                </button>
              </div>
            ) : catalogLoading ? (
              <SectionLoader
                className="custom-report-preview-state"
                label="Loading report builder…"
              />
            ) : (
              <p className="custom-report-preview-state">No report datasets are available.</p>
            )}
          </section>
        </div>
      </div>
    );
  return (
    <form className="custom-report-builder" onSubmit={event => void save(event)}>
      <div className="custom-report-builder-top">
        <div>
          <span className="custom-report-eyebrow">CUSTOM REPORT</span>
          <h2>{initial ? "Edit report" : "Create chart"}</h2>
        </div>
        <div className="custom-report-top-actions">
          <button type="button" className="button subtle" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={saving || !!issue || !name.trim()}>
            {saving ? <InlineLoader label="Saving…" /> : initial ? "Save changes" : "Save report"}
          </button>
        </div>
      </div>
      {saveError && (
        <p role="alert" className="custom-report-error">
          {saveError}
        </p>
      )}
      <div className="custom-report-builder-grid">
        <aside className="custom-report-controls" aria-label="Chart configuration">
          <section>
            <h3>Report</h3>
            <label>
              Report name
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                maxLength={100}
                required
                placeholder="Name your report"
              />
            </label>
            <label>
              Description
              <textarea
                value={description}
                onChange={event => setDescription(event.target.value)}
                maxLength={400}
                rows={2}
                placeholder="Optional"
              />
            </label>
          </section>
          <section>
            <h3>Data</h3>
            <label>
              Data source
              <select value={config.dataset} onChange={event => setDataset(event.target.value)}>
                {catalog.datasets
                  .filter(row => !row.pro || catalog.tier === "pro")
                  .map(row => (
                    <option key={row.id} value={row.id}>
                      {row.label}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              X-axis
              <select
                value={config.dimension}
                onChange={event => update(value => ({ ...value, dimension: event.target.value }))}
              >
                {dataset.dimensions
                  .filter(
                    row =>
                      (!row.pro || catalog.tier === "pro") &&
                      config.metrics.every(metric => {
                        const field = dataset.metrics.find(item => item.id === metric.id);
                        return !field?.dimensions || field.dimensions.includes(row.id);
                      })
                  )
                  .map(row => (
                    <option key={row.id} value={row.id}>
                      {row.label}
                    </option>
                  ))}
              </select>
            </label>
            <div className="custom-report-fieldset">
              <div className="custom-report-fieldset-head">
                <h4>Y-axis metrics</h4>
                <span>
                  {config.metrics.length}/{catalog.tier === "pro" ? 3 : 1}
                </span>
              </div>
              {config.metrics.map((row, index) => {
                const field = dataset.metrics.find(item => item.id === row.id);
                return (
                  <div className="custom-report-metric-row" key={`${row.id}:${index}`}>
                    <select
                      aria-label={`Metric ${index + 1}`}
                      value={row.id}
                      onChange={event => {
                        const next = dataset.metrics.find(item => item.id === event.target.value);
                        if (!next) return;
                        update(value => ({
                          ...value,
                          metrics: value.metrics.map((metric, at) =>
                            at === index
                              ? { id: next.id, aggregation: next.aggregations[0] || "count" }
                              : metric
                          ),
                          display: { ...value.display, percent: false }
                        }));
                      }}
                    >
                      {dataset.metrics
                        .filter(
                          item =>
                            (!item.pro || catalog.tier === "pro") &&
                            (!item.dimensions || item.dimensions.includes(config.dimension))
                        )
                        .map(item => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                    </select>
                    <select
                      aria-label={`Aggregation for ${field?.label || "metric"}`}
                      value={row.aggregation}
                      onChange={event =>
                        update(value => ({
                          ...value,
                          metrics: value.metrics.map((metric, at) =>
                            at === index
                              ? { ...metric, aggregation: event.target.value as ReportAggregation }
                              : metric
                          )
                        }))
                      }
                    >
                      {allowedAggregations
                        .filter(option => field?.aggregations.includes(option.id))
                        .map(option => (
                          <option key={option.id} value={option.id}>
                            {option.label}
                          </option>
                        ))}
                    </select>
                    {config.metrics.length > 1 && (
                      <button
                        type="button"
                        className="custom-report-remove"
                        aria-label={`Remove ${field?.label || "metric"}`}
                        onClick={() =>
                          update(value => ({
                            ...value,
                            metrics: value.metrics.filter((_, at) => at !== index)
                          }))
                        }
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
              {catalog.tier === "pro" && config.metrics.length < 3 && (
                <label className="custom-report-add-metric">
                  Add metric
                  <select value="" onChange={event => addMetric(event.target.value)}>
                    <option value="">Choose metric</option>
                    {dataset.metrics
                      .filter(
                        row =>
                          !config.metrics.some(metric => metric.id === row.id) &&
                          (!row.dimensions || row.dimensions.includes(config.dimension))
                      )
                      .map(row => (
                        <option key={row.id} value={row.id}>
                          {row.label}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {catalog.tier !== "pro" && (
                <div className="custom-report-upgrade">
                  <span>Multiple metrics</span>
                  <UpgradeLink feature="advanced-reporting">Pro</UpgradeLink>
                </div>
              )}
            </div>
            {catalog.tier === "pro" && (
              <label>
                Breakdown
                <select
                  value={config.breakdown || ""}
                  disabled={
                    !breakdownAvailable ||
                    !dataset.breakdowns.some(row => row.id !== config.dimension)
                  }
                  onChange={event =>
                    update(value => ({ ...value, breakdown: event.target.value || null }))
                  }
                >
                  <option value="">None</option>
                  {breakdownAvailable &&
                    dataset.breakdowns
                      .filter(row => row.id !== config.dimension)
                      .map(row => (
                        <option key={row.id} value={row.id}>
                          {row.label}
                        </option>
                      ))}
                </select>
              </label>
            )}
          </section>
          <section>
            <h3>Time &amp; range</h3>
            <div className="custom-report-range">
              <label>
                From
                <input
                  type="date"
                  value={config.from}
                  max={config.to}
                  onChange={event => update(value => ({ ...value, from: event.target.value }))}
                />
              </label>
              <label>
                Through
                <input
                  type="date"
                  value={config.to}
                  min={config.from}
                  onChange={event => update(value => ({ ...value, to: event.target.value }))}
                />
              </label>
            </div>
            <label>
              Group dates by
              <select
                value={config.interval}
                onChange={event =>
                  update(value => ({ ...value, interval: event.target.value as ReportInterval }))
                }
              >
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
            {catalog.tier === "pro" && (
              <label>
                Compare
                <select
                  value={config.comparison}
                  onChange={event =>
                    update(value => ({
                      ...value,
                      comparison: event.target.value as ChartConfig["comparison"]
                    }))
                  }
                >
                  <option value="none">No comparison</option>
                  <option value="previous">Previous equal period</option>
                </select>
              </label>
            )}
          </section>
          <section>
            <div className="custom-report-section-head">
              <h3>Filters</h3>
              <button
                type="button"
                className="button subtle small"
                onClick={addFilter}
                disabled={
                  !dataset.filters.length ||
                  config.filters.rules.length >= (catalog.tier === "pro" ? 8 : 2)
                }
              >
                Add filter
              </button>
            </div>
            {config.filters.rules.length > 1 && (
              <label>
                Match
                <select
                  value={config.filters.logic}
                  onChange={event =>
                    update(value => ({
                      ...value,
                      filters: { ...value.filters, logic: event.target.value as "and" | "or" }
                    }))
                  }
                >
                  <option value="and">All filters (AND)</option>
                  {catalog.tier === "pro" && <option value="or">Any filter (OR)</option>}
                </select>
              </label>
            )}
            {config.filters.rules.map((rule, index) => {
              const field = dataset.filters.find(item => item.id === rule.field);
              return (
                <div className="custom-report-filter" key={filterKey(rule)}>
                  <div className="custom-report-filter-head">
                    <strong>Filter {index + 1}</strong>
                    <button
                      type="button"
                      className="custom-report-remove"
                      aria-label={`Remove filter ${index + 1}`}
                      onClick={() =>
                        update(value => ({
                          ...value,
                          filters: {
                            ...value.filters,
                            rules: value.filters.rules.filter((_, at) => at !== index)
                          }
                        }))
                      }
                    >
                      ×
                    </button>
                  </div>
                  <select
                    aria-label={`Filter ${index + 1} field`}
                    value={rule.field}
                    onChange={event =>
                      changeFilter(index, () => ({
                        field: event.target.value,
                        op:
                          dataset.filters.find(item => item.id === event.target.value)
                            ?.operators?.[0] || "eq",
                        values: []
                      }))
                    }
                  >
                    {dataset.filters
                      .filter(item => !item.pro || catalog.tier === "pro")
                      .map(item => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                  </select>
                  <select
                    aria-label={`Filter ${index + 1} condition`}
                    value={rule.op}
                    onChange={event =>
                      changeFilter(index, row => ({
                        ...row,
                        op: event.target.value as ReportFilter["op"]
                      }))
                    }
                  >
                    {(field?.operators || ["eq", "in", "neq"]).map(operator => (
                      <option key={operator} value={operator}>
                        {operator === "eq" ? "Is" : operator === "in" ? "Is any of" : "Is not"}
                      </option>
                    ))}
                  </select>
                  {valuesFor(field, rule, index)}
                </div>
              );
            })}
          </section>
          <section>
            <h3>Order &amp; display</h3>
            <div className="custom-report-range">
              <label>
                Sort by
                <select
                  value={config.sort.by}
                  onChange={event =>
                    update(value => ({
                      ...value,
                      sort: { ...value.sort, by: event.target.value as ChartConfig["sort"]["by"] }
                    }))
                  }
                >
                  <option value="dimension">X-axis</option>
                  <option value="metric">Y-axis</option>
                </select>
              </label>
              <label>
                Direction
                <select
                  value={config.sort.direction}
                  onChange={event =>
                    update(value => ({
                      ...value,
                      sort: {
                        ...value.sort,
                        direction: event.target.value as ChartConfig["sort"]["direction"]
                      }
                    }))
                  }
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>
            </div>
            {config.dimension !== "date" && (
              <label>
                Top results
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={config.limit}
                  onChange={event =>
                    update(value => ({ ...value, limit: Number(event.target.value) }))
                  }
                />
              </label>
            )}
            <div className="custom-report-checks">
              <label>
                <input
                  type="checkbox"
                  checked={config.display.legend}
                  onChange={event =>
                    update(value => ({
                      ...value,
                      display: { ...value.display, legend: event.target.checked }
                    }))
                  }
                />{" "}
                Show legend
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={config.display.labels}
                  onChange={event =>
                    update(value => ({
                      ...value,
                      display: { ...value.display, labels: event.target.checked }
                    }))
                  }
                />{" "}
                Show values
              </label>
              {percentAvailable && (
                <label>
                  <input
                    type="checkbox"
                    checked={config.display.percent}
                    onChange={event =>
                      update(value => ({
                        ...value,
                        display: { ...value.display, percent: event.target.checked }
                      }))
                    }
                  />{" "}
                  Show percentage
                </label>
              )}
            </div>
          </section>
        </aside>
        <section className="custom-report-preview" aria-label="Live chart preview">
          <div className="custom-report-preview-head">
            <div>
              <span className="custom-report-eyebrow">LIVE PREVIEW</span>
              <h3>{name.trim() || dataset.label}</h3>
              <p>
                {dataset.label} ·{" "}
                {dataset.dimensions.find(row => row.id === config.dimension)?.label || "X-axis"}
              </p>
            </div>
            <div className="custom-report-preview-actions">
              <button
                type="button"
                className="button subtle small"
                onClick={() => setPreviewRevision(value => value + 1)}
                disabled={previewLoading}
              >
                Refresh
              </button>
              {catalog.tier === "pro" && (
                <button
                  type="button"
                  className="button subtle small"
                  onClick={exportData}
                  disabled={!preview?.series.length}
                >
                  Export CSV
                </button>
              )}
            </div>
          </div>
          <div className="custom-report-visuals" role="group" aria-label="Visualization type">
            {(catalog.visualizations || []).map(row => {
              const Icon = visualIcons[row.id];
              const usable = availableVisuals.some(item => item.id === row.id);
              return (
                <button
                  key={row.id}
                  type="button"
                  className={config.visualization === row.id ? "selected" : ""}
                  disabled={!usable}
                  aria-pressed={config.visualization === row.id}
                  title={
                    !usable
                      ? row.pro && catalog.tier !== "pro"
                        ? "Available with Pro"
                        : "Choose compatible axes or metrics"
                      : visualLabels[row.id]
                  }
                  onClick={() => update(value => ({ ...value, visualization: row.id }))}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{row.label || visualLabels[row.id]}</span>
                  {row.pro && catalog.tier !== "pro" && <small>Pro</small>}
                </button>
              );
            })}
          </div>
          {issue ? (
            <p className="custom-report-preview-state" role="status">
              {issue}
            </p>
          ) : previewError ? (
            <p role="alert" className="custom-report-preview-state">
              {previewError}{" "}
              <button
                type="button"
                className="button subtle small"
                onClick={() => setPreviewRevision(value => value + 1)}
              >
                Retry
              </button>
            </p>
          ) : previewLoading ? (
            <p role="status" className="custom-report-preview-state">
              Updating preview…
            </p>
          ) : preview ? (
            <>
              <ReportChart
                config={config}
                preview={preview}
                title={name.trim() || dataset.label}
                height={520}
                showTitle={false}
              />
              {preview.coverage.status === "partial" && (
                <p className="custom-report-coverage">{preview.coverage.note}</p>
              )}
              {preview.series.length > 1 && preview.series.length <= 40 && (
                <div className="custom-report-series-visibility">
                  <strong>Series</strong>
                  {preview.series.map(row => {
                    const shown =
                      !config.display.visibleSeries.length ||
                      config.display.visibleSeries.includes(row.id);
                    return (
                      <label key={row.id}>
                        <input
                          type="checkbox"
                          checked={shown}
                          onChange={() =>
                            update(value => {
                              const all = preview.series.map(series => series.id);
                              const selected = value.display.visibleSeries.length
                                ? value.display.visibleSeries
                                : all;
                              const next = shown
                                ? selected.filter(id => id !== row.id)
                                : [...selected, row.id];
                              return {
                                ...value,
                                display: {
                                  ...value.display,
                                  visibleSeries:
                                    next.length === all.length ? [] : next.length ? next : selected
                                }
                              };
                            })
                          }
                        />
                        {row.label}
                      </label>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <p role="status" className="custom-report-preview-state">
              Choose fields to see a chart.
            </p>
          )}
        </section>
      </div>
    </form>
  );
}
