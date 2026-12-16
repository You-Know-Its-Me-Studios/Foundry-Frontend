import type { ReactNode } from "react";
import { MARKET_CATEGORIES } from "../../domain/marketplace";

export type Interval = "day" | "week" | "month";
export type Measure = {
  status: "recorded" | "partial" | "unavailable";
  since: string | null;
  definition: string;
};
export type AudienceRow = {
  bucket: string;
  profileViews: number | null;
  projectViews: number | null;
  storefrontViews: number | null;
  courseViews: number | null;
  productViews: number | null;
  uniqueVisitors: number | null;
  productUniqueVisitors: number | null;
};
export type AudienceTotals = Omit<AudienceRow, "bucket">;
export type ContentItem = {
  kind: "product" | "project" | "course" | "resource";
  category?: string;
  id: string;
  title: string;
  state: string;
  views: number | null;
  downloads: number | null;
  enrollments: number | null;
  purchases: number | null;
  grossCents: number | null;
  refundCents: number | null;
  platformFeesCents?: number | null;
  proceedsCents: number | null;
};
export type Funnel = {
  id: string;
  label: string;
  steps: { key: string; label: string; count: number | null }[];
  note?: string;
};
export type MarketRow = {
  bucket: string;
  orders: number;
  grossCents: number | null;
  refundCents: number | null;
  platformFeesCents: number | null;
  proceedsCents: number | null;
  freeDownloads: number | null;
  paidDownloads: number | null;
  unclassifiedDownloads: number;
};
export type MarketTotals = Omit<MarketRow, "bucket">;
export type Visual = {
  period: { from: string; to: string; previousFrom: string; previousTo: string };
  interval: Interval;
  coverage: {
    eventRetentionDays: number;
    detailLimit: number;
    truncated: boolean;
    notes: string[];
    measures: Record<string, Measure>;
  };
  audience: {
    trend: AudienceRow[];
    previousTrend?: AudienceRow[];
    current: AudienceTotals;
    previous: AudienceTotals;
  };
  content: { items: ContentItem[]; truncated: boolean };
  funnels: Funnel[];
  trafficSources: { source: string; count: number }[];
  marketplace: {
    trend: MarketRow[];
    previousTrend?: MarketRow[];
    current: MarketTotals;
    previous: MarketTotals;
  };
  metricCardCharts?: Record<string, { categories: { label: string; value: number }[] }>;
  advanced?: {
    retention: {
      cohorts: { week: string; visitors: number; returningByWeek: number[] }[];
      available: boolean;
      paidCustomers?: number;
      repeatCustomers?: number;
      note: string;
    };
    learning: {
      courses: {
        id: string;
        title: string;
        enrollments: number;
        completions: number;
        version: number | null;
        lessons: { id: string; title: string; started: number | null; completed: number }[];
        tests: { id: string; title?: string | null; attempts: number; passed: number }[];
      }[];
      returningLearners?: number | null;
      versionComparisons?: {
        courseId: string;
        title: string;
        version: number;
        enrollments: number;
        completions: number;
      }[];
      note: string;
    };
    recruitment: {
      projects: {
        id: string;
        title: string;
        views: number | null;
        bids: number;
        offers: number;
        acceptances: number;
        medianResponseHours: number | null;
      }[];
      note: string;
    };
    comparisons: { items: ContentItem[]; note: string };
    segment: {
      productViews: { productId: string; audience: "signed-in" | "anonymous"; views: number }[];
      available: boolean;
      note: string;
    };
  };
};
export type PlusReport = { visual: Visual; profileViews: number; projectViews: number; note?: string };
export type ProReport = { visual: Visual; note?: string; rows?: unknown[] };
export type FreeBasicSummary = {
  basicOnly: boolean;
  totals: {
    profileViews: number;
    projectViews: number;
    productViews: number;
    courseViews: number;
    storefrontViews: number;
    totalViews: number;
    downloads: number;
    enrollments: number;
    followers: number;
    publishedProjects: number;
    publishedProducts: number;
    publishedCourses: number;
  };
  note: string;
};
export type Tab =
  | "overview"
  | "audience"
  | "content"
  | "marketplace"
  | "recruitment"
  | "learning"
  | "advanced";

