import { useCallback, useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, ShieldCheck, Warning } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, ErrorBox, PageHead } from "../components/ui";
import { isRequestCancelled } from "../services/connection";
import { profilePath } from "../domain/profile-path";
import { openStripeWindow } from "../services/stripe-window";
import {
  TESTER_TIER_LABELS,
  detectBrowserEnvironment,
  formatCents,
  formatCountdown,
  formatCreatorReliability,
  formatTargetBadge,
  getWebDeviceMismatch,
  testingApi,
  type SubmissionEnvironment,
  type TestRequestDetailResponse
} from "../services/testing";
import {
  MinTierBadge,
  PackageXRaySafetyCard,
  RequestStatusBadge,
  TierBadge
} from "./shared";
import "./testing.css";

export function TestingDetail() {
  const { id = "" } = useParams();
  const person = usePerson();
  const { toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [detail, setDetail] = useState<TestRequestDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | string>();
  const [claiming, setClaiming] = useState(false);
  const [payoutOpening, setPayoutOpening] = useState(false);
  const [envInfo, setEnvInfo] = useState<SubmissionEnvironment>(() => detectBrowserEnvironment());

  useEffect(() => {
    const onResize = () => setEnvInfo(detectBrowserEnvironment());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!id) return;
      setLoading(true);
      setError(undefined);
      try {
        const res = await testingApi.get(id, signal);
        if (!signal?.aborted) setDetail(res);
      } catch (err) {
        if (isRequestCancelled(err) || signal?.aborted) return;
        setError(err instanceof Error ? err : "Could not load test request.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    document.title = detail?.request
      ? `${detail.request.title} · Foundry Testing`
      : "Test Request · Foundry Testing";
  }, [detail?.request]);

  async function handleClaim() {
    if (!detail || claiming) return;
    setClaiming(true);
    setError(undefined);
    try {
      const res = await testingApi.claim(detail.request.id);
      toast("Slot claimed. Complete the scenarios before your timer expires.");
      navigate(`/testing/claims/${res.claim.id}`);
    } catch (err) {
      setError(err instanceof Error ? err : "Could not claim a slot on this test request.");
    } finally {
      setClaiming(false);
    }
  }

  async function handleSetupPayouts() {
    if (payoutOpening) return;
    setPayoutOpening(true);
    setError(undefined);
    try {
      const currentHref = window.location.href;
      await openStripeWindow(() =>
        testingApi.payoutSetup({ returnUrl: currentHref, refreshUrl: currentHref })
      );
    } catch (err) {
      setError(err instanceof Error ? err : "Could not open Stripe payout onboarding.");
    } finally {
      setPayoutOpening(false);
    }
  }

  if (loading) {
    return (
      <PageFrame>
        <ContentLoading label="Loading test request..." />
      </PageFrame>
    );
  }

  if (!detail) {
    return (
      <PageFrame>
        <div className="testing-root">
          <ErrorBox error={error || "Test request not found."} retry={() => void load()} />
          <Link className="text-link" to="/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Open Tests
          </Link>
        </div>
      </PageFrame>
    );
  }

  const { request, viewerClaim, viewerReputation, payoutReadiness, transferPreview } = detail;
  const isCreator = Boolean(person && person.id === request.creatorId);
  const isPaid = request.bountyPerTesterCents > 0;
  const isProbation = viewerReputation?.tier === "probation";
  const needsPayoutSetup = Boolean(
    person && !isCreator && isPaid && payoutReadiness && !payoutReadiness.ready
  );
  const deviceMismatch = getWebDeviceMismatch(request, envInfo);
  const canClaim = Boolean(
    person &&
      !isCreator &&
      !viewerClaim &&
      request.status === "open" &&
      request.openSlots > 0 &&
      request.eligibleForViewer !== false &&
      !needsPayoutSetup &&
      !deviceMismatch &&
      !(isProbation && (isPaid || request.minTesterTier !== "open"))
  );

  return (
    <PageFrame>
      <div className="testing-root">
        <div className="testing-row-between">
          <Link className="text-link" to="/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Open Tests
          </Link>
          {isCreator && (
            <Link className="button small" to={`/testing/manage/${request.id}`}>
              Manage Request
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>

        <PageHead
          eyebrow={`v${request.versionLabel} · ${formatTargetBadge(request)}`}
          title={request.title}
          actions={
            <div className="testing-row">
              <span className={`testing-bounty-pill ${isPaid ? "is-paid" : "is-free"}`}>
                {isPaid
                  ? `${formatCents(request.bountyPerTesterCents, true)} Funded · 0% Fee`
                  : "Free ($0)"}
              </span>
              <RequestStatusBadge status={request.status} />
            </div>
          }
        />

        <ErrorBox error={error} />

        {request.status === "paused_broken_build" && (
          <div className="testing-banner is-error" role="alert">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Warning size={16} aria-hidden="true" />
              Auto-Paused: Broken Build Circuit Breaker Triggered
            </strong>
            <p>
              Multiple independent testers flagged this build as broken ({request.brokenFlagsCount} flags). Claiming is paused until the creator resolves the issue and resumes the test.
            </p>
          </div>
        )}

        {deviceMismatch && !isCreator && !viewerClaim && (
          <div className="testing-banner is-warning" role="alert">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Warning size={16} aria-hidden="true" />
              {request.webDeviceTarget === "desktop"
                ? "Desktop Browser Required"
                : "Mobile Browser Required"}
            </strong>
            <p>{deviceMismatch}</p>
          </div>
        )}

        {isProbation && !isCreator && (
          <div className="testing-banner is-error" role="alert">
            <strong>Probation Lockout Active</strong>
            <p>
              Your Tester Rank is currently on Probation. Paid bounties and gated free tests are locked until you complete 3 open Free tests rated 4* or higher by distinct established creators.{" "}
              <Link className="text-link" to="/workspace/testing">
                Check Probation recovery progress
              </Link>
            </p>
          </div>
        )}

        {person && !isCreator && (
          <div
            className={`testing-banner ${request.eligibleForViewer === false || deviceMismatch ? "is-warning" : "is-info"}`}
            role="status"
          >
            <div className="testing-row-between">
              <strong>
                Eligibility:{" "}
                {request.eligibleForViewer === false
                  ? "Not Eligible Yet"
                  : deviceMismatch
                    ? request.webDeviceTarget === "desktop"
                      ? "Rank Met · Switch to Desktop to Claim"
                      : "Rank Met · Switch to Mobile to Claim"
                    : "Eligible to Claim"}
              </strong>
              <div className="testing-row">
                {viewerReputation && (
                  <span className="testing-row" style={{ gap: 6 }}>
                    <span className="testing-muted">Your Tier:</span>
                    <TierBadge tier={viewerReputation.tier} />
                  </span>
                )}
                <span className="testing-row" style={{ gap: 6 }}>
                  <span className="testing-muted">Required:</span>
                  <MinTierBadge minTier={request.minTesterTier} />
                </span>
              </div>
            </div>
            {request.eligibilityReason ? (
              <p>{request.eligibilityReason}</p>
            ) : request.earlyAccessActive ? (
              <p>
                Trusted and Top-Tier early-access window is active on this high-bounty request until{" "}
                {formatCountdown(request.earlyAccessUntil)}.
              </p>
            ) : (
              <p>
                {viewerReputation
                  ? `Your ${TESTER_TIER_LABELS[viewerReputation.tier]} rank meets this test's requirement.`
                  : "Verified Foundry accounts can claim open slots immediately."}
              </p>
            )}
          </div>
        )}

        <div className="testing-detail-split">
          <div className="testing-stack">
            <section className="testing-panel" aria-labelledby="detail-brief-heading">
              <h2 id="detail-brief-heading">Test Brief</h2>
              <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                {request.instructions}
              </p>

              <div className="testing-row">
                <span className="testing-chip">{formatTargetBadge(request)}</span>
                <MinTierBadge minTier={request.minTesterTier} />
                <span className="testing-chip">
                  <Clock size={12} aria-hidden="true" />
                  {request.claimTtlHours}h claim TTL
                </span>
                {request.targetKind === "glint" && (
                  <span className="testing-chip is-info">
                    Min {Math.round(request.minGlintSeconds / 60)}m verified Glint playtime
                  </span>
                )}
                <span className="testing-chip">
                  {request.visibility === "invite_only" ? "Invite-Only Vault" : "Public Listing"}
                </span>
              </div>
            </section>

            <section className="testing-panel" aria-labelledby="detail-scenarios-heading">
              <h2 id="detail-scenarios-heading">
                Required Test Scenarios ({request.scenarios.length})
              </h2>
              <p className="testing-muted">
                Every scenario requires a Pass, Fail, or Blocked verdict plus at least 40 characters of concrete observations.
              </p>
              <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 12 }}>
                {request.scenarios.map(scenario => (
                  <li key={scenario.id} className="testing-subpanel">
                    <strong>{scenario.title}</strong>
                    <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                      {scenario.instructions}
                    </p>
                  </li>
                ))}
              </ol>
            </section>

            {(request.targetKind === "apk" || request.targetKind === "desktop_zip") && (
              <PackageXRaySafetyCard
                requestId={request.id}
                scanState={request.buildScanState}
                xraySummary={request.xraySummary}
                canDownload={Boolean(isCreator || viewerClaim)}
              />
            )}
          </div>

          <aside className="testing-stack" aria-label="Claim and host details">
            <section className="testing-panel">
              <h2>Slot &amp; Action</h2>
              <div className="testing-form-grid">
                <div className="testing-stat-tile">
                  <span className="testing-stat-label">Open Slots</span>
                  <strong className="testing-stat-value">
                    {request.openSlots}/{request.totalSlots}
                  </strong>
                </div>
                <div className="testing-stat-tile">
                  <span className="testing-stat-label">Closes In</span>
                  <strong className="testing-stat-value" style={{ fontSize: 16 }}>
                    {formatCountdown(request.expiresAt)}
                  </strong>
                </div>
              </div>

              {isPaid && transferPreview && (
                <div className="testing-subpanel" aria-label="Payout corridor disclosure">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <ShieldCheck size={15} aria-hidden="true" />
                    Payout Corridor Breakdown ({transferPreview.country || transferPreview.testerCountry || "US"})
                  </strong>
                  <div className="testing-quote-line">
                    <span>Gross Bounty</span>
                    <strong className="testing-num">
                      {formatCents(transferPreview.grossBountyCents)}
                    </strong>
                  </div>
                  <div className="testing-quote-line">
                    <span>Foundry Fee</span>
                    <strong className="testing-num">$0.00 (0%)</strong>
                  </div>
                  {transferPreview.crossBorderFeeCents > 0 && (
                    <div className="testing-quote-line">
                      <span>Stripe Cross-Border Fee (0.25%)</span>
                      <span className="testing-num">
                        -{formatCents(transferPreview.crossBorderFeeCents)}
                      </span>
                    </div>
                  )}
                  <div className="testing-quote-total">
                    <span>Estimated Net Transfer</span>
                    <span className="testing-num">
                      {formatCents(transferPreview.netTransferCents)}
                    </span>
                  </div>
                  <p className="testing-muted">{transferPreview.disclosure}</p>
                </div>
              )}

              {needsPayoutSetup && (
                <div className="testing-banner is-warning">
                  <strong>Set Up Unified Payouts to Claim Paid Bounties</strong>
                  <p>
                    {payoutReadiness?.reason ||
                      "Connect your unified Foundry Stripe Connect account once to receive 0%-fee payouts across Testing, Marketplace, Courses, and Glint."}
                  </p>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      disabled={payoutOpening}
                      onClick={() => void handleSetupPayouts()}
                    >
                      {payoutOpening ? "Opening Stripe..." : "Set Up Payouts"}
                    </button>
                  </div>
                </div>
              )}

              {isCreator ? (
                <Link className="button" to={`/testing/manage/${request.id}`}>
                  Manage Request &amp; Review Desk
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              ) : viewerClaim ? (
                <Link className="button" to={`/testing/claims/${viewerClaim.id}`}>
                  {viewerClaim.status === "claimed"
                    ? "Open Claim Workbench"
                    : "View Your Submission"}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              ) : !person ? (
                <Link
                  className="button"
                  to={`/sign-in?next=${encodeURIComponent(location.pathname)}`}
                >
                  Sign In to Claim Slot
                </Link>
              ) : (
                <button
                  type="button"
                  className="button"
                  disabled={!canClaim || claiming}
                  onClick={() => void handleClaim()}
                >
                  {claiming
                    ? "Claiming Slot..."
                    : deviceMismatch
                      ? request.webDeviceTarget === "desktop"
                        ? "Desktop Browser Required"
                        : "Mobile Browser Required"
                      : request.openSlots <= 0
                        ? "All Slots Claimed"
                        : request.status !== "open"
                          ? "Not Open for Claims"
                          : "Claim Slot"}
                </button>
              )}

              <p className="testing-muted">
                Penalty-free release within the first 30 minutes. Unsubmitted expired claims lower your Completion Rate.
              </p>
            </section>

            <section className="testing-panel" aria-labelledby="detail-host-heading">
              <h2 id="detail-host-heading">Creator Reliability</h2>
              <div className="testing-stack-sm">
                <Link className="text-link" to={profilePath(request.creator)}>
                  <strong>{request.creator.name}</strong> (@{request.creator.handle})
                </Link>
                <p className="testing-muted">{formatCreatorReliability(request.creator)}</p>
                <div className="testing-form-grid">
                  <div className="testing-stat-tile">
                    <span className="testing-stat-label">Review Rate</span>
                    <strong className="testing-stat-value" style={{ fontSize: 16 }}>
                      {request.creator.reviewRate !== null
                        ? `${Math.round(request.creator.reviewRate * 100)}%`
                        : "New"}
                    </strong>
                  </div>
                  <div className="testing-stat-tile">
                    <span className="testing-stat-label">Rejection Rate</span>
                    <strong className="testing-stat-value" style={{ fontSize: 16 }}>
                      {request.creator.rejectionRate !== null
                        ? `${Math.round(request.creator.rejectionRate * 100)}%`
                        : "0%"}
                    </strong>
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </PageFrame>
  );
}
