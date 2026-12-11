import { useCallback, useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Bell, Check, Clock, Microphone, Warning } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, ErrorBox, PageHead } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { isRequestCancelled } from "../services/connection";
import { profilePath } from "../domain/profile-path";
import { openStripeWindow } from "../services/stripe-window";
import {
  RECORDING_REQUIREMENT_LABELS,
  SCENARIO_EVIDENCE_TYPE_LABELS,
  SCENARIO_RESPONSE_TYPE_LABELS,
  TESTER_TIER_LABELS,
  detectBrowserEnvironment,
  formatCents,
  formatCountdown,
  formatCreatorReliability,
  formatTargetBadge,
  getWebDeviceMismatch,
  testingApi,
  type MinTesterTier,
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
  const [screenerAnswers, setScreenerAnswers] = useState<Record<string, number>>({});
  const [waitlistBusy, setWaitlistBusy] = useState(false);
  const [preflightState, setPreflightState] = useState<
    "idle" | "checking" | "passed" | "failed"
  >("idle");
  const [preflightMessage, setPreflightMessage] = useState("");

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
    const screeners = detail.request.screenerQuestions || [];
    if (screeners.length > 0) {
      const unanswered = screeners.some(q => typeof screenerAnswers[q.id] !== "number");
      if (unanswered) {
        setError("Answer every pre-claim screener question before claiming a slot.");
        return;
      }
    }
    setClaiming(true);
    setError(undefined);
    try {
      const res = await testingApi.claim(
        detail.request.id,
        screeners.length > 0 ? { screenerAnswers } : {}
      );
      toast("Slot claimed. Complete the tasks before your timer expires.");
      navigate(`/testing/claims/${res.claim.id}`);
    } catch (err) {
      setError(err instanceof Error ? err : "Could not claim a slot on this test request.");
      await load();
    } finally {
      setClaiming(false);
    }
  }

  async function handleToggleWaitlist() {
    if (!detail || waitlistBusy) return;
    setWaitlistBusy(true);
    setError(undefined);
    try {
      const next = !detail.request.viewerWaitlisted;
      const res = await testingApi.toggleWaitlist(detail.request.id, next);
      setDetail(prev =>
        prev
          ? { ...prev, request: { ...prev.request, viewerWaitlisted: res.waitlisted } }
          : prev
      );
      toast(
        res.waitlisted
          ? "Alert enabled. We will notify you if a slot reopens."
          : "Waitlist alert turned off."
      );
    } catch (err) {
      setError(err instanceof Error ? err : "Could not update waitlist alert.");
    } finally {
      setWaitlistBusy(false);
    }
  }

  async function runMicBrowserPreflight() {
    if (!detail || preflightState === "checking") return;
    const reqMode = detail.request.recordingRequirement || "optional";
    setPreflightState("checking");
    setPreflightMessage("Listening to your microphone for 2 seconds... say a quick sentence.");

    const needsDisplay = reqMode === "screen_and_mic" || reqMode === "screen_only";
    const needsMic = reqMode === "screen_and_mic" || reqMode === "voice_only";

    if (typeof MediaRecorder === "undefined") {
      setPreflightState("failed");
      setPreflightMessage(
        "This browser does not support MediaRecorder. Switch to Chrome, Edge, or Firefox (or upload a native phone recording)."
      );
      return;
    }
    if (needsDisplay && typeof navigator.mediaDevices?.getDisplayMedia !== "function") {
      setPreflightState("passed");
      setPreflightMessage(
        "Screen capture is not native in this mobile browser, but you can upload a built-in phone screen recording in the workbench."
      );
      return;
    }
    if (!needsMic) {
      setPreflightState("passed");
      setPreflightMessage("Browser supports screen recording and MediaRecorder cleanly.");
      return;
    }

    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setPreflightState("passed");
        setPreflightMessage("Microphone permission granted and browser is ready.");
        return;
      }
      ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      let maxPeak = 0;
      await new Promise<void>(resolve => {
        const start = Date.now();
        const sample = () => {
          analyser.getByteTimeDomainData(buf);
          for (let i = 0; i < buf.length; i++) {
            const amp = Math.abs(buf[i] - 128) / 128;
            if (amp > maxPeak) maxPeak = amp;
          }
          if (Date.now() - start >= 2000) resolve();
          else window.setTimeout(sample, 100);
        };
        sample();
      });
      if (maxPeak < 0.02) {
        setPreflightState("failed");
        setPreflightMessage(
          "Mic connected, but almost no audio signal was detected. Check your hardware mute switch or OS input device."
        );
      } else {
        setPreflightState("passed");
        setPreflightMessage("Mic audio detected cleanly and browser recording APIs are ready.");
      }
    } catch {
      setPreflightState("failed");
      setPreflightMessage(
        "Microphone access was blocked or no microphone was found. Allow mic permissions before claiming."
      );
    } finally {
      if (stream) {
        for (const t of stream.getTracks()) t.stop();
      }
      if (ctx) {
        void ctx.close().catch(() => {});
      }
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
      setError(err instanceof Error ? err : "Could not open Stripe onboarding.");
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

  const { request, viewerClaim, viewerReputation, payoutReadiness } = detail;
  const isCreator = Boolean(person && person.id === request.creatorId);
  const isPaid = request.bountyPerTesterCents > 0;
  const isUnreliable = viewerReputation?.tier === "probation";
  const isUnprovenOnPaid = Boolean(isPaid && viewerReputation?.tier === "unproven");
  const rankEligible = request.eligibleForViewer !== false && !isUnreliable && !isUnprovenOnPaid;
  const needsPayoutSetup = Boolean(
    person && !isCreator && isPaid && rankEligible && payoutReadiness && !payoutReadiness.ready
  );
  const deviceMismatch = getWebDeviceMismatch(request, envInfo);
  const screeners = request.screenerQuestions || [];
  const allScreenersAnswered = screeners.every(q => typeof screenerAnswers[q.id] === "number");
  const canClaim = Boolean(
    person &&
      !isCreator &&
      !viewerClaim &&
      request.status === "open" &&
      request.openSlots > 0 &&
      rankEligible &&
      !request.viewerScreenerFailed &&
      !needsPayoutSetup &&
      !deviceMismatch &&
      allScreenersAnswered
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
                  ? `${formatCents(request.bountyPerTesterCents, true)} Pay on Approval · 0% Fee`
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

        {isUnreliable && !isCreator && (
          <div className="testing-banner is-error" role="alert">
            <strong>Marked Unreliable: Paid Tests Locked</strong>
            <p>
              Your tester account is publicly marked Unreliable. Paid tests and gated free tests are locked until you complete 3 open Free ($0) tests rated 4* or higher by distinct established creators.{" "}
              <Link className="text-link" to="/workspace/testing">
                Check recovery progress
              </Link>
            </p>
          </div>
        )}

        {isUnprovenOnPaid && !isCreator && (
          <div className="testing-banner is-warning" role="status">
            <strong>Earn Proven Rank to Unlock Paid Tests (Free (3 tests) -&gt; Proven -&gt; Paid)</strong>
            <p>
              Paid tests require Proven rank so devs only pay proven testers. Complete at least 3 Free ($0) tests with a 3.80+ QualityScore and 80%+ completion rate first.{" "}
              <Link className="text-link" to="/testing?filter=free">
                Browse Free ($0) Tests
              </Link>
            </p>
          </div>
        )}

        {person && !isCreator && !isUnreliable && !isUnprovenOnPaid && (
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
                    <span className="testing-muted">Your Rank:</span>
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
                Trusted and Top-Tier early-access window is active until{" "}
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
                <span title={minTierTooltip(request.minTesterTier)}>
                  <MinTierBadge minTier={request.minTesterTier} />
                </span>
                <span
                  className="testing-chip"
                  title={`You have ${request.claimTtlHours} hours after claiming a slot to submit your report.`}
                >
                  <Clock size={12} aria-hidden="true" />
                  {request.claimTtlHours}h claim TTL
                </span>
                {request.minTestMinutes > 0 && (
                  <span className="testing-chip is-info">
                    Min {request.minTestMinutes}m time on test
                  </span>
                )}
                {request.recordingRequirement && request.recordingRequirement !== "optional" && (
                  <span
                    className="testing-chip is-info"
                    title="Requires recording your screen or voice while completing the test tasks."
                  >
                    {RECORDING_REQUIREMENT_LABELS[request.recordingRequirement]}
                  </span>
                )}
                {request.sequentialTasks && (
                  <span
                    className="testing-chip is-info"
                    title="Blind-Step mode: tasks unlock one at a time in sequence so earlier impressions stay unbiased."
                  >
                    Sequential Blind-Step Tasks
                  </span>
                )}
                {screeners.length > 0 && (
                  <span
                    className="testing-chip"
                    title="Short qualification questions answered before claiming a slot (1 attempt)."
                  >
                    Screener ({screeners.length})
                  </span>
                )}
                {request.hasSlotCredentials && (
                  <span className="testing-chip">Private Slot Credentials Provided</span>
                )}
                {request.benchEarlyAccessActive && (
                  <span
                    className="testing-chip is-info"
                    title="First 24 hours reserved for testers the creator previously saved to their bench."
                  >
                    Saved Bench Early Access
                  </span>
                )}
                {request.targetKind === "glint" && (
                  <span className="testing-chip is-info">
                    Min {Math.round(request.minGlintSeconds / 60)}m verified Glint playtime
                  </span>
                )}
                <span
                  className="testing-chip"
                  title={
                    request.visibility === "invite_only"
                      ? "Only testers with an invite code or allowlisted email can access this test."
                      : "Listed publicly in the Foundry playtesting directory."
                  }
                >
                  {request.visibility === "invite_only" ? "Invite-Only Test" : "Public Listing"}
                </span>
              </div>
            </section>

            {request.knownIssues && request.knownIssues.length > 0 && (
              <section className="testing-panel" aria-labelledby="detail-known-issues-heading">
                <h2 id="detail-known-issues-heading">
                  Known Issues ({request.knownIssues.length})
                </h2>
                <p className="testing-muted">
                  Already tracked by the creator. Skip filing duplicate bug reports for these.
                </p>
                <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
                  {request.knownIssues.map((issue, idx) => (
                    <li key={idx} className="testing-muted">
                      {issue}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="testing-panel" aria-labelledby="detail-scenarios-heading">
              <h2 id="detail-scenarios-heading">
                Curated Test Tasks ({request.scenarios.length})
              </h2>
              <p className="testing-muted">
                {request.sequentialTasks
                  ? "Sequential Blind-Step Mode is active: you will reveal and complete tasks one step at a time inside the workbench."
                  : "Every required task enforces the creator's character floor, response format, and proof rules. Copy-pasting instructions or uploading reused screenshots is blocked automatically."}
              </p>
              <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 12 }}>
                {request.scenarios.map(scenario => (
                  <li key={scenario.id} className="testing-subpanel">
                    <div className="testing-row-between">
                      <strong>{scenario.title}</strong>
                      <div className="testing-row" style={{ gap: 6 }}>
                        <span className={`testing-chip ${scenario.required ? "is-info" : ""}`}>
                          {scenario.required ? "Required" : "Optional"}
                        </span>
                        <span className="testing-chip">
                          {SCENARIO_RESPONSE_TYPE_LABELS[scenario.responseType]}
                        </span>
                        <span className="testing-chip testing-num">
                          {scenario.maxChars
                            ? `${scenario.minChars}-${scenario.maxChars} chars`
                            : `${scenario.minChars}+ chars`}
                        </span>
                        {scenario.evidenceType !== "none" && (
                          <span className="testing-chip is-warning">
                            {SCENARIO_EVIDENCE_TYPE_LABELS[scenario.evidenceType]}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                      {scenario.instructions}
                    </p>
                    {scenario.expectedOutcome && (
                      <p className="testing-muted">
                        <strong>Check for:</strong> {scenario.expectedOutcome}
                      </p>
                    )}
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

              {isPaid && (
                <div className="testing-subpanel">
                  <strong>Direct Creator-to-Tester Payout (0% Foundry Fee)</strong>
                  <p className="testing-muted">
                    When you submit your report, the creator previews a randomized 50% sample and pays {formatCents(request.bountyPerTesterCents)} directly to your connected Stripe account to unlock the rest. Creators have 72 hours; refusing or ghosting permanently bans them from paid tests.
                  </p>
                </div>
              )}

              {needsPayoutSetup && (
                <div className="testing-banner is-warning">
                  <strong>Connect Stripe to Claim Paid Tests</strong>
                  <p>
                    {payoutReadiness?.reason ||
                      "Connect your Stripe account once so creators can pay you directly at 0% Foundry fee. No separate identity check is required to take tests."}
                  </p>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      disabled={payoutOpening}
                      onClick={() => void handleSetupPayouts()}
                    >
                      {payoutOpening ? "Opening Stripe..." : "Connect Stripe Account"}
                    </button>
                  </div>
                </div>
              )}

              {person &&
                !isCreator &&
                !viewerClaim &&
                request.recordingRequirement &&
                request.recordingRequirement !== "optional" && (
                  <div className="testing-subpanel testing-stack-sm">
                    <div className="testing-row-between">
                      <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <Microphone size={14} aria-hidden="true" />
                        Pre-Claim Mic &amp; Browser Check
                      </strong>
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={preflightState === "checking"}
                        onClick={() => void runMicBrowserPreflight()}
                      >
                        {preflightState === "checking" ? "Checking (2s)..." : "Test Mic & Browser"}
                      </button>
                    </div>
                    {preflightMessage && (
                      <p
                        className={
                          preflightState === "failed"
                            ? "testing-char-meter is-over"
                            : preflightState === "passed"
                              ? "testing-char-meter is-valid"
                              : "testing-muted"
                        }
                        role="status"
                      >
                        {preflightMessage}
                      </p>
                    )}
                  </div>
                )}

              {person && !isCreator && !viewerClaim && screeners.length > 0 && (
                <div className="testing-subpanel testing-stack-sm" aria-label="Pre-claim screener">
                  <strong>Pre-Claim Screener (1 Attempt)</strong>
                  {request.viewerScreenerFailed ? (
                    <div className="testing-banner is-error" role="status">
                      <strong>Did Not Qualify</strong>
                      <p>
                        Your screener answers did not match this test&apos;s criteria. Retries are locked on this request.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="testing-muted">
                        Answer honestly. Incorrect answers lock retries on this request.
                      </p>
                      {screeners.map((q, qIdx) => (
                        <fieldset
                          key={q.id}
                          style={{ border: 0, margin: 0, padding: 0, display: "grid", gap: 6 }}
                        >
                          <legend style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>
                            {qIdx + 1}. {q.prompt}
                          </legend>
                          {q.options.map((opt, oIdx) => (
                            <label
                              key={oIdx}
                              className="testing-task-toggle"
                              style={{ minHeight: "auto", padding: "6px 10px" }}
                            >
                              <input
                                type="radio"
                                name={`screener-${q.id}`}
                                checked={screenerAnswers[q.id] === oIdx}
                                onChange={() =>
                                  setScreenerAnswers(prev => ({ ...prev, [q.id]: oIdx }))
                                }
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </fieldset>
                      ))}
                    </>
                  )}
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
                <div className="testing-row">
                  <Link
                    className="button"
                    to={authenticationPath(
                      "/register",
                      "foundry",
                      location.pathname + location.search
                    )}
                  >
                    Create Account to Claim
                  </Link>
                  <Link
                    className="button subtle"
                    to={authenticationPath(
                      "/sign-in",
                      "foundry",
                      location.pathname + location.search
                    )}
                  >
                    Sign In
                  </Link>
                </div>
              ) : request.status === "open" && request.openSlots === 0 ? (
                <button
                  type="button"
                  className="button subtle"
                  disabled={waitlistBusy}
                  onClick={() => void handleToggleWaitlist()}
                >
                  {request.viewerWaitlisted ? (
                    <>
                      <Check size={15} aria-hidden="true" />
                      Waitlist Alert Active (Click to Remove)
                    </>
                  ) : (
                    <>
                      <Bell size={15} aria-hidden="true" />
                      {waitlistBusy ? "Updating..." : "Notify Me If a Slot Opens"}
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  className="button"
                  disabled={!canClaim || claiming}
                  onClick={() => void handleClaim()}
                >
                  {claiming
                    ? "Claiming Slot..."
                    : request.viewerScreenerFailed
                      ? "Screener Locked"
                      : screeners.length > 0 && !allScreenersAnswered
                        ? "Answer Screener to Claim"
                        : isUnreliable
                      ? "Locked (Unreliable)"
                      : isUnprovenOnPaid
                        ? "Earn Proven Rank First"
                        : needsPayoutSetup
                          ? "Connect Stripe First"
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
