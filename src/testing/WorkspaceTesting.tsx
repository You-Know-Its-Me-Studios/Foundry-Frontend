import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, Plus, ShieldCheck, Wallet } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, Empty, ErrorBox, PageHead } from "../components/ui";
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
  testingApi,
  type TestPayoutStatus,
  type WorkspaceTestingClaimItem,
  type WorkspaceTestingResponse
} from "../services/testing";
import { RequestStatusBadge, TierBadge } from "./shared";
import "./testing.css";

type WorkspaceTab = "claims" | "hosted" | "payouts";

function claimDisplayTitle(item: WorkspaceTestingClaimItem): string {
  return item.requestTitle || item.request?.title || `Test Request ${item.requestId}`;
}

function payoutStatusLabel(status: TestPayoutStatus): { label: string; tone: string } {
  const map: Record<TestPayoutStatus, { label: string; tone: string }> = {
    pending_hold: { label: "Pending Hold", tone: "is-warning" },
    ready: { label: "Ready to Transfer", tone: "is-info" },
    paid: { label: "Paid", tone: "is-success" },
    transfer_failed: { label: "Transfer Failed", tone: "is-error" },
    frozen_dispute: { label: "Frozen (Dispute)", tone: "is-error" },
    cancelled: { label: "Cancelled", tone: "" }
  };
  return map[status] || { label: status, tone: "" };
}

