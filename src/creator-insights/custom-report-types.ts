export type ReportInterval = "day" | "week" | "month";
export type ReportAggregation = "count" | "sum" | "avg" | "min" | "max" | "distinct";
export type ReportVisualization =
  | "line"
  | "smooth-line"
  | "area"
  | "stacked-area"
  | "bar"
  | "horizontal-bar"
  | "grouped-bar"
  | "stacked-bar"
  | "pie"
  | "donut"
  | "scatter"
  | "funnel"
  | "heatmap"
  | "combo"
  | "dual-axis";

export type ReportMetric = { id: string; aggregation: ReportAggregation };
export type ReportFilter = { field: string; op: "eq" | "in" | "neq"; values: string[] };
export type ChartConfig = {
  dataset: string;
  dimension: string;
  metrics: ReportMetric[];
  breakdown: string | null;
  visualization: ReportVisualization;
  from: string;
  to: string;
  interval: ReportInterval;
  filters: { logic: "and" | "or"; rules: ReportFilter[] };
  sort: { by: "dimension" | "metric"; direction: "asc" | "desc" };
  limit: number;
  comparison: "none" | "previous";
  display: { legend: boolean; labels: boolean; percent: boolean; visibleSeries: string[] };
};

export type CatalogField = { id: string; label: string; type?: string; pro?: boolean };
export type CatalogMetric = CatalogField & {
  unit: string;
  aggregations: ReportAggregation[];
  dimensions?: string[];
};
export type CatalogFilter = CatalogField & {
  searchable?: boolean;
  values?: { id: string; label: string }[];
  operators?: ReportFilter["op"][];
};
export type DatasetCatalog = {
  id: string;
  label: string;
  pro?: boolean;
  description?: string;
  dimensions: CatalogField[];
  metrics: CatalogMetric[];
  breakdowns: CatalogField[];
  filters: CatalogFilter[];
  visualizations?: ReportVisualization[];
};
export type ReportCatalog = {
  datasets: DatasetCatalog[];
  visualizations?: { id: ReportVisualization; label: string; pro?: boolean }[];
  tier: "plus" | "pro";
};

export type PreviewSeries = { id: string; label: string; unit: string; values: (number | null)[] };
export type PreviewResult = {
  categories: string[];
  categoryKeys?: string[];
  series: PreviewSeries[];
  comparison?: { categories: string[]; categoryKeys?: string[]; series: PreviewSeries[] };
  coverage: { status: "recorded" | "partial" | "unavailable"; note: string };
  rows?: { category: string; series: string; values: Record<string, number | null> }[];
};

export type SavedReport = {
  revision: number;
  id: string;
  name: string;
  description: string;
  config: ChartConfig;
  createdAt: string;
  updatedAt: string;
};
export type DashboardLayout = {
  revision: number;
  layout: {
    reportId: string;
    width: "full" | "half";
    height: "standard" | "large";
    order: number;
  }[];
};