export const tabs: { id: Tab; title: string; pro?: boolean }[] = [
  { id: "overview", title: "Overview" },
  { id: "audience", title: "Audience" },
  { id: "content", title: "Content" },
  { id: "marketplace", title: "Marketplace" },
  { id: "recruitment", title: "Recruitment", pro: true },
  { id: "learning", title: "Learning", pro: true },
  { id: "advanced", title: "Advanced Insights", pro: true }
];

export const dateText = (date: Date) => date.toISOString().slice(0, 10);
export const today = () => dateText(new Date());
export const defaultFrom = () => dateText(new Date(Date.now() - 29 * 86400000));
export const number = (value: number | null | undefined) =>
  value === null || value === undefined ? "Unavailable" : value.toLocaleString();
export const hasRecorded = (values: (number | null | undefined)[]) =>
  values.some(value => typeof value === "number" && value > 0);
export const tooltipText = (value: string) =>
  value.replace(
    /[&<>"']/g,
    char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!
  );

export const axis = {
  axisLabel: { color: "#5c6b66" },
  axisLine: { lineStyle: { color: "#c9d5d0" } },
  splitLine: { lineStyle: { color: "#e8eeeb" } }
};

export const palette = ["#d4a200", "#3b82f6", "#16a34a", "#7c3aed", "#ea580c", "#64748b"];

export const tooltip = {
  trigger: "axis" as const,
  valueFormatter: (value: unknown) =>
    value === null || value === undefined ? "Unavailable" : Number(value).toLocaleString()
};

export const audienceMeasures = [
  { key: "profileViews", label: "Profile views" },
  { key: "projectViews", label: "Project views" },
  { key: "storefrontViews", label: "Storefront views" },
  { key: "productViews", label: "Product views" },
  { key: "courseViews", label: "Course views" }
] as const;

export const lineOption = (
  labels: string[],
  series: { name: string; values: (number | null)[]; area?: boolean }[],
  currency = false
) => ({
  color: palette,
  tooltip: {
    trigger: "axis",
    valueFormatter: (value: unknown) =>
      value === null || value === undefined
        ? "Unavailable"
        : currency
          ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
              Number(value)
            )
          : number(Number(value))
  },
  legend: { bottom: 0, type: "scroll" },
  grid: { top: 20, right: 20, bottom: 55, left: currency ? 75 : 55 },
  xAxis: { type: "category", data: labels, ...axis },
  yAxis: { type: "value", min: 0, name: currency ? "USD" : "Recorded", ...axis },
  series: series.map(row => ({
    name: row.name,
    type: "line",
    data: row.values,
    smooth: false,
    showSymbol: labels.length < 15,
    areaStyle: row.area ? { opacity: 0.12 } : undefined,
    connectNulls: false
  }))
});

export const barOption = (
  labels: string[],
  series: { name: string; values: (number | null)[] }[],
  horizontal = false,
  stacked = false
) => ({
  color: palette,
  tooltip,
  legend: { bottom: 0, type: "scroll" },
  grid: {
    top: 22,
    right: horizontal ? 45 : 20,
    bottom: horizontal ? 55 : 85,
    left: horizontal ? 125 : 55,
    containLabel: true
  },
  xAxis: horizontal
    ? { type: "value", min: 0, ...axis }
    : {
        type: "category",
        data: labels,
        ...axis,
        axisLabel: { rotate: labels.length > 5 ? 30 : 0, color: "#5c6b66" }
      },
  yAxis: horizontal
    ? { type: "category", data: labels, ...axis }
    : { type: "value", min: 0, ...axis },
  series: series.map(row => ({
    name: row.name,
    type: "bar",
    stack: stacked ? "total" : undefined,
    data: row.values,
    barMaxWidth: 42
  }))
});

export const sectionEmpty = (message: string) => (
  <p className="creator-analytics-empty">{message}</p>
);

export const contentKind = (item: ContentItem) =>
  item.kind === "product"
    ? MARKET_CATEGORIES.find(row => row.value === item.category)?.label || "Marketplace Product"
    : item.kind === "course"
      ? "Course"
      : item.kind === "resource"
        ? "Learning Material"
        : "Project";

export function ChartCard({ children }: { children: ReactNode }) {
  return <div className="creator-analytics-card">{children}</div>;
}
