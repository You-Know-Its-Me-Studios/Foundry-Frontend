import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Plus, Trash, Users, Wallet, Warning } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { pinStickyTabBar } from "../app/stickyMeasure";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, Empty, ErrorBox, PageHead } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { profilePath } from "../domain/profile-path";
import { isRequestCancelled } from "../services/connection";
import { openStripeWindow } from "../services/stripe-window";
import {
  TESTER_TIER_LABELS,
  formatCents,
  formatCompletionRate,
  formatCountdown,
  formatQualityScore,
  hasTesterClaimHistory,
  hasTesterRatings,
  isPenalizedProbation,
  testingApi,
  type CreatorTesterListsResponse,
  type SubmissionPaymentStatus,
  type WorkspaceTestingClaimItem,
  type WorkspaceTestingResponse
} from "../services/testing";
import { RequestStatusBadge, TierBadge } from "./shared";
import "./testing.css";

type WorkspaceTab = "claims" | "hosted" | "bench" | "payments";

function claimDisplayTitle(item: WorkspaceTestingClaimItem): string {
  return item.requestTitle || item.request?.title || `Test Request ${item.requestId}`;
}

function directPaymentStatusLabel(status: SubmissionPaymentStatus): { label: string; tone: string } {
  const map: Record<SubmissionPaymentStatus, { label: string; tone: string }> = {
    not_applicable: { label: "Free", tone: "" },
    awaiting_payment: { label: "Awaiting Creator Payment", tone: "is-warning" },
    checkout_pending: { label: "Checkout Open", tone: "is-info" },
    paid: { label: "Paid Directly", tone: "is-success" },
    refused: { label: "Refused (Creator Banned)", tone: "is-error" }
  };
  return map[status] || { label: status, tone: "" };
}

