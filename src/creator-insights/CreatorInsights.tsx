import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { DataState, recordPath } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";
import { tool, UpgradeLink, useMembership } from "../components/MembershipTools";
import { MARKET_CATEGORIES } from "../domain/marketplace";
import { useTask } from "../app/state";
import { AnalyticsChart } from "./InsightsChart";
import { MetricCard, MetricChartDataProvider } from "./MetricCard";
import { MetricCardProvider } from "./MetricPreferences";
import { SectionLoader } from "../components/loading/Loaders";
import { OwnVisitsSwitch } from "./OwnVisitsSwitch";
import "./creator-insights.css";

type Interval = "day" | "week" | "month";
type Measure = {
  status: "recorded" | "partial" | "unavailable";
  since: string | null;
  definition: string;
};
type AudienceRow = {
  bucket: string;
  profileViews: number | null;
  projectViews: number | null;
  storefrontViews: number | null;
  courseViews: number | null;
  productViews: number | null;
  uniqueVisitors: number | null;
  productUniqueVisitors: number | null;
};
type AudienceTotals = Omit<AudienceRow, "bucket">;
type ContentItem = {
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
type Funnel = {
  id: string;
  label: string;
  steps: { key: string; label: string; count: number | null }[];
  note?: string;
};
type MarketRow = {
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
type MarketTotals = Omit<MarketRow, "bucket">;
type Visual = {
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
const Metric = MetricCard;
type PlusReport = { visual: Visual; profileViews: number; projectViews: number; note?: string };
type ProReport = { visual: Visual; note?: string; rows?: unknown[] };
type FreeBasicSummary = {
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
type Tab =
  | "overview"
  | "audience"
  | "content"
  | "marketplace"
  | "recruitment"
  | "learning"
  | "advanced"
  | "charts";
const ChartsGraphsTab = lazy(() =>
  import("./ChartsGraphsTab").then(module => ({ default: module.ChartsGraphsTab }))
);
const tabs: { id: Tab; title: string; pro?: boolean }[] = [
  { id: "overview", title: "Overview" },
  { id: "audience", title: "Audience" },
  { id: "content", title: "Content" },
  { id: "marketplace", title: "Marketplace" },
  { id: "recruitment", title: "Recruitment", pro: true },
  { id: "learning", title: "Learning", pro: true },
  { id: "advanced", title: "Advanced Insights", pro: true },
  { id: "charts", title: "Charts & Graphs" }
];
const dateText = (date: Date) => date.toISOString().slice(0, 10);
const today = () => dateText(new Date());
const defaultFrom = () => dateText(new Date(Date.now() - 29 * 86400000));
const number = (value: number | null | undefined) =>
  value === null || value === undefined ? "Unavailable" : value.toLocaleString();
const hasRecorded = (values: (number | null | undefined)[]) =>
  values.some(value => typeof value === "number" && value > 0);
const tooltipText = (value: string) =>
  value.replace(
    /[&<>"']/g,
    char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!
  );
const axis = {
  axisLabel: { color: "#5c6b66" },
  axisLine: { lineStyle: { color: "#c9d5d0" } },
  splitLine: { lineStyle: { color: "#e8eeeb" } }
};
const palette = ["#b5472e", "#2b746a", "#7462a1", "#ad812e", "#4779aa", "#6b8a55"];
const tooltip = {
  trigger: "axis" as const,
  valueFormatter: (value: unknown) =>
    value === null || value === undefined ? "Unavailable" : Number(value).toLocaleString()
};
const audienceMeasures = [
  { key: "profileViews", label: "Profile views" },
  { key: "projectViews", label: "Project views" },
  { key: "storefrontViews", label: "Storefront views" },
  { key: "productViews", label: "Product views" },
  { key: "courseViews", label: "Course views" }
] as const;
const lineOption = (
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
const barOption = (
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
const sectionEmpty = (message: string) => <p className="creator-analytics-empty">{message}</p>;
const contentKind = (item: ContentItem) =>
  item.kind === "product"
    ? MARKET_CATEGORIES.find(row => row.value === item.category)?.label || "Marketplace Product"
    : item.kind === "course"
      ? "Course"
      : item.kind === "resource"
        ? "Learning Material"
        : "Project";

function ChartCard({ children }: { children: ReactNode }) {
  return <div className="creator-analytics-card">{children}</div>;
}

/** `actionsTarget` is the page heading's actions slot, where Refresh and Export sit. */
export function CreatorAnalytics({ actionsTarget }: { actionsTarget?: HTMLElement | null }) {
  const [params, setParams] = useSearchParams();
  // While the custom report builder is open it has its own range and actions, so the page's are hidden.
  const [building, setBuilding] = useState(false);
  // The report builder has its own actions; the page heading's slot is hidden while it is open.
  useEffect(() => {
    if (!actionsTarget) return;
    actionsTarget.hidden = building && params.get("tab") === "charts";
    return () => {
      actionsTarget.hidden = false;
    };
  }, [actionsTarget, building, params]);
  const membership = useMembership();
  const membershipPending = Boolean(membership.loading && !membership.data);
  const isFreeBasicOnly = membership.data?.features["basic-analytics"] === false;
  const isPro = !!membership.data?.features["advanced-reporting"];
  const tabValue = params.get("tab");
  const activeTab = tabs.find(tab => tab.id === tabValue)?.id || "overview";
  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = tabsRef.current;
    if (!strip) return;
    const reveal = () => {
      const selected = strip.querySelector<HTMLElement>('[aria-current="page"]');
      if (!selected) return;
      const bounds = strip.getBoundingClientRect(),
        tab = selected.getBoundingClientRect();
      // Only scroll the tab strip. Switching sections must not move the page.
      if (tab.left < bounds.left) strip.scrollLeft += tab.left - bounds.left;
      else if (tab.right > bounds.right) strip.scrollLeft += tab.right - bounds.right;
    };
    reveal();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(reveal);
    observer?.observe(strip);
    return () => observer?.disconnect();
  }, [activeTab]);
  const from = params.get("from") || defaultFrom(),
    to = params.get("to") || today();
  const interval = (["day", "week", "month"] as string[]).includes(params.get("interval") || "")
    ? (params.get("interval") as Interval)
    : "day";
  const [draftFrom, setDraftFrom] = useState(from),
    [draftTo, setDraftTo] = useState(to),
    [validation, setValidation] = useState("");
  useEffect(() => {
    setDraftFrom(from);
    setDraftTo(to);
  }, [from, to]);
  const query = new URLSearchParams({ from, to, interval }).toString();
  const visualQuery = `${query}&view=visual`;
  const basicSummary = useExpansion(
    "creator-analytics-free-basic-summary",
    () => tool<FreeBasicSummary>("/basic-summary"),
    { enabled: isFreeBasicOnly }
  );
  const plus = useExpansion(
    `creator-analytics-plus:${query}`,
    () => tool<PlusReport>(`/basic-analytics?${visualQuery}`),
    { enabled: !membershipPending && !isFreeBasicOnly }
  );
  const needsPro = tabs.find(tab => tab.id === activeTab)?.pro === true;
  const pro = useExpansion(
    `creator-analytics-pro:${query}`,
    () => tool<ProReport>(`/reports?${visualQuery}`),
    { enabled: !membershipPending && !isFreeBasicOnly && isPro && needsPro }
  );
  const task = useTask();
  const setTab = (tab: Tab) => {
    const next = new URLSearchParams(params);
    next.set("tab", tab);
    setParams(next, { preventScrollReset: true });
  };
  const applyRange = (event: FormEvent) => {
    event.preventDefault();
    const first = new Date(`${draftFrom}T00:00:00Z`),
      last = new Date(`${draftTo}T00:00:00Z`);
    if (
      !Number.isFinite(first.getTime()) ||
      !Number.isFinite(last.getTime()) ||
      dateText(first) !== draftFrom ||
      dateText(last) !== draftTo ||
      first > last ||
      last > new Date() ||
      last.getTime() - first.getTime() > 365 * 86400000
    ) {
      setValidation("Pick a date range of up to 366 days ending today or earlier, with the start date before the end date.");
      return;
    }
    setValidation("");
    const next = new URLSearchParams(params);
    next.set("from", draftFrom);
    next.set("to", draftTo);
    setParams(next);
  };
  const exportCsv = () =>
    void task.run(async () => {
      const result = await tool<{ csv: string }>(`/report-export?${query}`);
      const url = URL.createObjectURL(new Blob([result.csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "foundry-report.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  const visual = needsPro ? pro.data?.visual : plus.data?.visual;
  const state = needsPro ? pro : plus;
  if (membershipPending) {
    return (
      <section className="creator-analytics">
        <SectionLoader label="Loading creator analytics…" />
      </section>
    );
  }
  if (isFreeBasicOnly) {
    const actions = (
      <div className="creator-analytics-actions">
        <button
          type="button"
          className="button subtle small"
          disabled={basicSummary.refreshing}
          onClick={() => void basicSummary.refresh()}
        >
          Refresh
        </button>
      </div>
    );
    const totals = basicSummary.data?.totals;
    return (
      <section className="creator-analytics">
        {actionsTarget ? createPortal(actions, actionsTarget) : actions}
        <OwnVisitsSwitch />
        <DataState
          loading={basicSummary.loading}
          hasData={!!totals}
          error={basicSummary.error}
          retry={() => void basicSummary.refresh()}
          loadingLabel="Loading your analytics summary…"
        >
          {totals && (
            <div className="creator-analytics-body">
              <div className="creator-analytics-metrics">
                <article className="creator-analytics-basic-card">
                  <span>Total Views</span>
                  <strong>{number(totals.totalViews)}</strong>
                  <small>Across your profile, projects, store, and courses</small>
                </article>
                <article className="creator-analytics-basic-card">
                  <span>Profile Views</span>
                  <strong>{number(totals.profileViews)}</strong>
                  <small>Visits to your public creator profile</small>
                </article>
                <article className="creator-analytics-basic-card">
                  <span>Project Views</span>
                  <strong>{number(totals.projectViews)}</strong>
                  <small>
                    {totals.publishedProjects}{" "}
                    {totals.publishedProjects === 1 ? "published project" : "published projects"}
                  </small>
                </article>
                <article className="creator-analytics-basic-card">
                  <span>Store &amp; Product Views</span>
                  <strong>{number(totals.productViews + totals.storefrontViews)}</strong>
                  <small>
                    {totals.publishedProducts}{" "}
                    {totals.publishedProducts === 1 ? "published product" : "published products"}
                  </small>
                </article>
                <article className="creator-analytics-basic-card">
                  <span>Downloads</span>
                  <strong>{number(totals.downloads)}</strong>
                  <small>Marketplace and free asset downloads</small>
                </article>
                <article className="creator-analytics-basic-card">
                  <span>Followers</span>
                  <strong>{number(totals.followers)}</strong>
                  <small>
                    {totals.enrollments > 0
                      ? `${number(totals.enrollments)} course ${totals.enrollments === 1 ? "enrollment" : "enrollments"}`
                      : `${totals.publishedCourses} published ${totals.publishedCourses === 1 ? "course" : "courses"}`}
                  </small>
                </article>
              </div>
              {basicSummary.data?.note && (
                <p className="small muted" style={{ margin: 0 }}>
                  {basicSummary.data.note}
                </p>
              )}
              <section className="creator-analytics-lock">
                <h3>Unlock Daily Trends, Funnels, Attribution &amp; CSV Exports</h3>
                <p className="small muted">
                  Your Free account includes aggregate views, downloads, and follower totals above.
                  Upgrade to inspect date-range charts, traffic sources, conversion funnels, and
                  exportable reports.
                </p>
                <UpgradeLink feature="basic-analytics" />
              </section>
            </div>
          )}
        </DataState>
      </section>
    );
  }
  return (
    <MetricCardProvider>
      <section className="creator-analytics">
        {(() => {
          const actions = !(building && activeTab === "charts") && (
            <div className="creator-analytics-actions">
              <button
                type="button"
                className="button subtle small"
                disabled={state.refreshing}
                onClick={() => void state.refresh()}
              >
                Refresh
              </button>
              {isPro && (
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending}
                  onClick={exportCsv}
                >
                  Export CSV
                </button>
              )}
            </div>
          );
          return actionsTarget ? createPortal(actions, actionsTarget) : actions;
        })()}
        <form
          className="creator-analytics-filters"
          onSubmit={applyRange}
          hidden={(building && activeTab === "charts") || undefined}
        >
          <label>
            From{" "}
            <input
              type="date"
              value={draftFrom}
              max={draftTo}
              onChange={event => setDraftFrom(event.target.value)}
              required
            />
          </label>
          <label>
            Through{" "}
            <input
              type="date"
              value={draftTo}
              min={draftFrom}
              max={today()}
              onChange={event => setDraftTo(event.target.value)}
              required
            />
          </label>
          <label>
            Group by{" "}
            <select
              value={interval}
              onChange={event => {
                const next = new URLSearchParams(params);
                next.set("interval", event.target.value);
                setParams(next);
              }}
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </select>
          </label>
          <button className="button subtle" type="submit">
            Apply dates
          </button>
        </form>
        <OwnVisitsSwitch />
        {validation && (
          <p role="alert" className="creator-analytics-error">
            {validation}
          </p>
        )}
        <ErrorBox error={task.error} />
        <nav
          className="creator-analytics-tabs"
          aria-label="Analytics sections"
          aria-busy={(plus.loading && !plus.data) || undefined}
          inert={(plus.loading && !plus.data) || undefined}
          hidden={(building && activeTab === "charts") || undefined}
          ref={tabsRef}
        >
          {tabs
            .filter(
              tab =>
                tab.id === activeTab ||
                !["recruitment", "learning"].includes(tab.id) ||
                !plus.data ||
                plus.data.visual.content.items.some(item =>
                  tab.id === "recruitment" ? item.kind === "project" : item.kind === "course"
                )
            )
            .map(tab => (
              <button
                type="button"
                key={tab.id}
                className={activeTab === tab.id ? "active" : ""}
                aria-current={activeTab === tab.id ? "page" : undefined}
                onClick={() => setTab(tab.id)}
              >
                {tab.title}
                {tab.pro && !isPro ? <small>Creator</small> : null}
              </button>
            ))}
        </nav>
        {activeTab === "charts" ? (
          <Suspense fallback={<SectionLoader label="Loading your chart workspace…" />}>
            <ChartsGraphsTab
              inheritedRange={{ from, to, interval }}
              onBuildingChange={setBuilding}
            />
          </Suspense>
        ) : needsPro && !isPro ? (
          <section className="creator-analytics-lock">
            <h3>{tabs.find(tab => tab.id === activeTab)?.title} is included with Creator and Studio</h3>
            <UpgradeLink feature="advanced-reporting" />
          </section>
        ) : (
          <DataState
            loading={state.loading}
            hasData={!!state.data}
            error={state.error}
            retry={() => void state.refresh()}
            loadingLabel="Loading creator analytics…"
          >
            {visual && <AnalyticsContent tab={activeTab} visual={visual} />}
          </DataState>
        )}
      </section>
    </MetricCardProvider>
  );
}

function AnalyticsContent({ tab, visual }: { tab: Tab; visual: Visual }) {
  const audience = visual.audience;
  return (
    <MetricChartDataProvider
      categories={visual.metricCardCharts || {}}
      audienceBuckets={visual.audience.trend.map(row => row.bucket)}
      marketBuckets={visual.marketplace.trend.map(row => row.bucket)}
      interval={visual.interval}
      since={{
        "overview:product-views": visual.coverage.measures.productViews?.since || null,
        "audience:unique-visitors": visual.coverage.measures.productUniqueVisitors?.since || null,
        "audience:storefront-views": visual.coverage.measures.storefrontViews?.since || null
      }}
    >
      <div className="creator-analytics-body">
        <div className="creator-analytics-period">
          {visual.period.from.slice(0, 10)} to{" "}
          {new Date(Date.parse(visual.period.to) - 1).toISOString().slice(0, 10)} · Compared with
          previous period
        </div>
        {tab === "overview" && (
          <>
            <div className="creator-analytics-metrics">
              <Metric
                id="overview:profile-views"
                label="Profile views"
                current={audience.current.profileViews}
                previous={audience.previous.profileViews}
                trend={audience.trend.map(row => row.profileViews)}
              />
              <Metric
                id="overview:project-views"
                label="Project views"
                current={audience.current.projectViews}
                previous={audience.previous.projectViews}
                trend={audience.trend.map(row => row.projectViews)}
              />
              <Metric
                id="overview:product-views"
                label="Product views"
                current={audience.current.productViews}
                previous={audience.previous.productViews}
                trend={audience.trend.map(row => row.productViews)}
              />
              <Metric
                id="overview:paid-orders"
                label="Paid orders"
                current={visual.marketplace.current.orders}
                previous={visual.marketplace.previous.orders}
                trend={visual.marketplace.trend.map(row => row.orders)}
              />
              <Metric
                id="overview:gross-sales"
                label="Gross product sales"
                current={visual.marketplace.current.grossCents}
                previous={visual.marketplace.previous.grossCents}
                trend={visual.marketplace.trend.map(row => row.grossCents)}
                currency
              />
            </div>
            <AudienceTrend visual={visual} />
          </>
        )}
        {tab === "audience" && <AudienceSection visual={visual} />}
        {tab === "content" && <ContentSection visual={visual} />}
        {tab === "marketplace" && <MarketplaceSection visual={visual} />}
        {tab === "recruitment" && visual.advanced && <RecruitmentSection visual={visual} />}
        {tab === "learning" && visual.advanced && <LearningSection visual={visual} />}
        {tab === "advanced" && visual.advanced && <AdvancedSection visual={visual} />}
      </div>
    </MetricChartDataProvider>
  );
}

function AudienceTrend({ visual }: { visual: Visual }) {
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
function AudienceSection({ visual }: { visual: Visual }) {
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
function AudienceComparison({ visual }: { visual: Visual }) {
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
function contentPath(item: ContentItem) {
  if (item.kind === "project") return `/projects/${item.id}`;
  if (item.kind === "course") return `/learning/courses/${item.id}`;
  if (item.kind === "resource") return recordPath("resources", item.id);
  return `/marketplace/products/${item.id}`;
}
function ContentSection({ visual }: { visual: Visual }) {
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
                        {value === null || value === undefined ? "—" : `${number(value)} ${label}`}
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
function FunnelSection({ visual }: { visual: Visual }) {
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
function MarketplaceSection({ visual }: { visual: Visual }) {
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

function RecruitmentSection({ visual }: { visual: Visual }) {
  const navigate = useNavigate();
  const data = visual.advanced!.recruitment;
  const projects = data.projects;
  return (
    <>
      <h3>Recruitment outcomes</h3>
      {projects.length ? (
        <>
          <ChartCard>
            <AnalyticsChart
              title="Recruitment outcomes by project"
              description="Views, applications, offers, and acceptances. Select a project bar to manage it."
              height={Math.max(290, projects.length * 44)}
              option={barOption(
                projects.map(row => row.title),
                [
                  { name: "Views", values: projects.map(row => row.views) },
                  { name: "Applications", values: projects.map(row => row.bids) },
                  { name: "Offers", values: projects.map(row => row.offers) },
                  { name: "Acceptances", values: projects.map(row => row.acceptances) }
                ],
                true
              )}
              onSelect={(name, index) => {
                const row =
                  index !== undefined
                    ? projects[index]
                    : projects.find(project => project.title === name);
                if (row) navigate(`/manage/${row.id}`);
              }}
            />
          </ChartCard>
          <div className="creator-analytics-detail-grid">
            {projects.map(row => (
              <ChartCard key={row.id}>
                <h4>
                  <Link to={`/manage/${row.id}`}>{row.title}</Link>
                </h4>
                <div className="creator-analytics-flow">
                  <span>{number(row.views)} views</span>
                  <span>{number(row.bids)} applications</span>
                  <span>{number(row.offers)} offers</span>
                  <span>{number(row.acceptances)} accepted</span>
                </div>
                {row.medianResponseHours !== null && (
                  <p className="small muted">
                    Median response: {row.medianResponseHours.toFixed(1)} hours
                  </p>
                )}
              </ChartCard>
            ))}
          </div>
        </>
      ) : (
        sectionEmpty("No recruiting activity in this period.")
      )}
    </>
  );
}
function LearningSection({ visual }: { visual: Visual }) {
  const data = visual.advanced!.learning;
  const courses = data.courses;
  const [selected, setSelected] = useState(courses[0]?.id || "");
  const course = courses.find(row => row.id === selected) || courses[0];
  const versions = (data.versionComparisons || [])
    .filter(row => row.courseId === course?.id)
    .sort((a, b) => a.version - b.version);
  return (
    <>
      <h3>Learning outcomes</h3>
      {data.returningLearners !== undefined && (
        <div className="creator-analytics-metrics">
          <Metric
            id="learning:returning-learners"
            label="Returning learners"
            current={data.returningLearners}
          />
        </div>
      )}
      {courses.length ? (
        <>
          <ChartCard>
            <AnalyticsChart
              title="Course outcomes"
              description="Enrollment and completion counts by course."
              option={barOption(
                courses.map(row => row.title),
                [
                  { name: "Enrollments", values: courses.map(row => row.enrollments) },
                  { name: "Completions", values: courses.map(row => row.completions) }
                ]
              )}
            />
            <div className="creator-analytics-linkrow">
              {courses.map(row => (
                <Link key={row.id} to={`/learning/courses/${row.id}`}>
                  {row.title}
                </Link>
              ))}
            </div>
          </ChartCard>
          <ChartCard>
            <div className="creator-analytics-heading">
              <h3>Course detail</h3>
              <label>
                Course{" "}
                <select value={course.id} onChange={event => setSelected(event.target.value)}>
                  {courses.map(row => (
                    <option key={row.id} value={row.id}>
                      {row.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="creator-analytics-metrics">
              <Metric id="learning:enrollments" label="Enrollments" current={course.enrollments} />
              <Metric id="learning:completions" label="Completions" current={course.completions} />
              <Metric
                id="learning:current-version"
                label="Current version"
                current={course.version}
              />
            </div>
            {course.lessons.length ? (
              <AnalyticsChart
                title="Lesson progression"
                description="Lesson completions in course order."
                height={Math.max(270, course.lessons.length * 38)}
                option={barOption(
                  course.lessons.map(row => row.title),
                  [
                    { name: "Completed", values: course.lessons.map(row => row.completed) },
                    { name: "Started", values: course.lessons.map(row => row.started) }
                  ],
                  true
                )}
              />
            ) : (
              sectionEmpty("No lesson progress for this course yet.")
            )}
            {course.tests.length && hasRecorded(course.tests.map(test => test.attempts)) ? (
              <AnalyticsChart
                title="Test outcomes"
                description="Submitted attempts and pass counts by assessment."
                height={Math.max(270, course.tests.length * 42)}
                option={barOption(
                  course.tests.map((test, index) => test.title || `Assessment ${index + 1}`),
                  [
                    { name: "Passed", values: course.tests.map(test => test.passed) },
                    {
                      name: "Did not pass",
                      values: course.tests.map(test => Math.max(0, test.attempts - test.passed))
                    }
                  ],
                  true,
                  true
                )}
              />
            ) : (
              <p className="small muted">No test attempts yet.</p>
            )}
            {versions.length > 1 &&
            hasRecorded(versions.flatMap(row => [row.enrollments, row.completions])) ? (
              <AnalyticsChart
                title="Course versions"
                description="Enrollments and completions in this range by course version. Learners may appear under different versions."
                option={barOption(
                  versions.map(row => `Version ${row.version}`),
                  [
                    { name: "Enrollments", values: versions.map(row => row.enrollments) },
                    { name: "Completions", values: versions.map(row => row.completions) }
                  ]
                )}
              />
            ) : (
              <p className="small muted">
                {versions.length > 1
                  ? "No version activity in this date range."
                  : "Publish another course version to compare version activity."}
              </p>
            )}
          </ChartCard>
        </>
      ) : (
        sectionEmpty("No course activity in this date range.")
      )}
    </>
  );
}
function AdvancedSection({ visual }: { visual: Visual }) {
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
