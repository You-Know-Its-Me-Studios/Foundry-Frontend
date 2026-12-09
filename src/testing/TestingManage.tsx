import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowSquareOut,
  Check,
  Clock,
  Copy,
  Kanban,
  Plus,
  Warning
} from "@/components/icons";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, Empty, ErrorBox, Field, Modal, PageHead } from "../components/ui";
import { isRequestCancelled } from "../services/connection";
import { profilePath } from "../domain/profile-path";
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  REJECTION_REASON_LABELS,
  formatCents,
  formatCompletionRate,
  formatCountdown,
  formatDurationClock,
  formatQualityScore,
  formatTargetBadge,
  hasTesterClaimHistory,
  hasTesterRatings,
  testingApi,
  type AlloyHubOption,
  type ManageSubmissionsResponse,
  type ManagedSubmissionItem,
  type TestInviteCode,
  type TestRejectionReason
} from "../services/testing";
import {
  PackageXRaySafetyCard,
  RequestStatusBadge,
  StarRatingInput,
  SubmissionMediaCard,
  TierBadge
} from "./shared";
import "./testing.css";

const REJECTION_OPTIONS = Object.keys(REJECTION_REASON_LABELS) as TestRejectionReason[];

export function TestingManage() {
  const { id = "" } = useParams();
  const { toast } = useApp();

  const [data, setData] = useState<ManageSubmissionsResponse | null>(null);
  const [inviteCodes, setInviteCodes] = useState<TestInviteCode[]>([]);
  const [alloyHubs, setAlloyHubs] = useState<AlloyHubOption[]>([]);
  const [selectedHubId, setSelectedHubId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | string>();

  // Per-submission approval rating/note drafts
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<ManagedSubmissionItem | null>(null);
  const [rejectReason, setRejectReason] = useState<TestRejectionReason>("wrong_app_or_blank_media");
  const [rejectNote, setRejectNote] = useState("");

  // Close & refund modal
  const [showCloseModal, setShowCloseModal] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!id) return;
      setError(undefined);
      try {
        const [subs, detail, hubs] = await Promise.all([
          testingApi.submissions(id, signal),
          testingApi.get(id, signal).catch(() => null),
          testingApi.listMyAlloyHubs(signal)
        ]);
        if (signal?.aborted) return;
        setData(subs);
        setInviteCodes(subs.inviteCodes || detail?.inviteCodes || []);
        setAlloyHubs(hubs);
        setSelectedHubId(prev => prev || subs.request.alloyHubId || hubs[0]?.id || "");
      } catch (err) {
        if (isRequestCancelled(err) || signal?.aborted) return;
        setError(err instanceof Error ? err : "Could not load creator review desk.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    setLoading(true);
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    document.title = data?.request
      ? `Manage: ${data.request.title} · Foundry Testing`
      : "Manage Test Request · Foundry Testing";
  }, [data?.request]);

  async function handleApprove(item: ManagedSubmissionItem) {
    const key = `approve:${item.id}`;
    if (actionBusy) return;
    setActionBusy(key);
    setError(undefined);
    try {
      const rating = ratings[item.id] ?? 5;
      const note = (notes[item.id] || "").trim();
      await testingApi.reviewSubmission(item.id, {
        decision: "approve",
        rating,
        ...(note ? { note } : {})
      });
      toast(
        item.isPaid
          ? "Submission approved. Payout queued and tester merit rank updated."
          : "Submission approved and tester merit rank updated."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not approve submission.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleRejectConfirm() {
    if (!rejectTarget || actionBusy) return;
    if (rejectNote.trim().length < 10) {
      setError("Provide at least 10 characters explaining the objective non-delivery.");
      return;
    }
    setActionBusy(`reject:${rejectTarget.id}`);
    setError(undefined);
    try {
      await testingApi.reviewSubmission(rejectTarget.id, {
        decision: "reject",
        reason: rejectReason,
        note: rejectNote.trim()
      });
      setRejectTarget(null);
      setRejectNote("");
      toast("Rejection recorded. Tester has 48 hours to appeal.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not record rejection.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleExportKanban(submissionId: string, bugId: string) {
    const key = `kanban:${submissionId}:${bugId}`;
    if (actionBusy) return;
    const targetHub = data?.request.alloyHubId || selectedHubId;
    if (!targetHub) {
      setError("Select an Alloy Hub to export bugs to Kanban.");
      return;
    }
    setActionBusy(key);
    setError(undefined);
    try {
      const res = await testingApi.exportBugToKanban(submissionId, bugId, {
        alloyHubId: targetHub,
        column: "backlog"
      });
      toast(`Exported to Alloy Kanban (${res.task?.title || res.bug.summary}).`);
      setData(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map(sub =>
            sub.id !== submissionId
              ? sub
              : {
                  ...sub,
                  bugs: sub.bugs.map(b =>
                    b.id !== bugId
                      ? b
                      : {
                          ...b,
                          alloyTaskId: res.bug.alloyTaskId || res.task?.id || "exported",
                          alloyHubId: res.bug.alloyHubId || targetHub
                        }
                  )
                }
          )
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err : "Could not export bug to Alloy Kanban.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleResume() {
    if (!data || actionBusy) return;
    setActionBusy("resume");
    setError(undefined);
    try {
      await testingApi.resume(data.request.id);
      toast("Test request resumed and open for new claims.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not resume test request.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleClose() {
    if (!data || actionBusy) return;
    setActionBusy("close");
    setError(undefined);
    try {
      const res = await testingApi.close(data.request.id);
      setShowCloseModal(false);
      toast(
        res.refund && res.refund.refundedCents > 0
          ? `Request closed. Refunded ${formatCents(res.refund.refundedCents)} in unclaimed bounty principal.`
          : "Test request closed."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not close test request.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleGenerateInviteCodes() {
    if (!data || actionBusy) return;
    setActionBusy("invites");
    setError(undefined);
    try {
      const res = await testingApi.generateInviteCodes(data.request.id, { count: 5, maxUses: 1 });
      setInviteCodes(res.inviteCodes);
      toast(`Generated ${res.added.length} new invite codes.`);
    } catch (err) {
      setError(err instanceof Error ? err : "Could not generate invite codes.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleUploadReplacementBuild(file: File | null) {
    if (!data || !file || actionBusy) return;
    setActionBusy("upload-build");
    setError(undefined);
    try {
      await testingApi.uploadBuild(data.request.id, file);
      toast("Build uploaded and queued for Package X-Ray inspection.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not upload build.");
    } finally {
      setActionBusy(null);
    }
  }

  if (loading) {
    return (
      <PageFrame>
        <ContentLoading label="Loading creator review desk..." />
      </PageFrame>
    );
  }

  if (!data) {
    return (
      <PageFrame>
        <div className="testing-root">
          <ErrorBox error={error || "Manage view unavailable."} retry={() => void load()} />
          <Link className="text-link" to="/workspace/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to My Tests
          </Link>
        </div>
      </PageFrame>
    );
  }

  const { request, escrow, items } = data;
  const isPaid = request.bountyPerTesterCents > 0;
  const canClose = ["open", "paused_broken_build", "pending_funding"].includes(request.status);

  const pendingReviewCents =
    escrow?.pendingReviewCents ??
    items
      .filter(i => i.claim.status === "submitted")
      .reduce((sum, i) => sum + i.claim.bountyCents, 0);
  const fundedCents = escrow?.bountyPoolCents ?? request.poolCents;
  const releasedCents = escrow?.transferredCents ?? 0;
  const refundedCents = escrow?.refundedCents ?? 0;
  const unclaimedCents =
    escrow?.unclaimedCents ??
    Math.max(0, fundedCents - releasedCents - pendingReviewCents - refundedCents);

  return (
    <PageFrame>
      <div className="testing-root">
        <div className="testing-row-between">
          <Link className="text-link" to="/workspace/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to My Tests
          </Link>
          <div className="testing-row">
            <Link className="button subtle small" to={`/testing/${request.id}`}>
              Public Listing
              <ArrowSquareOut size={14} aria-hidden="true" />
            </Link>
            {canClose && (
              <button
                type="button"
                className="button subtle small"
                disabled={Boolean(actionBusy)}
                onClick={() => setShowCloseModal(true)}
              >
                {isPaid ? "Close & Refund Unclaimed" : "Close Request"}
              </button>
            )}
          </div>
        </div>

        <PageHead
          eyebrow={`Creator Review & Triage Desk · v${request.versionLabel}`}
          title={request.title}
          actions={
            <div className="testing-row">
              <span className={`testing-bounty-pill ${isPaid ? "is-paid" : "is-free"}`}>
                {isPaid
                  ? `${formatCents(request.bountyPerTesterCents, true)} / tester · 0% Fee`
                  : "Free ($0)"}
              </span>
              <RequestStatusBadge status={request.status} />
            </div>
          }
        />

        <ErrorBox error={error} />

        {/* Broken build auto-pause banner */}
        {request.status === "paused_broken_build" && (
          <section className="testing-banner is-error" role="alert">
            <div className="testing-row-between">
              <div>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Warning size={16} aria-hidden="true" />
                  Request Paused: Broken Build Circuit Breaker ({request.brokenFlagsCount} Flags)
                </strong>
                <p>
                  Two or more independent testers flagged this build as broken. Fix the hosted build or upload a replacement binary, then resume to reopen claims.
                </p>
              </div>
              <button
                type="button"
                className="button small"
                disabled={actionBusy === "resume"}
                onClick={() => void handleResume()}
              >
                {actionBusy === "resume" ? "Resuming..." : "Resume Paused Build"}
              </button>
            </div>
          </section>
        )}

        {/* Live Escrow Ledger / Slot Bar */}
        <section className="testing-panel" aria-label="Escrow and slot ledger">
          <div className="testing-row-between">
            <h2>{isPaid ? "Live Escrow Ledger" : "Slot Progress"}</h2>
            <span className="testing-muted testing-num">
              {request.completedSlots} completed · {request.claimedSlots} active · {request.openSlots}{" "}
              open ({request.totalSlots} total)
            </span>
          </div>

          {isPaid ? (
            <div className="testing-escrow-grid">
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Funded Pool</span>
                <strong className="testing-stat-value">{formatCents(fundedCents)}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Released / Queued</span>
                <strong className="testing-stat-value">{formatCents(releasedCents)}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Pending Review</span>
                <strong className="testing-stat-value">{formatCents(pendingReviewCents)}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">
                  {refundedCents > 0 ? "Refunded / Unclaimed" : "Unclaimed"}
                </span>
                <strong className="testing-stat-value">
                  {refundedCents > 0
                    ? `${formatCents(refundedCents)} refunded`
                    : formatCents(unclaimedCents)}
                </strong>
              </div>
            </div>
          ) : (
            <div className="testing-escrow-grid">
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Total Slots</span>
                <strong className="testing-stat-value">{request.totalSlots}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Open</span>
                <strong className="testing-stat-value">{request.openSlots}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Submitted</span>
                <strong className="testing-stat-value">{items.length}</strong>
              </div>
              <div className="testing-stat-tile">
                <span className="testing-stat-label">Completed</span>
                <strong className="testing-stat-value">{request.completedSlots}</strong>
              </div>
            </div>
          )}
        </section>

        {/* Binary X-Ray card for APK/ZIP */}
        {(request.targetKind === "apk" || request.targetKind === "desktop_zip") && (
          <section className="testing-panel">
            <div className="testing-row-between">
              <h2>Binary Package ({formatTargetBadge(request)})</h2>
              <label className="button subtle small" style={{ cursor: "pointer" }}>
                <span>{actionBusy === "upload-build" ? "Uploading..." : "Upload New Build"}</span>
                <input
                  type="file"
                  accept={request.targetKind === "apk" ? ".apk" : ".zip"}
                  disabled={Boolean(actionBusy)}
                  onChange={e => {
                    void handleUploadReplacementBuild(e.target.files?.[0] || null);
                    e.target.value = "";
                  }}
                  style={{ display: "none" }}
                />
              </label>
            </div>
            <PackageXRaySafetyCard
              requestId={request.id}
              scanState={request.buildScanState}
              xraySummary={request.xraySummary}
              canDownload
            />
          </section>
        )}

        {/* Invite Codes for Invite-Only Requests */}
        {request.visibility === "invite_only" && (
          <section className="testing-panel" aria-labelledby="manage-invites-heading">
            <div className="testing-row-between">
              <div>
                <h2 id="manage-invites-heading">Private Invite Codes</h2>
                <p className="testing-muted">
                  Testers redeem codes at My Tests (/workspace/testing). Invite-only vaults carry 0 public rank weight.
                </p>
              </div>
              <button
                type="button"
                className="button subtle small"
                disabled={actionBusy === "invites"}
                onClick={() => void handleGenerateInviteCodes()}
              >
                <Plus size={14} aria-hidden="true" />
                {actionBusy === "invites" ? "Generating..." : "Generate 5 Codes"}
              </button>
            </div>

            {inviteCodes.length === 0 ? (
              <p className="testing-muted">No invite codes generated yet.</p>
            ) : (
              <div className="testing-table-wrap">
                <table className="testing-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Uses</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inviteCodes.map(entry => (
                      <tr key={entry.code}>
                        <td className="testing-mono">{entry.code}</td>
                        <td className="testing-num">
                          {entry.uses} / {entry.maxUses}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="button subtle small"
                            onClick={() => {
                              void navigator.clipboard?.writeText(entry.code);
                              toast(`Copied ${entry.code}`);
                            }}
                          >
                            <Copy size={13} aria-hidden="true" />
                            Copy
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Alloy Hub Selector if request has bugs and no pre-linked hub */}
        {!request.alloyHubId && alloyHubs.length > 0 && (
          <div className="testing-subpanel">
            <div className="testing-row-between">
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Kanban size={16} aria-hidden="true" />
                Alloy Hub Target for 1-Click Bug Export
              </strong>
              <select
                aria-label="Target Alloy Hub for Kanban export"
                value={selectedHubId}
                onChange={e => setSelectedHubId(e.target.value)}
                style={{ minHeight: 34 }}
              >
                {alloyHubs.map(hub => (
                  <option key={hub.id} value={hub.id}>
                    {hub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Submissions Queue */}
        <section className="testing-stack" aria-labelledby="manage-submissions-heading">
          <h2 id="manage-submissions-heading">Tester Submissions ({items.length})</h2>

          {items.length === 0 ? (
            <Empty
              icon="files"
              title="No submissions yet"
              body="Once testers claim slots and submit Proof-of-Work reports, they appear here for review and Kanban triage."
            />
          ) : (
            items.map(item => {
              const awaitingReview = item.claim.status === "submitted";
              const chosenRating = ratings[item.id] ?? 5;
              const chosenNote = notes[item.id] ?? "";
              return (
                <article key={item.id} className="testing-panel" aria-label={`Submission by ${item.tester.name}`}>
                  <div className="testing-row-between">
                    <div className="testing-row">
                      <Link className="text-link" to={profilePath(item.tester)}>
                        <strong>{item.tester.name}</strong> (@{item.tester.handle})
                      </Link>
                      <TierBadge tier={item.testerReputation.tier} />
                      <span className="testing-chip testing-num">
                        {hasTesterRatings(item.testerReputation)
                          ? `Score ${formatQualityScore(item.testerReputation)}`
                          : "Unrated"}
                      </span>
                      {hasTesterClaimHistory(item.testerReputation) && (
                        <span className="testing-chip testing-num">
                          {formatCompletionRate(item.testerReputation)} completion
                        </span>
                      )}
                    </div>

                    <div className="testing-row">
                      {awaitingReview && item.claim.reviewDeadlineAt && (
                        <span className="testing-chip is-warning testing-num">
                          <Clock size={12} aria-hidden="true" />
                          Auto-release in {formatCountdown(item.claim.reviewDeadlineAt)}
                        </span>
                      )}
                      <span
                        className={`testing-chip ${
                          item.claim.status === "approved" || item.claim.status === "auto_approved"
                            ? "is-success"
                            : item.claim.status.startsWith("rejected")
                              ? "is-error"
                              : "is-info"
                        }`}
                      >
                        {item.claim.status.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>

                  {/* Verified Glint playtime, crashes & environment */}
                  <div className="testing-row">
                    {request.targetKind === "glint" && (
                      <span className="testing-chip is-info testing-num">
                        Verified Glint Playtime: {formatDurationClock(item.verifiedGlintSeconds)}
                      </span>
                    )}
                    {item.environment.os && (
                      <span className="testing-chip">{item.environment.os}</span>
                    )}
                    {item.environment.browser && (
                      <span className="testing-chip">{item.environment.browser}</span>
                    )}
                    {item.environment.viewport && (
                      <span className="testing-chip testing-mono">
                        {item.environment.viewport}
                      </span>
                    )}
                  </div>

                  {item.crashes.length > 0 && (
                    <div className="testing-banner is-warning">
                      <strong>Auto-Attached Glint Crashes ({item.crashes.length})</strong>
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {item.crashes.map(crash => (
                          <li key={crash.id} className="testing-mono">
                            {crash.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Scenario Results */}
                  <div className="testing-stack-sm">
                    <strong>Scenario Results</strong>
                    {item.scenarioResults.map((result, idx) => {
                      const scenario = request.scenarios.find(s => s.id === result.scenarioId);
                      return (
                        <div key={result.scenarioId} className="testing-subpanel">
                          <div className="testing-row-between">
                            <strong>
                              {idx + 1}. {scenario?.title || result.scenarioId}
                            </strong>
                            <span
                              className={`testing-chip ${
                                result.verdict === "pass"
                                  ? "is-success"
                                  : result.verdict === "fail"
                                    ? "is-error"
                                    : "is-warning"
                              }`}
                            >
                              {result.verdict.toUpperCase()}
                            </span>
                          </div>
                          <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                            {result.note}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Media Proof Playback */}
                  {item.mediaIds.length > 0 && (
                    <div className="testing-stack-sm">
                      <strong>Attached Proof ({item.mediaIds.length})</strong>
                      <div className="testing-media-grid">
                        {item.mediaIds.map(mediaId => {
                          const meta = item.media?.find(entry => entry.id === mediaId);
                          return (
                            <SubmissionMediaCard
                              key={mediaId}
                              mediaId={mediaId}
                              knownMime={meta?.mime}
                              knownName={meta?.name}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Structured Bugs with 1-Click Alloy Kanban Export */}
                  {item.bugs.length > 0 && (
                    <div className="testing-stack-sm">
                      <strong>Reported Bugs &amp; Friction ({item.bugs.length})</strong>
                      {item.bugs.map(bug => {
                        const exportKey = `kanban:${item.id}:${bug.id}`;
                        return (
                          <div key={bug.id} className="testing-bug-card">
                            <div className="testing-row-between">
                              <div className="testing-row">
                                <span className="testing-chip">
                                  {BUG_CATEGORY_LABELS[bug.category]}
                                </span>
                                <span className="testing-chip is-warning">
                                  {BUG_SEVERITY_LABELS[bug.severity]}
                                </span>
                                <strong>{bug.summary}</strong>
                                {bug.clipTimestampSec !== undefined && (
                                  <span className="testing-chip testing-mono">
                                    @{formatDurationClock(bug.clipTimestampSec)}
                                  </span>
                                )}
                              </div>

                              {bug.alloyTaskId ? (
                                <span className="testing-chip is-success">
                                  <Check size={13} aria-hidden="true" />
                                  Alloy Kanban Task: {bug.alloyTaskId}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="button subtle small"
                                  disabled={
                                    actionBusy === exportKey ||
                                    (!request.alloyHubId && !selectedHubId)
                                  }
                                  onClick={() => void handleExportKanban(item.id, bug.id)}
                                >
                                  <Kanban size={14} aria-hidden="true" />
                                  {actionBusy === exportKey
                                    ? "Exporting..."
                                    : "Send to Alloy Kanban"}
                                </button>
                              )}
                            </div>
                            <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                              {bug.reproSteps}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Review Controls */}
                  {awaitingReview ? (
                    <div className="testing-subpanel" aria-label={`Review submission ${item.id}`}>
                      <div className="testing-row-between">
                        <div>
                          <strong>Approve &amp; Rate (1 to 5 Stars)</strong>
                          <p className="testing-muted">
                            Rating never withholds payment. Approving queues full bounty payout immediately; low ratings (1-2*) lower the tester&apos;s merit rank.
                          </p>
                        </div>
                        <StarRatingInput
                          label={`Rating for ${item.tester.name}`}
                          value={chosenRating}
                          onChange={next => setRatings(prev => ({ ...prev, [item.id]: next }))}
                        />
                      </div>

                      <textarea
                        rows={2}
                        aria-label={`Review feedback for ${item.tester.name}`}
                        value={chosenNote}
                        onChange={e => setNotes(prev => ({ ...prev, [item.id]: e.target.value }))}
                        placeholder="Optional feedback for the tester"
                      />

                      <div className="testing-row-between">
                        <button
                          type="button"
                          className="button small"
                          disabled={Boolean(actionBusy)}
                          onClick={() => void handleApprove(item)}
                        >
                          {actionBusy === `approve:${item.id}`
                            ? "Approving..."
                            : `Approve & Rate (${chosenRating}*)`}
                        </button>
                        <button
                          type="button"
                          className="button subtle small"
                          disabled={Boolean(actionBusy)}
                          onClick={() => {
                            setRejectTarget(item);
                            setRejectReason("wrong_app_or_blank_media");
                            setRejectNote("");
                          }}
                        >
                          Reject (Objective Non-Delivery)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="testing-subpanel">
                      {item.creatorRating !== undefined && (
                        <strong>
                          Approved · Rated {item.creatorRating}/5*
                          {item.autoApproved ? " (Auto-Approved at 5-day deadline)" : ""}
                        </strong>
                      )}
                      {item.creatorRatingNote && (
                        <p className="testing-muted">{item.creatorRatingNote}</p>
                      )}
                      {item.creatorRejection && (
                        <>
                          <strong>
                            Rejected: {REJECTION_REASON_LABELS[item.creatorRejection.reason]}
                          </strong>
                          <p className="testing-muted">{item.creatorRejection.note}</p>
                        </>
                      )}
                      {item.testerAppeal && (
                        <p className="testing-muted">
                          Tester Appeal ({item.testerAppeal.status}): {item.testerAppeal.note}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>

        {/* Strict 4-Enum Rejection Modal */}
        {rejectTarget && (
          <Modal
            title="Reject Submission (Objective Non-Delivery Only)"
            onClose={() => setRejectTarget(null)}
          >
            <div className="testing-stack">
              <p className="testing-muted">
                Rejections are strictly for objective non-delivery. If the tester delivered real Proof of Work that was merely thin or unpolished, use Approve &amp; Rate (1-2*) instead. Testers get a 48-hour appeal window; bad-faith rejections carry a Creator Wage-Theft Strike.
              </p>

              <Field label="Objective Non-Delivery Reason" name="rejectReason" required>
                <select
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value as TestRejectionReason)}
                >
                  {REJECTION_OPTIONS.map(code => (
                    <option key={code} value={code}>
                      {REJECTION_REASON_LABELS[code]}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Specific Evidence Note (min 10 characters)"
                name="rejectNote"
                required
              >
                <textarea
                  rows={3}
                  value={rejectNote}
                  onChange={e => setRejectNote(e.target.value)}
                  placeholder="Cite the exact missing proof, wrong app shown, or copied filler."
                  required
                />
              </Field>

              <div className="testing-row">
                <button
                  type="button"
                  className="button"
                  disabled={Boolean(actionBusy)}
                  onClick={() => void handleRejectConfirm()}
                >
                  {actionBusy?.startsWith("reject:") ? "Rejecting..." : "Confirm Rejection"}
                </button>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => setRejectTarget(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* Close & Refund Confirmation Modal */}
        {showCloseModal && (
          <Modal
            title={isPaid ? "Close Request & Refund Unclaimed Principal" : "Close Test Request"}
            onClose={() => setShowCloseModal(false)}
          >
            <div className="testing-stack">
              <p className="testing-muted">
                {isPaid
                  ? `Closing stops new claims immediately and refunds 100% of unclaimed bounty principal (${formatCents(unclaimedCents)}). Already-submitted claims remain eligible for review and payout. Original Stripe card processing fees are non-refundable.`
                  : "Closing stops new claims immediately. Any already-submitted reports stay available for review."}
              </p>
              <div className="testing-row">
                <button
                  type="button"
                  className="button"
                  disabled={actionBusy === "close"}
                  onClick={() => void handleClose()}
                >
                  {actionBusy === "close" ? "Closing..." : "Confirm Close"}
                </button>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => setShowCloseModal(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </PageFrame>
  );
}
