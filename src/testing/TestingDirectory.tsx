import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Bell, Check, Clock, Eye, MagnifyingGlass, Plus } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, Empty, ErrorBox } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { isRequestCancelled } from "../services/connection";
import {
  RECORDING_REQUIREMENT_LABELS,
  TARGET_KIND_LABELS,
  formatCents,
  formatCountdown,
  formatCreatorReliability,
  formatTargetBadge,
  testingApi,
  type MinTesterTier,
  type PublicTestRequestCard,
  type TestTargetKind,
  type TestingAlertPrefs,
  type TestingDirectoryFilter,
  type TestingDirectorySort,
  type TesterTier
} from "../services/testing";
import { MinTierBadge, TierBadge } from "./shared";
import "./testing.css";

const FILTER_OPTIONS: Array<{ id: TestingDirectoryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "paid", label: "Paid Bounties" },
  { id: "free", label: "Free Community" },
  { id: "glint", label: "Glint Builds" },
  { id: "web", label: "Web Apps" },
  { id: "mobile", label: "Mobile (APK/TestFlight)" },
  { id: "desktop", label: "Desktop ZIP" },
  { id: "eligible", label: "Eligible For My Rank" }
];

const SORT_OPTIONS: Array<{ id: TestingDirectorySort; label: string }> = [
  { id: "bounty", label: "Highest Bounty" },
  { id: "newest", label: "Newest" },
  { id: "ending_soon", label: "Ending Soon" },
  { id: "open_slots", label: "Open Slots" }
];

const VALID_FILTERS = new Set<string>(FILTER_OPTIONS.map(item => item.id));
const VALID_SORTS = new Set<string>(SORT_OPTIONS.map(item => item.id));

function minTierTooltip(minTier: MinTesterTier): string {
  if (minTier === "proven") {
    return "Requires Proven rank: complete 3 Free tests with a 3.80+ QualityScore and 80%+ completion.";
  }
  if (minTier === "trusted") {
    return "Requires Trusted rank: strong multi-creator rating history and consistent completion.";
  }
  if (minTier === "top_tier") {
    return "Requires Top-Tier rank: top-rated experienced testers with a verified track record.";
  }
  return "Open to all accounts, including new testers completing their first 3 Free tests.";
}

function resolveInitialFilter(params: URLSearchParams): TestingDirectoryFilter {
  const filterParam = params.get("filter");
  if (filterParam && VALID_FILTERS.has(filterParam)) {
    return filterParam as TestingDirectoryFilter;
  }
  const target = params.get("target");
  if (target === "glint") return "glint";
  if (target === "web") return "web";
  if (target === "apk" || target === "testflight" || target === "mobile") return "mobile";
  if (target === "desktop_zip") return "desktop";
  return "all";
}

function resolveInitialSort(params: URLSearchParams): TestingDirectorySort {
  const sortParam = params.get("sort");
  return sortParam && VALID_SORTS.has(sortParam) ? (sortParam as TestingDirectorySort) : "bounty";
}

