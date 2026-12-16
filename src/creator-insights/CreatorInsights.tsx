import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";
import { tool, UpgradeLink, useMembership } from "../components/MembershipTools";
import { useTask } from "../app/state";
import { MetricCard as Metric, MetricChartDataProvider } from "./MetricCard";
import { MetricCardProvider } from "./MetricPreferences";
import { SectionLoader } from "../components/loading/Loaders";
import { OwnVisitsSwitch } from "./OwnVisitsSwitch";
import {
  dateText,
  defaultFrom,
  number,
  tabs,
  today,
  type FreeBasicSummary,
  type Interval,
  type PlusReport,
  type ProReport,
  type Tab,
  type Visual
} from "./sections/shared";
import { AudienceSection, AudienceTrend } from "./sections/AudienceSections";
import { ContentSection } from "./sections/ContentAndFunnelSections";
import { MarketplaceSection } from "./sections/MarketplaceSection";
import { LearningSection, RecruitmentSection } from "./sections/RecruitmentAndLearningSections";
import { AdvancedSection } from "./sections/AdvancedSection";
import "./creator-insights.css";

/** `actionsTarget` is the page heading's actions slot, where Refresh and Export sit. */
export function CreatorAnalytics({ actionsTarget }: { actionsTarget?: HTMLElement | null }) {
  const [params, setParams] = useSearchParams();
  const membership = useMembership();
  const membershipPending = Boolean(membership.loading || (!membership.data && !membership.error));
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
                <h3>Unlock 366-Day Trends, Funnels &amp; Bookkeeping CSVs</h3>
                <p className="small muted">
                  Your Free account includes basic aggregate views, downloads, and follower totals
                  above. Add Creator Suite or Live Suite ($15/mo), or Foundry Complete ($39/mo),
                  for 366-day date-range charts, conversion funnels, and tax/bookkeeping CSV exports.
                </p>
                <UpgradeLink feature="advanced-reporting" />
              </section>
            </div>
          )}
        </DataState>
      </section>
    );
  }
  return (
    <MetricCardProvider enabled={isPro}>
      <section className="creator-analytics">
        {(() => {
          const actions = (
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
                {tab.pro && !isPro ? <small>Suite</small> : null}
              </button>
            ))}
        </nav>
        {needsPro && !isPro ? (
          <section className="creator-analytics-lock">
            <h3>{tabs.find(tab => tab.id === activeTab)?.title} is included with Creator Suite, Live Suite, or Foundry Complete</h3>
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