export function WorkspaceTesting() {
  const person = usePerson();
  const { account, toast } = useApp();
  const navigate = useNavigate();

  const [data, setData] = useState<WorkspaceTestingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | string>();
  const [tab, setTab] = useState<WorkspaceTab>("claims");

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
            body="Sign in to track your Tester Rank, active claims, hosted test requests, and 0%-fee Stripe payouts."
          />
          <section className="testing-panel">
            <div className="testing-row">
              <Link className="button" to="/sign-in?next=%2Fworkspace%2Ftesting">
                Sign In
              </Link>
              <Link className="button subtle" to="/testing">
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

  const { reputation, nextTierProgress, payoutReadiness, escrowCap } = data;
  const activeClaims = data.activeClaims || [];
  const pastClaims = data.pastClaims || [];
  const hostedRequests = data.hostedRequests || [];
  const payouts = data.payouts || [];

  const isProbation = reputation.tier === "probation";
  const isDiditVerified = Boolean(data.diditVerified ?? account?.identityVerified);
  const showPayoutSetupButton = !payoutReadiness.ready;
  const showDiditVerifyButton = !isDiditVerified;
  const hasRatings = hasTesterRatings(reputation);
  const hasClaims = hasTesterClaimHistory(reputation);
  const metRequirements = nextTierProgress.requirements.filter(r => r.met).length;
  const tierProgressPercent = isProbation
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
      return req.current ? "Verified" : "Not verified";
    }
    if (/QualityScore/i.test(req.label)) {
      const targetStr = Number(req.target).toFixed(2);
      return hasRatings ? `${Number(req.current).toFixed(2)} / ${targetStr}` : `— / ${targetStr}`;
    }
    if (/Completion/i.test(req.label)) {
      return hasClaims ? `${req.current}% / ${req.target}%` : `— / ${req.target}%`;
    }
    return `${req.current} / ${req.target}`;
  }

  return (
    <PageFrame>
      <div className="testing-root">
        <PageHead
          eyebrow="Workspace · Testing"
          title="My Tests"
          body="Your earned Tester Rank, active test claims, hosted build requests, and 0%-fee payout ledger."
          actions={
            <div className="testing-row">
              <Link className="button" to="/testing/new">
                <Plus size={15} aria-hidden="true" />
                Post a Test Request
              </Link>
              <Link className="button subtle" to="/testing">
                Browse Open Tests
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          }
        />

        <ErrorBox error={error} />

        {/* Rank + Payouts Top Grid */}
        <div className="testing-form-grid">
          <section className="testing-panel" aria-labelledby="ws-rank-heading">
            <div className="testing-row-between">
              <h2 id="ws-rank-heading">Tester Rank</h2>
              <TierBadge tier={reputation.tier} />
            </div>

            <div className="testing-escrow-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">QualityScore</span>
                <strong className="testing-stat-value">{formatQualityScore(reputation)}</strong>
              </div>
              <div className="testing-stat-tile">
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

            {isProbation ? (
              <div className="testing-banner is-error">
                <strong>Probation Recovery Checklist ({reputation.probationRecoveryCount} / 3)</strong>
                <p>
                  {reputation.probationReason ||
                    "Paid tests and gated free tests are locked until you complete 3 open Free tests rated 4* or higher by distinct established creators."}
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
                <strong>Top-Tier Achieved</strong>
                <p>You have full access to Top-Tier bounties ($25+) and early-access windows.</p>
              </div>
            )}
          </section>

          <section className="testing-panel" aria-labelledby="ws-payouts-heading">
            <div className="testing-row-between">
              <h2 id="ws-payouts-heading" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Wallet size={18} aria-hidden="true" />
                Unified Payout Readiness
              </h2>
              <span className={`testing-chip ${payoutReadiness.ready ? "is-success" : "is-warning"}`}>
                {payoutReadiness.ready ? "Ready" : "Setup Required for Paid"}
              </span>
            </div>

            <p className="testing-muted">
              Foundry uses one unified Stripe Connect account across Testing, Marketplace, Courses, and Glint. Free ($0) tests need zero payout setup.
            </p>

            <div className="testing-subpanel">
              <div className="testing-quote-line">
                <span>Payout Country / Corridor</span>
                <strong>
                  {payoutReadiness.country || "Not connected"} (
                  {payoutReadiness.corridor === "domestic_us"
                    ? "US Domestic · $0 transfer fee"
                    : payoutReadiness.corridor === "cross_border"
                      ? "Cross-Border · 0.25% + FX"
                      : "Pending"}
                  )
                </strong>
              </div>
              {payoutReadiness.reason && (
                <p className="testing-muted">{payoutReadiness.reason}</p>
              )}
              {(showPayoutSetupButton || showDiditVerifyButton) && (
                <div className="testing-row">
                  {showPayoutSetupButton && (
                    <button
                      type="button"
                      className="button small"
                      disabled={payoutOpening}
                      onClick={() => void handleSetupPayouts()}
                    >
                      {payoutOpening ? "Opening Stripe..." : "Set Up Payouts"}
                    </button>
                  )}
                  {showDiditVerifyButton && (
                    <Link className="button subtle small" to="/workspace/security#identity">
                      <ShieldCheck size={14} aria-hidden="true" />
                      Free Didit Verification
                    </Link>
                  )}
                </div>
              )}
            </div>

            {escrowCap && (
              <div className="testing-subpanel">
                <div className="testing-quote-line">
                  <span>Creator Active Escrow Cap</span>
                  <strong className="testing-num">
                    {formatCents(escrowCap.activeEscrowedCents)} / {formatCents(escrowCap.capCents)}
                  </strong>
                </div>
                <p className="testing-muted">{escrowCap.reason}</p>
              </div>
            )}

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
          <div className="testing-tabs" role="tablist" aria-label="My Tests sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "claims"}
              className="testing-tab"
              onClick={() => setTab("claims")}
            >
              Active &amp; Past Claims ({activeClaims.length + pastClaims.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "hosted"}
              className="testing-tab"
              onClick={() => setTab("hosted")}
            >
              Hosted Requests ({hostedRequests.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "payouts"}
              className="testing-tab"
              onClick={() => setTab("payouts")}
            >
              Payout Ledger ({payouts.length})
            </button>
          </div>

          {tab === "claims" && (
            <div className="testing-stack">
              {activeClaims.length === 0 && pastClaims.length === 0 ? (
                <Empty
                  icon="files"
                  title="No test claims yet"
                  body="Claim an open Free or Paid test request to start earning your Tester Rank."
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
                                  ? `${formatCents(claim.bountyCents)} Bounty`
                                  : "Free ($0)"}{" "}
                                · {claim.status.replace(/_/g, " ")} ·{" "}
                                {claim.status === "claimed"
                                  ? formatCountdown(claim.expiresAt)
                                  : claim.reviewDeadlineAt
                                    ? `Auto-release in ${formatCountdown(claim.reviewDeadlineAt)}`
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
                  body="Post a $0 open community test or upfront-funded paid bounty to collect real human feedback."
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
                            ? `${formatCents(req.bountyPerTesterCents)} / tester`
                            : "Free ($0)"}{" "}
                          · {req.completedSlots}/{req.totalSlots} completed ({req.openSlots} open)
                        </p>
                      </div>
                      <div className="testing-row">
                        <Link className="button small" to={`/testing/manage/${req.id}`}>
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

          {tab === "payouts" && (
            <div>
              {payouts.length === 0 ? (
                <Empty
                  icon="products"
                  title="No paid test payouts yet"
                  body="Approved paid test reports move from Pending Hold (7-day clearing window) to Paid directly into your Stripe Connect account."
                />
              ) : (
                <div className="testing-table-wrap">
                  <table className="testing-table">
                    <thead>
                      <tr>
                        <th>Status</th>
                        <th>Gross</th>
                        <th>Corridor / Fee</th>
                        <th>Net Payout</th>
                        <th>Eligible / Paid</th>
                        <th>Stripe Transfer ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.map(item => {
                        const badge = payoutStatusLabel(item.status);
                        return (
                          <tr key={item.id}>
                            <td>
                              <span className={`testing-chip ${badge.tone}`.trim()}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="testing-num">{formatCents(item.grossBountyCents)}</td>
                            <td>
                              {item.corridor === "domestic_us" ? (
                                "US Domestic ($0 fee)"
                              ) : (
                                <>
                                  {item.destinationCountry} (-{formatCents(item.crossBorderFeeCents)}
                                  {item.fxMayApply ? " + FX" : ""})
                                </>
                              )}
                            </td>
                            <td className="testing-num">
                              <strong>{formatCents(item.amountCents)}</strong>
                            </td>
                            <td className="testing-num">
                              {item.paidAt
                                ? `Paid ${new Date(item.paidAt).toLocaleDateString()}`
                                : `Clears ${new Date(item.eligibleAt).toLocaleDateString()}`}
                            </td>
                            <td className="testing-mono">
                              {item.stripeTransferId || "Pending clearing hold"}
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