export function TestingDirectory() {
  const { publicPresentation, toast } = useApp();
  const person = usePerson();
  const [params, setParams] = useSearchParams();

  const [filter, setFilter] = useState<TestingDirectoryFilter>(() => resolveInitialFilter(params));
  const [sort, setSort] = useState<TestingDirectorySort>(() => resolveInitialSort(params));
  const [queryInput, setQueryInput] = useState(() => params.get("q") || "");
  const [appliedQuery, setAppliedQuery] = useState(() => params.get("q") || "");

  const [items, setItems] = useState<PublicTestRequestCard[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [viewerTier, setViewerTier] = useState<TesterTier | null>(null);
  const [loading, setLoading] = useState(!publicPresentation);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<Error | string>();

  // Matching-test alerts state
  const [showAlerts, setShowAlerts] = useState(false);
  const [alertPrefs, setAlertPrefs] = useState<TestingAlertPrefs | null>(null);
  const [savingAlerts, setSavingAlerts] = useState(false);

  useEffect(() => {
    if (!person || publicPresentation) return;
    const controller = new AbortController();
    void testingApi
      .getAlerts(controller.signal)
      .then(res => {
        if (!controller.signal.aborted) setAlertPrefs(res);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [person, publicPresentation]);

  async function saveAlertPrefs(next: TestingAlertPrefs) {
    setSavingAlerts(true);
    try {
      const saved = await testingApi.updateAlerts({
        enabled: next.enabled,
        targetKinds: next.targetKinds,
        paidOnly: next.paidOnly,
        minBountyCents: next.minBountyCents
      });
      setAlertPrefs(saved);
      toast(saved.enabled ? "Matching-test alerts saved." : "Matching-test alerts paused.");
    } catch (err) {
      setError(err instanceof Error ? err : "Could not save alert settings.");
    } finally {
      setSavingAlerts(false);
    }
  }

  useEffect(() => {
    document.title = "Testing Suite · 0% Fee · Foundry";
  }, []);

  useEffect(() => {
    setFilter(resolveInitialFilter(params));
    setSort(resolveInitialSort(params));
    const nextQ = params.get("q") || "";
    setQueryInput(nextQ);
    setAppliedQuery(nextQ);
  }, [params]);

  const updateUrl = useCallback(
    (next: { filter?: TestingDirectoryFilter; sort?: TestingDirectorySort; q?: string }) => {
      const merged = new URLSearchParams();
      const nextFilter = next.filter ?? filter;
      const nextSort = next.sort ?? sort;
      const nextQ = next.q !== undefined ? next.q : appliedQuery;
      if (nextFilter !== "all") merged.set("filter", nextFilter);
      if (nextSort !== "bounty") merged.set("sort", nextSort);
      if (nextQ.trim()) merged.set("q", nextQ.trim());
      setParams(merged, { replace: true });
    },
    [filter, sort, appliedQuery, setParams]
  );

  const loadDirectory = useCallback(
    async (signal?: AbortSignal, cursor?: string) => {
      if (cursor) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);
      try {
        const res = await testingApi.list(
          {
            filter,
            sort,
            q: appliedQuery || undefined,
            limit: 30,
            cursor
          },
          signal
        );
        if (signal?.aborted) return;
        setItems(prev => (cursor ? [...prev, ...res.items] : res.items));
        setNextCursor(res.nextCursor);
        setViewerTier(res.viewerTier);
      } catch (err) {
        if (isRequestCancelled(err) || signal?.aborted) return;
        setError(err instanceof Error ? err : "Could not load open test requests.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [filter, sort, appliedQuery]
  );

  useEffect(() => {
    if (publicPresentation) return;
    const controller = new AbortController();
    void loadDirectory(controller.signal);
    return () => controller.abort();
  }, [loadDirectory, publicPresentation]);

  const selected = items.find(item => item.id === selectedId) || items[0] || null;

  return (
    <PageFrame>
      <div className="testing-root">
        <header className="testing-compact-header">
          <div className="testing-header-copy">
            <p className="testing-page-eyebrow">Foundry / Testing Suite</p>
            <div className="testing-header-title-row">
              <h1>Testing Suite</h1>
              <span className="testing-zero-fee-badge">0% Fee</span>
            </div>
            <p>
              Post a build and get structured bug reports. Testers rank on report quality and keep
              100% of direct Stripe payouts.
            </p>
          </div>
          <div className="testing-row">
            {person ? (
              <>
                <button
                  type="button"
                  className="button subtle small"
                  aria-expanded={showAlerts}
                  onClick={() => setShowAlerts(prev => !prev)}
                >
                  <Bell size={14} aria-hidden="true" />
                  {alertPrefs?.enabled ? "Alerts On" : "Test Alerts"}
                </button>
                <Link className="button subtle small" to="/workspace/testing">
                  My Tests
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link className="button small" to="/testing/new">
                  <Plus size={15} aria-hidden="true" />
                  Post a Build
                </Link>
              </>
            ) : (
              <>
                <Link
                  className="button subtle small"
                  to={authenticationPath("/register", "foundry", "/workspace/testing")}
                >
                  Create Account
                </Link>
                <Link
                  className="text-link small"
                  to={authenticationPath("/sign-in", "foundry", "/workspace/testing")}
                >
                  Sign In
                </Link>
                <Link className="button small" to="/testing/new">
                  <Plus size={15} aria-hidden="true" />
                  Post a Build
                </Link>
              </>
            )}
          </div>
        </header>

        {person && showAlerts && alertPrefs && (
          <section className="testing-panel testing-stack-sm" aria-label="Matching-test alerts">
            <div className="testing-row-between">
              <div>
                <h2 style={{ margin: 0, fontSize: 16 }}>Matching-Test Alerts</h2>
                <p className="testing-muted">
                  Get an in-app notification the moment a matching public test opens.
                </p>
              </div>
              <label className="testing-task-toggle" style={{ minHeight: "auto" }}>
                <input
                  type="checkbox"
                  checked={alertPrefs.enabled}
                  onChange={e =>
                    setAlertPrefs(prev => (prev ? { ...prev, enabled: e.target.checked } : prev))
                  }
                />
                <span>{alertPrefs.enabled ? "Enabled" : "Disabled"}</span>
              </label>
            </div>

            <div className="testing-row">
              {(Object.keys(TARGET_KIND_LABELS) as TestTargetKind[]).map(kind => {
                const selected = alertPrefs.targetKinds.includes(kind);
                return (
                  <button
                    key={kind}
                    type="button"
                    className="testing-pill"
                    aria-pressed={selected}
                    onClick={() =>
                      setAlertPrefs(prev =>
                        prev
                          ? {
                              ...prev,
                              targetKinds: selected
                                ? prev.targetKinds.filter(k => k !== kind)
                                : [...prev.targetKinds, kind]
                            }
                          : prev
                      )
                    }
                  >
                    {TARGET_KIND_LABELS[kind]}
                  </button>
                );
              })}
              <span className="testing-muted" style={{ fontSize: 12 }}>
                {alertPrefs.targetKinds.length === 0 ? "(All target types)" : ""}
              </span>
            </div>

            <div className="testing-row-between">
              <div className="testing-row">
                <label className="testing-task-toggle" style={{ minHeight: "auto" }}>
                  <input
                    type="checkbox"
                    checked={alertPrefs.paidOnly}
                    onChange={e =>
                      setAlertPrefs(prev =>
                        prev ? { ...prev, paidOnly: e.target.checked } : prev
                      )
                    }
                  />
                  <span>Paid tests only</span>
                </label>
                <label className="testing-sort-wrap">
                  <span>Min payout ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={Math.round(alertPrefs.minBountyCents / 100)}
                    onChange={e =>
                      setAlertPrefs(prev =>
                        prev
                          ? {
                              ...prev,
                              minBountyCents: Math.max(0, Math.min(500, Number(e.target.value) || 0)) * 100
                            }
                          : prev
                      )
                    }
                    style={{ width: 72, minHeight: 32 }}
                  />
                </label>
              </div>
              <button
                type="button"
                className="button small"
                disabled={savingAlerts}
                onClick={() => void saveAlertPrefs(alertPrefs)}
              >
                <Check size={14} aria-hidden="true" />
                {savingAlerts ? "Saving..." : "Save Alert Rules"}
              </button>
            </div>
          </section>
        )}

        {viewerTier === "probation" && (
          <div className="testing-banner is-error" role="status">
            <strong>Your Tester Rank is Marked Unreliable</strong>
            <p>
              Paid tests and gated free tests are locked until you complete 3 open Free tests rated 4* or higher by distinct established creators.{" "}
              <Link className="text-link" to="/workspace/testing">
                View recovery checklist
              </Link>
            </p>
          </div>
        )}

        <section className="testing-filter-bar" aria-label="Filter open tests">
          <div className="testing-pills" role="group" aria-label="Test category filter">
            {FILTER_OPTIONS.map(option => {
              const disabled = option.id === "eligible" && !person;
              return (
                <button
                  key={option.id}
                  type="button"
                  className="testing-pill"
                  aria-pressed={filter === option.id}
                  disabled={disabled}
                  title={disabled ? "Sign in to filter by your Tester Rank" : undefined}
                  onClick={() => {
                    setFilter(option.id);
                    updateUrl({ filter: option.id });
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="testing-row" style={{ marginLeft: "auto" }}>
            <form
              className="testing-row"
              role="search"
              onSubmit={event => {
                event.preventDefault();
                setAppliedQuery(queryInput.trim());
                updateUrl({ q: queryInput.trim() });
              }}
            >
              <label className="sr-only" htmlFor="testing-search-input">
                Search test requests
              </label>
              <input
                id="testing-search-input"
                type="search"
                value={queryInput}
                onChange={event => setQueryInput(event.target.value)}
                placeholder="Search builds..."
                style={{ minHeight: 34, width: 170 }}
              />
              <button type="submit" className="button subtle small" aria-label="Search">
                <MagnifyingGlass size={15} aria-hidden="true" />
              </button>
            </form>

            <label className="testing-sort-wrap">
              <span>Sort</span>
              <select
                aria-label="Sort test requests"
                value={sort}
                onChange={event => {
                  const next = event.target.value as TestingDirectorySort;
                  setSort(next);
                  updateUrl({ sort: next });
                }}
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <ErrorBox error={error} retry={() => void loadDirectory()} />

        <div className="testing-master-detail">
          <div className="testing-master-pane">
            {loading ? (
              <ContentLoading label="Loading open test requests..." />
            ) : items.length === 0 ? (
              <Empty
                icon="search"
                title="No matching test requests"
                body={
                  filter !== "all" || appliedQuery
                    ? "Clear your filters or check back when builders post new builds."
                    : "No open test requests right now. Post a free community test or a direct-pay build."
                }
                action={
                  <div className="testing-row">
                    {(filter !== "all" || appliedQuery) && (
                      <button
                        type="button"
                        className="button subtle"
                        onClick={() => {
                          setFilter("all");
                          setQueryInput("");
                          setAppliedQuery("");
                          updateUrl({ filter: "all", q: "" });
                        }}
                      >
                        Reset Filters
                      </button>
                    )}
                    <Link className="button" to="/testing/new">
                      Post a Test Request
                    </Link>
                  </div>
                }
              />
            ) : (
              <>
                <div className="testing-table-card">
                  <table className="testing-directory-table" aria-label="Open test requests">
                    <colgroup>
                      <col className="testing-col-w-build" />
                      <col className="testing-col-w-target" />
                      <col className="testing-col-w-rank" />
                      <col className="testing-col-w-bounty" />
                      <col className="testing-col-w-slots" />
                      <col className="testing-col-w-closes" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>Build</th>
                        <th>Target &amp; Rules</th>
                        <th>Rank</th>
                        <th>Bounty</th>
                        <th>Slots</th>
                        <th>Closes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(card => {
                        const isPaid = card.bountyPerTesterCents > 0;
                        const isSelected = selected?.id === card.id;
                        const filledSlots = Math.max(0, card.totalSlots - card.openSlots);
                        const fillPercent =
                          card.totalSlots > 0
                            ? Math.min(100, Math.round((filledSlots / card.totalSlots) * 100))
                            : 0;
                        return (
                          <tr
                            key={card.id}
                            className={`testing-directory-row${isSelected ? " is-selected" : ""}`}
                            onClick={event => {
                              const target = event.target as HTMLElement | null;
                              if (target?.closest("a, button")) return;
                              setSelectedId(card.id);
                            }}
                          >
                            <td className="testing-col-build" data-label="Build">
                              <div className="testing-row-build-head">
                                <Link className="testing-row-title" to={`/testing/${card.id}`}>
                                  {card.title}
                                </Link>
                                <span className="testing-card-version">
                                  v{card.versionLabel.replace(/^v+/i, "")}
                                </span>
                              </div>
                              <p className="testing-row-summary">{card.instructions}</p>
                              <p className="testing-row-byline">
                                <strong>{card.creator.name}</strong> ·{" "}
                                {formatCreatorReliability(card.creator)}
                              </p>
                            </td>

                            <td className="testing-col-target" data-label="Target">
                              <div className="testing-card-meta">
                                <span className="testing-chip">{formatTargetBadge(card)}</span>
                                <span
                                  className="testing-chip"
                                  title={`You have ${card.claimTtlHours} hours after claiming a slot to submit your report.`}
                                >
                                  <Clock size={11} aria-hidden="true" />
                                  {card.claimTtlHours}h TTL
                                </span>
                                {card.recordingRequirement &&
                                  card.recordingRequirement !== "optional" && (
                                    <span
                                      className="testing-chip is-info"
                                      title="Requires recording your screen or voice while completing the test tasks."
                                    >
                                      {RECORDING_REQUIREMENT_LABELS[card.recordingRequirement]}
                                    </span>
                                  )}
                                {card.sequentialTasks && (
                                  <span
                                    className="testing-chip"
                                    title="Blind-Step mode: tasks appear one at a time in sequence so earlier impressions stay unbiased."
                                  >
                                    Blind-Step
                                  </span>
                                )}
                                {card.screenerQuestions && card.screenerQuestions.length > 0 && (
                                  <span
                                    className="testing-chip"
                                    title="Short qualification questions answered before claiming a slot (1 attempt)."
                                  >
                                    Screener
                                  </span>
                                )}
                                {card.benchEarlyAccessActive && (
                                  <span
                                    className="testing-chip is-info"
                                    title="First 24 hours reserved for testers the creator previously saved to their bench."
                                  >
                                    Saved Bench 24h
                                  </span>
                                )}
                                {card.earlyAccessActive && (
                                  <span
                                    className="testing-chip is-info"
                                    title="Early access window reserved for Trusted and Top-Tier testers before opening wider."
                                  >
                                    Trusted+ Early Access
                                  </span>
                                )}
                                {card.viewerClaimId && (
                                  <span className="testing-chip is-success">Claimed by you</span>
                                )}
                              </div>
                            </td>

                            <td className="testing-col-rank" data-label="Rank">
                              <span title={minTierTooltip(card.minTesterTier)}>
                                <MinTierBadge minTier={card.minTesterTier} />
                              </span>
                            </td>

                            <td className="testing-col-bounty" data-label="Bounty">
                              <span
                                className={`testing-bounty-pill ${isPaid ? "is-paid" : "is-free"}`}
                              >
                                {isPaid
                                  ? `${formatCents(card.bountyPerTesterCents, true)} / Report · 0% Fee`
                                  : "Free"}
                              </span>
                            </td>

                            <td className="testing-col-slots" data-label="Slots">
                              <div className="testing-slots-cell">
                                <span className="testing-slots-readout testing-num">
                                  {card.openSlots}/{card.totalSlots} open
                                </span>
                                <div className="testing-slot-meter" aria-hidden="true">
                                  <div className="testing-progress-track">
                                    <div
                                      className={`testing-progress-fill${card.openSlots === 0 ? " is-complete" : ""}`}
                                      style={{ width: `${fillPercent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="testing-col-closes" data-label="Closes">
                              <div className="testing-closes-cell">
                                <span className="testing-mono testing-num">
                                  {formatCountdown(card.expiresAt)}
                                </span>
                                <button
                                  type="button"
                                  className={`testing-row-inspect-btn${isSelected ? " is-selected" : ""}`}
                                  aria-current={isSelected ? "true" : undefined}
                                  aria-label={`Inspect ${card.title}`}
                                  title={isSelected ? "Inspecting build" : `Inspect ${card.title}`}
                                  onClick={() => setSelectedId(card.id)}
                                >
                                  <Eye size={13} aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {nextCursor && (
                  <div className="testing-row" style={{ justifyContent: "center" }}>
                    <button
                      type="button"
                      className="button subtle"
                      disabled={loadingMore}
                      onClick={() => void loadDirectory(undefined, nextCursor)}
                    >
                      {loadingMore ? "Loading more..." : "Load More Test Requests"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="testing-rail" aria-label="Selected test and suite terms">
            {selected && (
              <section className="testing-inspector" aria-label="Selected test preview">
                <div className="testing-inspector-head">
                  <span className="testing-inspector-eyebrow">
                    v{selected.versionLabel.replace(/^v+/i, "")} · {formatTargetBadge(selected)}
                  </span>
                  <span
                    className={`testing-bounty-pill ${selected.bountyPerTesterCents > 0 ? "is-paid" : "is-free"}`}
                  >
                    {selected.bountyPerTesterCents > 0
                      ? formatCents(selected.bountyPerTesterCents, true)
                      : "Free"}
                  </span>
                </div>

                <div className="testing-inspector-body">
                  <h2>
                    <Link to={`/testing/${selected.id}`}>{selected.title}</Link>
                  </h2>
                  <p className="testing-inspector-byline">
                    {selected.creator.name} · {formatCreatorReliability(selected.creator)}
                  </p>
                  <p className="testing-inspector-summary">{selected.instructions}</p>
                </div>

                <dl className="testing-ledger-list">
                  <div>
                    <dt>Slots</dt>
                    <dd className="testing-num">
                      {selected.openSlots}/{selected.totalSlots} open
                    </dd>
                  </div>
                  <div>
                    <dt>Min rank</dt>
                    <dd>
                      <MinTierBadge minTier={selected.minTesterTier} />
                    </dd>
                  </div>
                  <div>
                    <dt>Claim window</dt>
                    <dd className="testing-num">{selected.claimTtlHours}h TTL</dd>
                  </div>
                  <div>
                    <dt>Closes</dt>
                    <dd className="testing-num">{formatCountdown(selected.expiresAt)}</dd>
                  </div>
                </dl>

                <div className="testing-inspector-foot">
                  <Link className="button small" to={`/testing/${selected.id}`}>
                    Open Test Request
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </section>
            )}

            <section className="testing-ledger" aria-labelledby="testing-terms-heading">
              <div className="testing-ledger-head">
                <h2 id="testing-terms-heading">What Foundry Takes</h2>
                <span className="testing-zero-fee-badge">0%</span>
              </div>

              <dl className="testing-ledger-list">
                <div>
                  <dt>Platform fee</dt>
                  <dd className="testing-num is-good">0%</dd>
                </div>
                <div>
                  <dt>Paid access</dt>
                  <dd>3 Free -&gt; Proven</dd>
                </div>
                <div>
                  <dt>Report preview</dt>
                  <dd>50% sample first</dd>
                </div>
                <div>
                  <dt>Binary builds</dt>
                  <dd>Package X-Ray scanned</dd>
                </div>
                <div>
                  <dt>Review deadline</dt>
                  <dd className="testing-num">72h creator window</dd>
                </div>
                {viewerTier && (
                  <div>
                    <dt>Your rank</dt>
                    <dd>
                      <TierBadge tier={viewerTier} />
                    </dd>
                  </div>
                )}
              </dl>

              <div className="testing-ledger-actions">
                <button
                  type="button"
                  className="testing-proof-action"
                  onClick={() => {
                    setFilter("free");
                    updateUrl({ filter: "free" });
                  }}
                >
                  Free starter tests
                </button>
                <Link className="testing-proof-action" to="/compare/playtesting-platforms">
                  Compare platforms <ArrowRight size={12} aria-hidden="true" />
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </PageFrame>
  );
}