export function WorkspaceTesting() {
  const person = usePerson();
  const { toast } = useApp();
  const navigate = useNavigate();

  const [data, setData] = useState<WorkspaceTestingResponse | null>(null);
  const [lists, setLists] = useState<CreatorTesterListsResponse>({ bench: [], blocked: [] });
  const [listBusy, setListBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | string>();
  const tabsRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<WorkspaceTab>("claims");
  const selectTab = (next: WorkspaceTab) => {
    pinStickyTabBar(tabsRef.current);
    setTab(next);
  };

  const [inviteCode, setInviteCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [payoutOpening, setPayoutOpening] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(undefined);
    try {
      const res = await testingApi.me(signal);
      if (!signal?.aborted) setData(res);
    } catch (err) {
      if (isRequestCancelled(err) || signal?.aborted) return;
      setError(err instanceof Error ? err : "Could not load My Tests workspace.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!person) return;
    const controller = new AbortController();
    void testingApi
      .getLists(controller.signal)
      .then(res => {
        if (!controller.signal.aborted) setLists(res);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [person]);

  async function handleListMutation(testerId: string, action: "bench" | "block" | "remove") {
    if (listBusy) return;
    setListBusy(`${testerId}:${action}`);
    setError(undefined);
    try {
      const next = await testingApi.updateList({ testerId, action });
      setLists(next);
      toast(
        action === "remove"
          ? "Tester removed from your list."
          : action === "bench"
            ? "Moved to Saved Bench."
            : "Tester moved to Blocklist."
      );
    } catch (err) {
      setError(err instanceof Error ? err : "Could not update tester list.");
    } finally {
      setListBusy(null);
    }
  }

  useEffect(() => {
    document.title = "My Tests · Foundry";
  }, []);

  useEffect(() => {
    if (!person) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [person, load]);

  async function handleSetupPayouts() {
    if (payoutOpening) return;
    setPayoutOpening(true);
    setError(undefined);
    try {
      const href = window.location.href;
      await openStripeWindow(() => testingApi.payoutSetup({ returnUrl: href, refreshUrl: href }));
    } catch (err) {
      setError(err instanceof Error ? err : "Could not open Stripe Connect onboarding.");
    } finally {
      setPayoutOpening(false);
    }
  }

  async function handleRedeem(event: FormEvent) {
    event.preventDefault();
    if (!inviteCode.trim() || redeeming) return;
    setRedeeming(true);
    setError(undefined);
    try {
      const res = await testingApi.redeemInvite(inviteCode.trim());
      toast(`Invite redeemed for ${res.title}.`);
      setInviteCode("");
      navigate(`/testing/${res.requestId}`);
    } catch (err) {
      setError(err instanceof Error ? err : "Invalid or exhausted invite code.");
    } finally {
      setRedeeming(false);
    }
  }

  if (!person) {
    return (
      <PageFrame>
        <div className="testing-root">
          <PageHead
            eyebrow="Workspace · Testing"
            title="My Tests"
            body="Sign in or create an account to track your Tester Rank, active claims, hosted test requests, and direct Stripe payouts."
          />
          <section className="testing-panel">
            <div className="testing-row">
              <Link
                className="button"
                to={authenticationPath("/register", "foundry", "/workspace/testing")}
              >
                Create Account
              </Link>
              <Link
                className="button subtle"
                to={authenticationPath("/sign-in", "foundry", "/workspace/testing")}
              >
                Sign In
              </Link>
              <Link className="text-link" to="/testing">
                Browse Open Tests
              </Link>
            </div>
          </section>
        </div>
      </PageFrame>
    );
  }

  if (loading) {
    return (
      <PageFrame>
        <ContentLoading label="Loading My Tests..." />
      </PageFrame>
    );
  }

  if (!data) {
    return (
      <PageFrame>
        <div className="testing-root">
          <PageHead eyebrow="Workspace · Testing" title="My Tests" />
          <ErrorBox error={error || "Could not load testing dashboard."} retry={() => void load()} />
        </div>
      </PageFrame>
    );
  }

  const { reputation, nextTierProgress, payoutReadiness, paidTestingBanned } = data;
  const activeClaims = data.activeClaims || [];
  const pastClaims = data.pastClaims || [];
  const hostedRequests = data.hostedRequests || [];
  const directPayments = data.directPayments || [];

  const isPenalized = isPenalizedProbation(reputation);
  const showPayoutSetupButton = !payoutReadiness.ready;
  const hasRatings = hasTesterRatings(reputation);
  const hasClaims = hasTesterClaimHistory(reputation);
  const metRequirements = nextTierProgress.requirements.filter(r => r.met).length;
  const tierProgressPercent = isPenalized
    ? Math.min(100, Math.round((reputation.probationRecoveryCount / 3) * 100))
    : nextTierProgress.requirements.length
      ? Math.round((metRequirements / nextTierProgress.requirements.length) * 100)
      : 100;

  function formatRequirementValue(req: {
    label: string;
    current: string | number | boolean;
    target: string | number | boolean;
  }): string {
    if (typeof req.target === "boolean") {
      return req.current ? "Complete" : "Pending";
    }
    if (/QualityScore/i.test(req.label)) {
      const targetStr = Number(req.target).toFixed(2);
      return hasRatings ? `${Number(req.current).toFixed(2)} / ${targetStr}` : `- / ${targetStr}`;
    }
    if (/Completion/i.test(req.label)) {
      return hasClaims ? `${req.current}% / ${req.target}%` : `- / ${req.target}%`;
    }
    return `${req.current} / ${req.target}`;
  }

  return (
    <PageFrame>
      <div className="testing-root">
        <PageHead
          eyebrow="Workspace · UX Testing"
          title="UX Testing"
          body="Tester rank, active claims, and posted builds."
          actions={
            <div className="testing-row">
              <Link className={hostedRequests.length > 0 ? "button subtle" : "button"} to="/testing">
                Browse Open Tests
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className={hostedRequests.length > 0 ? "button" : "button subtle"} to="/testing/new">
                <Plus size={15} aria-hidden="true" />
                Post a Build
              </Link>
            </div>
          }
        />

        <ErrorBox error={error} />

        {paidTestingBanned && (
          <div className="testing-banner is-error" role="alert">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Warning size={16} aria-hidden="true" />
              Paid Testing Permanently Disabled on Your Account
            </strong>
            <p>
              Under the One-Strike Rule, your account is permanently banned from creating paid tests after refusing or missing payment on a submitted report. Free ($0) tests remain available.
            </p>
          </div>
        )}

        {/* Rank + Stripe Readiness Top Grid */}
        <div className="testing-form-grid">
          <section className="testing-panel" aria-labelledby="ws-rank-heading">
            <div className="testing-row-between">
              <h2 id="ws-rank-heading">Tester Rank</h2>
              <TierBadge tier={reputation.tier} penalized={isPenalized} />
            </div>

            <div className="testing-env-strip">
              <strong>Rank path:</strong>
              <span>Probation (Free tests) -&gt; Trusted (Paid unlocked) -&gt; Verified</span>
            </div>

            <div className="testing-escrow-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <div
                className="testing-stat-tile"
                title="Weighted average rating from creators across your completed test reports (1 to 5 scale)."
              >
                <span className="testing-stat-label">QualityScore</span>
                <strong className="testing-stat-value">{formatQualityScore(reputation)}</strong>
              </div>
              <div
                className="testing-stat-tile"
                title="Percentage of claimed slots you submitted before the deadline (excludes penalty-free 30m releases)."
              >
                <span className="testing-stat-label">Completion Rate</span>
                <strong className="testing-stat-value">{formatCompletionRate(reputation)}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Completed Passes</span>
                <strong className="testing-stat-value">{reputation.completedCount}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Unique Qualified Creators</span>
                <strong className="testing-stat-value">{reputation.uniqueQualifiedCreators}</strong>
              </div>
            </div>

            {isPenalized ? (
              <div className="testing-banner is-error">
                <strong>Probation Recovery Checklist ({reputation.probationRecoveryCount} / 3)</strong>
                <p>
                  {reputation.probationReason ||
                    "Your account is on Probation penalty. Paid tests are locked until you complete 3 open Free ($0) tests rated 4* or higher by distinct established creators."}
                </p>
                <div className="testing-progress-track">
                  <div
                    className="testing-progress-fill"
                    style={{ width: `${tierProgressPercent}%` }}
                  />
                </div>
              </div>
            ) : nextTierProgress.nextTier ? (
              <div className="testing-stack-sm">
                <div className="testing-row-between">
                  <strong>
                    Progress to {TESTER_TIER_LABELS[nextTierProgress.nextTier]}
                  </strong>
                  <span className="testing-muted testing-num">{tierProgressPercent}%</span>
                </div>
                {reputation.tier === "probation" && (
                  <p className="testing-muted">
                    Earn Trusted rank on Free ($0) tests first to unlock Paid tests.
                  </p>
                )}
                <div className="testing-progress-track">
                  <div
                    className="testing-progress-fill"
                    style={{ width: `${tierProgressPercent}%` }}
                  />
                </div>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
                  {nextTierProgress.requirements.map(req => (
                    <li key={req.label} className="testing-row-between" style={{ fontSize: 13 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <Check
                          size={14}
                          aria-hidden="true"
                          style={{ opacity: req.met ? 1 : 0.3 }}
                        />
                        {req.label}
                      </span>
                      <span className="testing-muted testing-num">
                        {formatRequirementValue(req)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="testing-banner is-success">
                <strong>Verified Rank Achieved</strong>
                <p>You have full access to Verified paid tests and early-access windows.</p>
              </div>
            )}
          </section>

          <section className="testing-panel" aria-labelledby="ws-payouts-heading">
            <div className="testing-row-between">
              <h2 id="ws-payouts-heading" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Wallet size={18} aria-hidden="true" />
                Tester Stripe Payouts
              </h2>
              <span className={`testing-chip ${payoutReadiness.ready ? "is-success" : "is-warning"}`}>
                {payoutReadiness.ready ? "Ready" : "Connect for Paid Tests"}
              </span>
            </div>

            <p className="testing-muted">
              Creators pay approved reports directly into your connected Stripe account with no Foundry cut. Free ($0) tests need no Stripe setup, and testers never need separate identity verification.
            </p>

            <div className="testing-subpanel">
              <div className="testing-quote-line">
                <span>Stripe Account Status</span>
                <strong>
                  {payoutReadiness.ready
                    ? `Active (${payoutReadiness.country || "Connected"})`
                    : payoutReadiness.connected
                      ? "Onboarding incomplete"
                      : "Not connected"}
                </strong>
              </div>
              {payoutReadiness.reason && (
                <p className="testing-muted">{payoutReadiness.reason}</p>
              )}
              {showPayoutSetupButton && (
                <div className="testing-row">
                  <button
                    type="button"
                    className="button small"
                    disabled={payoutOpening}
                    onClick={() => void handleSetupPayouts()}
                  >
                    {payoutOpening
                      ? "Opening Stripe..."
                      : payoutReadiness.connected
                        ? "Finish Stripe Setup"
                        : "Connect Stripe Account"}
                  </button>
                </div>
              )}
            </div>

            <form
              className="testing-subpanel"
              onSubmit={event => void handleRedeem(event)}
              aria-label="Redeem private invite code"
            >
              <strong>Redeem Private Test Invite Code</strong>
              <div className="testing-row">
                <label className="sr-only" htmlFor="testing-invite-code-input">
                  Invite code
                </label>
                <input
                  id="testing-invite-code-input"
                  type="text"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value)}
                  placeholder="Enter invite code..."
                  style={{ flex: "1 1 160px", minHeight: 36 }}
                />
                <button
                  type="submit"
                  className="button subtle small"
                  disabled={redeeming || inviteCode.trim().length < 4}
                >
                  {redeeming ? "Redeeming..." : "Redeem"}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Workspace Tabs */}
        <section className="testing-panel">
          <div ref={tabsRef} className="testing-tabs" role="tablist" aria-label="My Tests sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "claims"}
              className="testing-tab"
              onClick={() => selectTab("claims")}
            >
              Active &amp; Past Claims ({activeClaims.length + pastClaims.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "hosted"}
              className="testing-tab"
              onClick={() => selectTab("hosted")}
            >
              Hosted Requests ({hostedRequests.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "bench"}
              className="testing-tab"
              onClick={() => selectTab("bench")}
            >
              Bench &amp; Blocklist ({lists.bench.length + lists.blocked.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "payments"}
              className="testing-tab"
              onClick={() => selectTab("payments")}
            >
              Direct Payments ({directPayments.length})
            </button>
          </div>

          {tab === "claims" && (
            <div className="testing-stack">
              {activeClaims.length === 0 && pastClaims.length === 0 ? (
                <Empty
                  icon="files"
                  title="No test claims yet"
                  body="Claim an open Free ($0) test to earn Trusted rank and unlock Paid tests."
                  action={
                    <Link className="button" to="/testing">
                      Browse Open Tests
                    </Link>
                  }
                />
              ) : (
                <>
                  {activeClaims.length > 0 && (
                    <div className="testing-stack-sm">
                      <h3>Active Claims ({activeClaims.length})</h3>
                      {activeClaims.map(claim => (
                        <div key={claim.id} className="testing-subpanel">
                          <div className="testing-row-between">
                            <div>
                              <strong>{claimDisplayTitle(claim)}</strong>
                              <p className="testing-muted">
                                {claim.bountyCents > 0
                                  ? `${formatCents(claim.bountyCents)} Direct Pay`
                                  : "Free ($0)"}{" "}
                                · {claim.status.replace(/_/g, " ")} ·{" "}
                                {claim.status === "claimed"
                                  ? formatCountdown(claim.expiresAt)
                                  : claim.reviewDeadlineAt
                                    ? claim.bountyCents > 0
                                      ? `Pay window: ${formatCountdown(claim.reviewDeadlineAt)}`
                                      : `Auto-approve: ${formatCountdown(claim.reviewDeadlineAt)}`
                                    : ""}
                              </p>
                            </div>
                            <Link className="button small" to={`/testing/claims/${claim.id}`}>
                              {claim.status === "claimed" ? "Open Workbench" : "View Report"}
                              <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {pastClaims.length > 0 && (
                    <div className="testing-stack-sm">
                      <h3>Past Claims ({pastClaims.length})</h3>
                      {pastClaims.map(claim => (
                        <div key={claim.id} className="testing-subpanel">
                          <div className="testing-row-between">
                            <div>
                              <strong>{claimDisplayTitle(claim)}</strong>
                              <p className="testing-muted">
                                {claim.bountyCents > 0
                                  ? formatCents(claim.bountyCents)
                                  : "Free ($0)"}{" "}
                                · {claim.status.replace(/_/g, " ")}
                              </p>
                            </div>
                            <Link className="button subtle small" to={`/testing/claims/${claim.id}`}>
                              View Details
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "hosted" && (
            <div className="testing-stack-sm">
              {hostedRequests.length === 0 ? (
                <Empty
                  icon="project"
                  title="No hosted test requests"
                  body="Post a $0 open community test or pay-on-approval direct test to collect structured feedback."
                  action={
                    <Link className="button" to="/testing/new">
                      Post a Test Request
                    </Link>
                  }
                />
              ) : (
                hostedRequests.map(req => (
                  <div key={req.id} className="testing-subpanel">
                    <div className="testing-row-between">
                      <div className="testing-stack-sm" style={{ gap: 4 }}>
                        <div className="testing-row">
                          <strong>{req.title}</strong>
                          <RequestStatusBadge status={req.status} />
                          {Boolean(req.pendingSubmissionsCount) && (
                            <span className="testing-chip is-warning testing-num">
                              {req.pendingSubmissionsCount} pending review
                            </span>
                          )}
                        </div>
                        <p className="testing-muted testing-num">
                          v{req.versionLabel} ·{" "}
                          {req.bountyPerTesterCents > 0
                            ? `${formatCents(req.bountyPerTesterCents)} / report`
                            : "Free ($0)"}{" "}
                          · {req.completedSlots}/{req.totalSlots} completed ({req.openSlots} open)
                        </p>
                      </div>
                      <div className="testing-row">
                        {req.status === "draft" && (req.draftOnly || !req.buildFileId) && (
                          <Link
                            className="button small"
                            to={`/testing/new?draft=${encodeURIComponent(req.id)}`}
                          >
                            Continue Draft
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        )}
                        <Link
                          className={
                            req.status === "draft" && (req.draftOnly || !req.buildFileId)
                              ? "button subtle small"
                              : "button small"
                          }
                          to={`/testing/manage/${req.id}`}
                        >
                          Review &amp; Manage
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "bench" && (
            <div className="testing-stack">
              <div className="testing-stack-sm">
                <h3 style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Users size={15} aria-hidden="true" />
                  Saved Bench ({lists.bench.length})
                </h3>
                <p className="testing-muted">
                  Testers you saved from past reports. Enable 24-hour Saved Bench early access when posting a new test to invite them first.
                </p>
                {lists.bench.length === 0 ? (
                  <p className="testing-muted">
                    No saved testers yet. Use &ldquo;Save to Bench&rdquo; on any submission in your Creator Review Desk.
                  </p>
                ) : (
                  lists.bench.map(entry => (
                    <div key={entry.id} className="testing-subpanel">
                      <div className="testing-row-between">
                        <div className="testing-row">
                          <Link className="text-link" to={profilePath(entry.tester)}>
                            <strong>{entry.tester.name}</strong> (@{entry.tester.handle})
                          </Link>
                          {entry.reputation && <TierBadge tier={entry.reputation.tier} />}
                        </div>
                        <div className="testing-row">
                          <button
                            type="button"
                            className="button subtle small"
                            disabled={Boolean(listBusy)}
                            onClick={() => void handleListMutation(entry.testerId, "block")}
                          >
                            Block
                          </button>
                          <button
                            type="button"
                            className="button subtle small"
                            disabled={Boolean(listBusy)}
                            onClick={() => void handleListMutation(entry.testerId, "remove")}
                          >
                            <Trash size={13} aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="testing-stack-sm">
                <h3>Blocked Testers ({lists.blocked.length})</h3>
                <p className="testing-muted">
                  Blocked testers cannot claim slots on your future test requests.
                </p>
                {lists.blocked.length === 0 ? (
                  <p className="testing-muted">No blocked testers.</p>
                ) : (
                  lists.blocked.map(entry => (
                    <div key={entry.id} className="testing-subpanel">
                      <div className="testing-row-between">
                        <div className="testing-row">
                          <Link className="text-link" to={profilePath(entry.tester)}>
                            <strong>{entry.tester.name}</strong> (@{entry.tester.handle})
                          </Link>
                          {entry.reputation && <TierBadge tier={entry.reputation.tier} />}
                        </div>
                        <button
                          type="button"
                          className="button subtle small"
                          disabled={Boolean(listBusy)}
                          onClick={() => void handleListMutation(entry.testerId, "remove")}
                        >
                          Unblock
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "payments" && (
            <div>
              {directPayments.length === 0 ? (
                <Empty
                  icon="products"
                  title="No paid test reports yet"
                  body="Approved paid test reports pay directly into your connected Stripe account with no Foundry cut."
                />
              ) : (
                <div className="testing-table-wrap">
                  <table className="testing-table">
                    <thead>
                      <tr>
                        <th>Test</th>
                        <th>Status</th>
                        <th>Amount</th>
                        <th>Date</th>
                        <th>Stripe Reference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {directPayments.map(item => {
                        const badge = directPaymentStatusLabel(item.paymentStatus);
                        return (
                          <tr key={item.id}>
                            <td>
                              <Link className="text-link" to={`/testing/claims/${item.claimId}`}>
                                {item.requestTitle}
                              </Link>
                            </td>
                            <td>
                              <span className={`testing-chip ${badge.tone}`.trim()}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="testing-num">
                              <strong>{formatCents(item.amountCents)}</strong>
                            </td>
                            <td className="testing-num">
                              {item.paidAt
                                ? `Paid ${new Date(item.paidAt).toLocaleDateString()}`
                                : item.refusedAt
                                  ? `Refused ${new Date(item.refusedAt).toLocaleDateString()}`
                                  : new Date(item.createdAt).toLocaleDateString()}
                            </td>
                            <td className="testing-mono">
                              {item.stripePaymentIntentId || "Pending approval"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </PageFrame>
  );
}
