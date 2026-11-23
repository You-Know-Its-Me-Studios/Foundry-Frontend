import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from "react";
import { usePageResource } from "../app/usePageResource";
import { useSessionSelection } from "../app/useSessionSelection";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GridFour as LayoutGrid,
  ArrowsOut as Maximize2,
  ArrowsIn as Minimize2,
  Plus,
  ArrowClockwise as RotateCw,
  Trash as Trash2,
  DownloadSimple as Download,
  Pencil,
  PushPin as Pin,
  PushPinSlash as PinOff,
  DotsThree
} from "@phosphor-icons/react";
import { tool, useMembership, UpgradeLink } from "../components/MembershipTools";
import { Confirm, ErrorBox } from "../components/ui";
import { CustomReportBuilder } from "./CustomReportBuilder";
import { ReportChart } from "./custom-report-chart";
import type {
  ChartConfig,
  DashboardLayout,
  PreviewResult,
  SavedReport
} from "./custom-report-types";
import { SectionLoader } from "../components/loading/Loaders";
import "./charts-graphs-tab.css";

type Range = { from: string; to: string; interval: "day" | "week" | "month" };
type LayoutItem = DashboardLayout["layout"][number];
type LibrarySnapshot = { reports: SavedReport[]; dashboard: DashboardLayout };
const noReports: SavedReport[] = [];
const noLayout: LayoutItem[] = [];
const issue = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause : new Error(fallback);
const csvCell = (value: unknown) => {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

function saveCsv(report: SavedReport, result: PreviewResult) {
  const previous = result.comparison;
  const headers = [
    report.config.dimension,
    ...result.series.map(row => row.label),
    ...(previous
      ? ["Previous period", ...previous.series.map(row => `${row.label} (previous)`)]
      : [])
  ];
  const length = Math.max(result.categories.length, previous?.categories.length || 0);
  const rows = Array.from({ length }, (_, index) => [
    result.categories[index] || "",
    ...result.series.map(row => row.values[index] ?? ""),
    ...(previous
      ? [previous.categories[index] || "", ...previous.series.map(row => row.values[index] ?? "")]
      : [])
  ]);
  const csv = [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${
    report.name
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "-")
      .slice(0, 70) || "foundry-report"
  }.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SavedChart({
  report,
  item,
  pageRange,
  usePageRange,
  canExportData,
  busy,
  position,
  total,
  onEdit,
  onRemove,
  onResize,
  onHeight,
  onMove
}: {
  report: SavedReport;
  item: LayoutItem;
  pageRange: Range;
  usePageRange: boolean;
  canExportData: boolean;
  busy: boolean;
  position: number;
  total: number;
  onEdit: () => void;
  onRemove: () => void;
  onResize: () => void;
  onHeight: () => void;
  onMove: (delta: number) => void;
}) {
  const config = useMemo<ChartConfig>(
    () =>
      usePageRange
        ? { ...report.config, from: pageRange.from, to: pageRange.to, interval: pageRange.interval }
        : report.config,
    [report.config, pageRange.from, pageRange.to, pageRange.interval, usePageRange]
  );
  // The existing account-scoped cache retains results across tabs and prevents
  // an earlier range or account's response from replacing the current chart.
  const chart = usePageResource<PreviewResult>(
    `custom-report-preview:${report.id}:${JSON.stringify(config)}`,
    () => tool<PreviewResult>("/custom-reports/preview", "POST", { config })
  );
  const { data: result, loading, refreshing, error } = chart;
  const height =
    item.width === "full"
      ? item.height === "large"
        ? 570
        : 440
      : item.height === "large"
        ? 460
        : 340;
  const containsValues =
    !!result &&
    (result.series.some(series => series.values.some(value => value !== null)) ||
      !!result.comparison?.series.some(series => series.values.some(value => value !== null)));
  return (
    <article className={`charts-dashboard-card charts-dashboard-card--${item.width}`}>
      <header className="charts-dashboard-card-head">
        <div className="charts-dashboard-card-title">
          <span className="charts-dashboard-card-kicker">
            {report.config.dataset.replaceAll("-", " ")}
          </span>
          <h3>{report.name}</h3>
          {report.description && <p>{report.description}</p>}
        </div>
        <div className="charts-dashboard-card-controls" aria-label={`${report.name} controls`}>
          <button
            type="button"
            className="charts-icon-button"
            title="Edit report"
            aria-label={`Edit ${report.name}`}
            onClick={onEdit}
          >
            <Pencil size={17} />
          </button>
          <button
            type="button"
            className="charts-icon-button"
            title="Refresh chart"
            aria-label={`Refresh ${report.name}`}
            disabled={loading || refreshing}
            onClick={() => void chart.refresh()}
          >
            <RotateCw size={17} />
          </button>
          <ChartCardMenu label={`More actions for ${report.name}`}>
            <button type="button" disabled={busy} onClick={onResize}>
              {item.width === "full" ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              {item.width === "full" ? "Make Half Width" : "Make Full Width"}
            </button>
            <button type="button" disabled={busy} onClick={onHeight}>
              <LayoutGrid size={16} />
              {item.height === "large" ? "Standard Height" : "Taller Chart"}
            </button>
            <button type="button" disabled={busy || position === 0} onClick={() => onMove(-1)}>
              <ArrowUp size={16} />
              Move Earlier
            </button>
            <button
              type="button"
              disabled={busy || position === total - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown size={16} />
              Move Later
            </button>
            <button type="button" disabled={busy} onClick={onRemove}>
              <PinOff size={16} />
              Remove from Dashboard
            </button>
          </ChartCardMenu>
        </div>
      </header>
      <div
        className="charts-dashboard-chart-body"
        style={{ minHeight: height + 49 }}
        aria-busy={refreshing || undefined}
      >
        {error && <ErrorBox error={error} retry={() => void chart.refresh()} />}
        {loading && !result && (
          <SectionLoader className="charts-dashboard-chart-state" label="Loading recorded data…" />
        )}
        {result && !containsValues && (
          <div className="charts-dashboard-chart-state">
            <strong>No recorded results for this report</strong>
            <span>
              {result.coverage.note ||
                "Change the selected dates or report fields to inspect another period."}
            </span>
          </div>
        )}
        {result && containsValues && (
          <ReportChart
            config={config}
            preview={result}
            title={report.name}
            height={height}
            allowImageExport
            showTitle={false}
          />
        )}
      </div>
      <footer className="charts-dashboard-card-foot">
        <span>
          {refreshing && result
            ? "Updating recorded data…"
            : result?.coverage.status === "partial"
              ? result.coverage.note
              : `${config.from} to ${config.to} · ${config.interval}`}
        </span>
        {canExportData && result && containsValues && (
          <button
            type="button"
            className="charts-text-button"
            onClick={() => saveCsv(report, result)}
          >
            <Download size={15} /> Export data
          </button>
        )}
      </footer>
    </article>
  );
}

/** A small overflow menu: closes on outside press, Escape, leaving focus, or choosing an item. */
function ChartCardMenu({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node))
        ref.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <details
      ref={ref}
      className="charts-card-menu"
      onKeyDown={event => {
        if (event.key === "Escape" && ref.current?.open) {
          event.stopPropagation();
          ref.current.open = false;
          ref.current.querySelector("summary")?.focus();
        }
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
          event.currentTarget.open = false;
      }}
    >
      <summary className="charts-icon-button" aria-label={label} title="More Actions">
        <DotsThree size={18} weight="bold" aria-hidden="true" />
      </summary>
      <div
        onClick={event => {
          if ((event.target as HTMLElement).closest("button") && ref.current)
            ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
export function ChartsGraphsTab({
  inheritedRange,
  onBuildingChange
}: {
  inheritedRange: Range;
  onBuildingChange?: (building: boolean) => void;
}) {
  const membership = useMembership();
  const library = usePageResource<LibrarySnapshot>("custom-report-library", async () => {
    const [reports, dashboard] = await Promise.all([
      tool<{ items: SavedReport[] }>("/custom-reports"),
      tool<DashboardLayout>("/custom-dashboard")
    ]);
    return { reports: reports.items, dashboard };
  });
  const { data, loading, refreshing, error: loadError, refresh: reload, setData } = library;
  const reports = data?.reports || noReports;
  const layout = data?.dashboard.layout || noLayout;
  const layoutRevision = data?.dashboard.revision ?? 0;
  const setReports = useCallback(
    (next: SetStateAction<SavedReport[]>) => {
      setData(
        current =>
          current && {
            ...current,
            reports: typeof next === "function" ? next(current.reports) : next
          }
      );
    },
    [setData]
  );
  const setLayout = (next: SetStateAction<LayoutItem[]>) => {
    setData(
      current =>
        current && {
          ...current,
          dashboard: {
            ...current.dashboard,
            layout: typeof next === "function" ? next(current.dashboard.layout) : next
          }
        }
    );
  };
  const setDashboard = (dashboard: DashboardLayout) => {
    setData(current => current && { ...current, dashboard });
  };
  const [actionError, setActionError] = useState<Error>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<SavedReport>();
  const [building, setBuilding] = useState(false);
  useEffect(() => {
    onBuildingChange?.(building);
  }, [building, onBuildingChange]);
  useEffect(() => () => onBuildingChange?.(false), [onBuildingChange]);
  const [deleteId, setDeleteId] = useState<string>();
  const [usePageRange, setUsePageRange] = useSessionSelection("charts-page-range", true);
  const canExportData = !!membership.data?.features["advanced-reporting"];
  const ordered = useMemo(
    () => [...layout].sort((left, right) => left.order - right.order),
    [layout]
  );
  const byId = useMemo(() => new Map(reports.map(report => [report.id, report])), [reports]);
  const cards = ordered.filter(item => byId.has(item.reportId));
  const pinned = new Set(cards.map(item => item.reportId));
  const normal = (items: LayoutItem[]) => items.map((item, order) => ({ ...item, order }));
  const persistLayout = async (nextItems: LayoutItem[]) => {
    const old = layout;
    const next = normal(nextItems);
    setActionError(undefined);
    setBusy(true);
    setLayout(next);
    try {
      const saved = await tool<DashboardLayout>("/custom-dashboard", "PATCH", {
        layout: next,
        revision: layoutRevision
      });
      setDashboard(saved);
      setNotice("Dashboard layout saved.");
    } catch (cause) {
      setLayout(old);
      setActionError(issue(cause, "The layout could not be saved."));
    } finally {
      setBusy(false);
    }
  };
  const pin = (reportId: string) => {
    if (!pinned.has(reportId))
      void persistLayout([
        ...cards,
        { reportId, width: "full", height: "standard", order: cards.length }
      ]);
  };
  const unpin = (reportId: string) =>
    void persistLayout(cards.filter(item => item.reportId !== reportId));
  const modify = (reportId: string, change: (item: LayoutItem) => LayoutItem) =>
    void persistLayout(cards.map(item => (item.reportId === reportId ? change(item) : item)));
  const move = (reportId: string, delta: number) => {
    const next = [...cards],
      index = next.findIndex(item => item.reportId === reportId),
      target = index + delta;
    if (index < 0 || target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void persistLayout(next);
  };
  const runAction = async (work: () => Promise<void>) => {
    setBusy(true);
    setActionError(undefined);
    setNotice("");
    try {
      await work();
    } catch (cause) {
      setActionError(issue(cause, "The report could not be updated."));
    } finally {
      setBusy(false);
    }
  };
  const duplicate = (report: SavedReport) =>
    void runAction(async () => {
      const copy = await tool<SavedReport>(
        `/custom-reports/${encodeURIComponent(report.id)}/duplicate`,
        "POST"
      );
      setReports(current => [copy, ...current]);
      setNotice(`“${copy.name}” copied to your library.`);
    });
  const remove = async (reportId: string) => {
    setBusy(true);
    try {
      await tool<{ removed: boolean }>(`/custom-reports/${encodeURIComponent(reportId)}`, "DELETE");
      setReports(current => current.filter(report => report.id !== reportId));
      setLayout(current => current.filter(item => item.reportId !== reportId));
      setNotice("Report deleted.");
      try {
        const dashboard = await tool<DashboardLayout>("/custom-dashboard");
        setDashboard(dashboard);
      } catch (cause) {
        setActionError(
          issue(cause, "Report deleted. Reload the dashboard before rearranging charts.")
        );
      }
    } finally {
      setBusy(false);
    }
  };
  const saved = (report: SavedReport) => {
    const exists = reports.some(row => row.id === report.id);
    setReports(current =>
      exists ? current.map(row => (row.id === report.id ? report : row)) : [report, ...current]
    );
    setBuilding(false);
    setEditing(undefined);
    setNotice(exists ? "Report updated." : "Report saved to your library.");
    if (!exists) pin(report.id);
  };
  if (building)
    return (
      <div className="charts-graphs-tab">
        <CustomReportBuilder
          initial={editing}
          inheritedRange={inheritedRange}
          onSaved={saved}
          onCancel={() => {
            setBuilding(false);
            setEditing(undefined);
          }}
        />
      </div>
    );
  return (
    <section className="charts-graphs-tab" aria-label="Custom charts and graphs">
      <header className="charts-graphs-intro">
        <div>
          <span className="charts-graphs-eyebrow">YOUR ANALYTICS WORKSPACE</span>
          <h2>Charts &amp; Graphs</h2>
          <p>Build reports around the work and outcomes you want to track.</p>
        </div>
        <button
          type="button"
          className="button charts-graphs-create"
          disabled={!data}
          onClick={() => {
            setEditing(undefined);
            setBuilding(true);
          }}
        >
          <Plus size={18} /> Create Chart
        </button>
      </header>
      <div className="charts-graphs-toolbar">
        <label>
          <input
            type="checkbox"
            checked={usePageRange}
            onChange={event => setUsePageRange(event.target.checked)}
          />{" "}
          Use page dates and grouping for dashboard charts
        </label>
        <button
          type="button"
          className="charts-text-button"
          disabled={loading || refreshing || busy}
          onClick={() => void reload()}
        >
          <RotateCw size={16} /> {refreshing && data ? "Refreshing library…" : "Refresh library"}
        </button>
      </div>
      <ErrorBox error={actionError} />
      {notice && (
        <p className="charts-graphs-notice" role="status">
          {notice}
        </p>
      )}
      {loading && !data && (
        <SectionLoader
          className="charts-dashboard-chart-state"
          label="Loading your saved reports…"
        />
      )}
      {loadError && <ErrorBox error={loadError} retry={() => void reload()} />}
      {data && (
        <>
          <section className="charts-graphs-dashboard" aria-label="Personal chart dashboard">
            <div className="charts-graphs-section-heading">
              <div>
                <span>PERSONAL DASHBOARD</span>
                <h3>Your charts</h3>
              </div>
              <small>{cards.length} displayed</small>
            </div>
            {cards.length ? (
              <div className="charts-dashboard-grid">
                {cards.map((item, position) => {
                  const report = byId.get(item.reportId)!;
                  return (
                    <SavedChart
                      key={report.id}
                      report={report}
                      item={item}
                      position={position}
                      total={cards.length}
                      pageRange={inheritedRange}
                      usePageRange={usePageRange}
                      canExportData={canExportData}
                      busy={busy}
                      onEdit={() => {
                        setEditing(report);
                        setBuilding(true);
                      }}
                      onRemove={() => unpin(report.id)}
                      onResize={() =>
                        modify(report.id, current => ({
                          ...current,
                          width: current.width === "full" ? "half" : "full"
                        }))
                      }
                      onHeight={() =>
                        modify(report.id, current => ({
                          ...current,
                          height: current.height === "large" ? "standard" : "large"
                        }))
                      }
                      onMove={delta => move(report.id, delta)}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="charts-graphs-empty">
                <LayoutGrid size={27} />
                <h4>Your dashboard is ready for your first chart</h4>
                <p>Create a report from real Foundry data, then arrange it here.</p>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setEditing(undefined);
                    setBuilding(true);
                  }}
                >
                  Create Chart
                </button>
              </div>
            )}
          </section>
          <section className="charts-graphs-library" aria-label="Saved report library">
            <div className="charts-graphs-section-heading">
              <div>
                <span>REPORT LIBRARY</span>
                <h3>Saved reports</h3>
              </div>
              <small>{reports.length} saved</small>
            </div>
            {reports.length ? (
              <div className="charts-graphs-library-list">
                {reports.map(report => (
                  <article key={report.id} className="charts-graphs-library-row">
                    <div>
                      <h4>{report.name}</h4>
                      <p>
                        {report.description ||
                          `${report.config.dataset.replaceAll("-", " ")} · ${report.config.metrics.map(metric => metric.id).join(", ")}`}
                      </p>
                      <small>Updated {new Date(report.updatedAt).toLocaleDateString()}</small>
                    </div>
                    <div className="charts-graphs-library-actions">
                      <button
                        type="button"
                        className="charts-text-button"
                        onClick={() => {
                          setEditing(report);
                          setBuilding(true);
                        }}
                      >
                        <Pencil size={16} /> Edit
                      </button>
                      <button
                        type="button"
                        className="charts-text-button"
                        disabled={busy}
                        onClick={() => (pinned.has(report.id) ? unpin(report.id) : pin(report.id))}
                      >
                        {pinned.has(report.id) ? <PinOff size={16} /> : <Pin size={16} />}
                        {pinned.has(report.id) ? "Remove" : "Add to dashboard"}
                      </button>
                      <button
                        type="button"
                        className="charts-text-button"
                        disabled={busy}
                        onClick={() => duplicate(report)}
                      >
                        <Copy size={16} /> Duplicate
                      </button>
                      <button
                        type="button"
                        className="charts-text-button charts-text-button--danger"
                        disabled={busy}
                        onClick={() => setDeleteId(report.id)}
                      >
                        <Trash2 size={16} /> Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="charts-graphs-library-empty">
                No saved reports yet. Choose Create Chart to build one.
              </p>
            )}
          </section>
        </>
      )}
      {!canExportData && membership.data && (
        <p className="charts-graphs-pro-note">
          Detailed data export is available with Pro. <UpgradeLink feature="advanced-reporting" />
        </p>
      )}
      {deleteId && (
        <Confirm
          title="Delete saved report?"
          body={`Delete “${byId.get(deleteId)?.name || "this report"}” from your library and dashboard? This cannot be undone.`}
          confirmLabel="Delete report"
          onClose={() => setDeleteId(undefined)}
          onConfirm={() => remove(deleteId)}
        />
      )}
    </section>
  );
}
