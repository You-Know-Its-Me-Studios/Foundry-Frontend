import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Bell, Check, Clock, Flask, MagnifyingGlass, Plus, ShieldCheck } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, Empty, ErrorBox, PageHead } from "../components/ui";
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
    document.title = "Foundry Testing · 0% Platform Fee · Foundry";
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

  return (
    <PageFrame>
      <div className="testing-root">
        <PageHead
          eyebrow="Foundry Playtesting · 0% Platform Fee"
          title="Playtest unreleased builds or test yours with real humans."
          body="Testers earn 100% of direct Stripe payouts. Builders set clear tasks and pay only after previewing the report."
          actions={
            <div className="testing-row">
              {person ? (
                <>
                  <button
                    type="button"
                    className="button subtle"
                    aria-expanded={showAlerts}
                    onClick={() => setShowAlerts(prev => !prev)}
                  >
                    <Bell size={15} aria-hidden="true" />
                    {alertPrefs?.enabled ? "Alerts On" : "Test Alerts"}
                  </button>
                  <Link className="button" to="/testing/new">
                    <Plus size={16} aria-hidden="true" />
                    Post a Build
                  </Link>
                  <Link className="button subtle" to="/workspace/testing">
                    My Tests
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <>
                  <Link className="button" to="/testing/new">
                    <Plus size={16} aria-hidden="true" />
                    Post a Build
                  </Link>
                  <Link
                    className="button subtle"
                    to={authenticationPath("/register", "foundry", "/workspace/testing")}
                  >
                    Create Account
                  </Link>
                  <Link
                    className="text-link"
                    to={authenticationPath("/sign-in", "foundry", "/workspace/testing")}
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          }
        />

        <section className="testing-proof-strip" aria-label="0% merit-ranked testing guarantees">
          <div className="testing-proof-cell">
            <span className="testing-proof-code">0% FEE</span>
            <strong>Direct Stripe Payouts</strong>
            <span>Testers keep 100% of every bounty. Builders pay only after previewing the report.</span>
          </div>
          <div className="testing-proof-cell">
            <span className="testing-proof-code">MERIT RANK</span>
            <strong>Free (3 tests) -&gt; Proven -&gt; Paid</strong>
            <span>Earn 3.80+ quality and 80%+ completion on free passes to unlock paid bounties.</span>
          </div>
          <div className="testing-proof-cell">
            <span className="testing-proof-code">X-RAY SCANNED</span>
            <strong>Anti-Slop &amp; Binary Safety</strong>
            <span>Required task proof, screen recordings, and Package X-Ray on uploaded ZIP/APK builds.</span>
          </div>
        </section>

        <section className="testing-form-grid" aria-label="Choose your testing path">
          <div className="testing-panel">
            <div className="testing-stack-sm">
              <h2>Playtest &amp; Earn</h2>
              <p className="testing-muted">
                Test unreleased games, web apps, and desktop or mobile builds for direct Stripe
                payouts with 0% Foundry fee.
              </p>
              <div className="testing-env-strip">
                <strong>Merit Rank:</strong>
                <span>Free (3 tests) -&gt; Proven -&gt; Paid</span>
                <span className="testing-muted">
                  Complete 3 Free tests (3.80+ quality, 80%+ completion) to unlock Paid bounties.
                </span>
              </div>
            </div>
            <div className="testing-row">
              <button
                type="button"
                className="button subtle small"
                onClick={() => {
                  setFilter("free");
                  updateUrl({ filter: "free" });
                }}
              >
                Browse Free Starter Tests
              </button>
              {person ? (
                <Link className="text-link" to="/workspace/testing">
                  Track Rank &amp; Claims
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    className="text-link"
                    to={authenticationPath("/register", "foundry", "/testing")}
                  >
                    Create Account
                  </Link>
                  <Link
                    className="text-link"
                    to={authenticationPath("/sign-in", "foundry", "/testing")}
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="testing-panel">
            <div className="testing-stack-sm">
              <h2>Post a Build</h2>
              <p className="testing-muted">
                Test a Glint game, web app, TestFlight link, APK, or Desktop ZIP with automated ZIP
                Security Scanner (Package X-Ray) checks.
              </p>
              <div className="testing-env-strip">
                <strong>Pay on Approval:</strong>
                <span>0% platform fee</span>
                <span className="testing-muted">
                  Preview 50% of each paid report before paying testers directly via Stripe.
                </span>
              </div>
            </div>
            <div className="testing-row">
              <Link className="button small" to="/testing/new">
                <Plus size={14} aria-hidden="true" />
                Post a Test Request
              </Link>
            </div>
          </div>
        </section>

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

        {loading ? (
          <ContentLoading label="Loading open test requests..." />
        ) : items.length === 0 ? (
          <Empty
            icon="search"
            title="No matching open test requests"
            body={
              filter !== "all" || appliedQuery
                ? "Clear your filters or check back as builders publish new builds."
                : "No open test requests are active yet. Post a $0 community test or a direct-pay test to launch the first pass."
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
            <div className="testing-grid" aria-label="Open test requests">
              {items.map(card => {
                const isPaid = card.bountyPerTesterCents > 0;
                const filledSlots = Math.max(0, card.totalSlots - card.openSlots);
                const fillPercent =
                  card.totalSlots > 0 ? Math.min(100, Math.round((filledSlots / card.totalSlots) * 100)) : 0;
                return (
                  <Link key={card.id} to={`/testing/${card.id}`} className="testing-card">
                    <div className="testing-stack-sm">
                      <div className="testing-row-between">
                        <span className={`testing-bounty-pill ${isPaid ? "is-paid" : "is-free"}`}>
                          {isPaid
                            ? `${formatCents(card.bountyPerTesterCents, true)} / Report · 0% Fee`
                            : "Free"}
                        </span>
                        <span className="testing-chip testing-num">
                          {card.openSlots}/{card.totalSlots} open
                        </span>
                      </div>

                      <div className="testing-card-head">
                        <h2 className="testing-card-title">{card.title}</h2>
                        <span className="testing-card-version">v{card.versionLabel}</span>
                      </div>

                      <p className="testing-card-summary">{card.instructions}</p>

                      <div className="testing-slot-meter" aria-hidden="true">
                        <div className="testing-progress-track">
                          <div
                            className={`testing-progress-fill${card.openSlots === 0 ? " is-complete" : ""}`}
                            style={{ width: `${fillPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="testing-card-meta">
                        <span className="testing-chip">{formatTargetBadge(card)}</span>
                        <span title={minTierTooltip(card.minTesterTier)}>
                          <MinTierBadge minTier={card.minTesterTier} />
                        </span>
                        {card.recordingRequirement && card.recordingRequirement !== "optional" && (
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
                            title="Blind-Step mode: tasks unlock one at a time in sequence so earlier impressions stay unbiased."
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
                        <span
                          className="testing-chip"
                          title={`You have ${card.claimTtlHours} hours after claiming a slot to submit your report.`}
                        >
                          <Clock size={12} aria-hidden="true" />
                          {card.claimTtlHours}h TTL
                        </span>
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
                    </div>

                    <div className="testing-card-footer">
                      <span>
                        <strong>{card.creator.name}</strong> · {formatCreatorReliability(card.creator)}
                      </span>
                      <span className="testing-num">{formatCountdown(card.expiresAt)}</span>
                    </div>
                  </Link>
                );
              })}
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

        <section className="testing-panel" aria-labelledby="testing-ground-rules-heading">
          <div className="testing-row-between">
            <div>
              <h2 id="testing-ground-rules-heading" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Flask size={18} aria-hidden="true" />
                How Foundry Testing Works
              </h2>
              <p className="testing-muted">
                0% platform cut, Package X-Ray safety checks on uploaded binaries, and earned merit tiers.
              </p>
            </div>
            <div className="testing-row">
              {viewerTier && (
                <span className="testing-row" style={{ gap: 6 }}>
                  <span className="testing-muted">Your Rank:</span>
                  <TierBadge tier={viewerTier} />
                </span>
              )}
              <Link className="text-link" to="/compare/playtesting-platforms">
                Compare vs testfi.app &amp; getplaytests.dev
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="testing-form-grid-3">
            <div className="testing-subpanel">
              <strong>0% Fee, Pay on Approval</strong>
              <p className="testing-muted">
                Nothing charged upfront. Preview a randomized 50% sample of each paid report, then pay the tester directly via Stripe Checkout to unlock 100% of it.
              </p>
            </div>
            <div className="testing-subpanel">
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <ShieldCheck size={15} aria-hidden="true" />
                Strict Curated Tasks &amp; Anti-Slop
              </strong>
              <p className="testing-muted">
                Dev-set required tasks, character floors, minimum time-on-test, per-task proof, prompt-echo blocking, duplicate screenshot checks, and Package X-Ray scans.
              </p>
            </div>
            <div className="testing-subpanel">
              <strong>Self-Regulating Both Ways</strong>
              <p className="testing-muted">
                Bad testers drop to Unreliable and lose paid access until they prove themselves on free tests. Devs who refuse to pay or ghost past 72 hours lose paid testing permanently.
              </p>
            </div>
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
