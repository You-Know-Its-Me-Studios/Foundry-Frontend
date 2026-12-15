import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowSquareOut,
  Check,
  Clock,
  Copy,
  DownloadSimple,
  Kanban,
  LockSimple,
  Plus,
  SquaresFour,
  UserPlus,
  Warning
} from "@/components/icons";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { AssetActionRail, AssetEditorShell } from "../components/AssetActionRail";
import { ContentLoading, Empty, ErrorBox, Field, Modal, PageHead } from "../components/ui";
import { isRequestCancelled } from "../services/connection";
import { profilePath } from "../domain/profile-path";
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  REJECTION_REASON_LABELS,
  TESTING_LIMITS,
  formatCents,
  formatCompletionRate,
  formatCountdown,
  formatDurationClock,
  formatElapsedHuman,
  formatQualityScore,
  formatTargetBadge,
  hasTesterClaimHistory,
  hasTesterRatings,
  testingApi,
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
import { SessionRecordingPlayer } from "./SessionRecordingPlayer";
import "./testing.css";

const REJECTION_OPTIONS = Object.keys(REJECTION_REASON_LABELS) as TestRejectionReason[];

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function triggerClientDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TestingManage() {
  const { id = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useApp();

  const [data, setData] = useState<ManageSubmissionsResponse | null>(null);
  const [inviteCodes, setInviteCodes] = useState<TestInviteCode[]>([]);
  const [selectedHubId, setSelectedHubId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | string>();
  const [checkoutNotice, setCheckoutNotice] = useState("");

  // Per-submission approval rating/note drafts
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"tester" | "matrix">("tester");

  // Free rejection modal state
  const [rejectTarget, setRejectTarget] = useState<ManagedSubmissionItem | null>(null);
  const [rejectReason, setRejectReason] = useState<TestRejectionReason>("wrong_app_or_blank_media");
  const [rejectNote, setRejectNote] = useState("");

  // Paid One-Strike Refuse-to-Pay modal state
  const [refuseTarget, setRefuseTarget] = useState<ManagedSubmissionItem | null>(null);
  const [refuseAckChecked, setRefuseAckChecked] = useState(false);
  const [refuseNote, setRefuseNote] = useState("");

  // Close request modal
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

  // Confirm Stripe Hosted Checkout return (?paid=<submissionId>) or handle ?cancelled=<submissionId>.
  useEffect(() => {
    const paidSubId = searchParams.get("paid");
    const cancelledSubId = searchParams.get("cancelled");
    if (!paidSubId && !cancelledSubId) return;

    const cleanParams = new URLSearchParams(searchParams);
    cleanParams.delete("paid");
    cleanParams.delete("cancelled");
    setSearchParams(cleanParams, { replace: true });

    if (cancelledSubId) {
      setCheckoutNotice(
        "Stripe Checkout was cancelled. The submission stays partially masked until you complete payment within the 72-hour window."
      );
      return;
    }
    if (paidSubId) {
      setActionBusy(`confirm:${paidSubId}`);
      void testingApi
        .confirmSubmissionPayment(paidSubId)
        .then(res => {
          if (res.paid) {
            toast("Payment confirmed. 100% of the report is now unlocked.");
          } else {
            setCheckoutNotice("Payment is still processing with Stripe. Refresh shortly.");
          }
          return load();
        })
        .catch(err => {
          setError(err instanceof Error ? err : "Could not confirm payment status.");
        })
        .finally(() => setActionBusy(null));
    }
  }, [searchParams, setSearchParams, load, toast]);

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

  async function handleApproveFree(item: ManagedSubmissionItem) {
    const key = `approve:${item.id}`;
    if (actionBusy) return;
    const rating = ratings[item.id] ?? 5;
    const note = (notes[item.id] || "").trim();
    if (rating <= 2 && note.length < TESTING_LIMITS.minLowRatingNoteChars) {
      setError(
        `1-2 star ratings require an explanation of at least ${TESTING_LIMITS.minLowRatingNoteChars} characters.`
      );
      return;
    }
    setActionBusy(key);
    setError(undefined);
    try {
      await testingApi.reviewSubmission(item.id, {
        decision: "approve",
        rating,
        ...(note ? { note } : {})
      });
      toast("Submission approved and tester merit rank updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not approve submission.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handlePayAndUnlock(item: ManagedSubmissionItem) {
    const key = `pay:${item.id}`;
    if (actionBusy) return;
    const rating = ratings[item.id] ?? 5;
    const note = (notes[item.id] || "").trim();
    if (rating <= 2 && note.length < TESTING_LIMITS.minLowRatingNoteChars) {
      setError(
        `1-2 star ratings require an explanation of at least ${TESTING_LIMITS.minLowRatingNoteChars} characters.`
      );
      return;
    }
    setActionBusy(key);
    setError(undefined);
    try {
      const res = await testingApi.paySubmission(item.id, {
        rating,
        ...(note ? { note } : {})
      });
      window.location.assign(res.url);
    } catch (err) {
      setError(err instanceof Error ? err : "Could not launch Stripe Checkout.");
      setActionBusy(null);
    }
  }

  async function handleUpdateTesterList(
    testerId: string,
    testerHandle: string,
    action: "bench" | "block" | "remove"
  ) {
    const key = `list:${testerId}:${action}`;
    if (actionBusy) return;
    setActionBusy(key);
    setError(undefined);
    try {
      await testingApi.updateList({ testerId, action });
      setData(prev => {
        if (!prev) return prev;
        const nextStatus = action === "remove" ? null : action === "bench" ? "bench" : "blocked";
        return {
          ...prev,
          items: prev.items.map(sub =>
            sub.testerId === testerId ? { ...sub, creatorListStatus: nextStatus } : sub
          )
        };
      });
      toast(
        action === "bench"
          ? `Added @${testerHandle} to your Saved Bench.`
          : action === "block"
            ? `Blocked @${testerHandle} from future tests.`
            : `Removed @${testerHandle} from your list.`
      );
    } catch (err) {
      setError(err instanceof Error ? err : "Could not update tester list.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handlePromoteKnownIssue(summary: string) {
    if (!data || actionBusy) return;
    const key = `ki:${summary}`;
    setActionBusy(key);
    setError(undefined);
    try {
      const res = await testingApi.addKnownIssue(data.request.id, summary);
      setData(prev =>
        prev ? { ...prev, request: { ...prev.request, knownIssues: res.knownIssues } } : prev
      );
      toast("Added to Known Issues list.");
    } catch (err) {
      setError(err instanceof Error ? err : "Could not add known issue.");
    } finally {
      setActionBusy(null);
    }
  }

  function handleExportCsv() {
    if (!data) return;
    const { request: req, items: subs } = data;
    const headers = [
      "Tester",
      "Tier",
      "Status",
      "DurationSec",
      "Device",
      "Browser",
      "TaskIndex",
      "TaskTitle",
      "Outcome",
      "Note"
    ];
    const rows: string[] = [headers.join(",")];
    for (const item of subs) {
      for (let i = 0; i < req.scenarios.length; i++) {
        const sc = req.scenarios[i];
        const res = item.scenarioResults.find(r => r.scenarioId === sc.id);
        const outcome = res?.locked
          ? "LOCKED_UNPAID"
          : res?.skipped
            ? "SKIPPED"
            : res?.verdict
              ? res.verdict.toUpperCase()
              : typeof res?.rating === "number"
                ? `${res.rating}/5`
                : typeof res?.yesNo === "boolean"
                  ? res.yesNo
                    ? "YES"
                    : "NO"
                  : "";
        const note = res?.locked ? "[Locked until paid]" : res?.note || "";
        rows.push(
          [
            `@${item.tester.handle}`,
            item.testerReputation.tier,
            item.claim.status,
            String(item.previewStats?.elapsedSeconds ?? item.elapsedSeconds ?? 0),
            item.environment?.device || "",
            item.environment?.browser || "",
            String(i + 1),
            sc.title,
            outcome,
            note
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    }
    const slug = req.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "test-report";
    triggerClientDownload(`${slug}-v${req.versionLabel}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
    toast("CSV exported.");
  }

  function handleExportMarkdown() {
    if (!data) return;
    const { request: req, items: subs } = data;
    const lines: string[] = [
      `# ${req.title} (v${req.versionLabel})`,
      "",
      `- Submissions: ${subs.length}`,
      `- Target: ${formatTargetBadge(req)}`,
      ""
    ];
    req.scenarios.forEach((sc, idx) => {
      lines.push(`## Task ${idx + 1}: ${sc.title}`);
      lines.push("");
      for (const item of subs) {
        const res = item.scenarioResults.find(r => r.scenarioId === sc.id);
        if (!res) continue;
        if (res.locked) {
          lines.push(`- **@${item.tester.handle}**: [Locked until paid]`);
          continue;
        }
        const badge = res.skipped
          ? "SKIPPED"
          : res.verdict
            ? res.verdict.toUpperCase()
            : typeof res.rating === "number"
              ? `${res.rating}/5`
              : typeof res.yesNo === "boolean"
                ? res.yesNo
                  ? "YES"
                  : "NO"
                : "";
        lines.push(`- **@${item.tester.handle}** (${badge}): ${res.note.replace(/\r?\n/g, " ")}`);
      }
      lines.push("");
    });
    const allUnlockedBugs = subs.flatMap(item =>
      item.bugs
        .filter(b => !b.locked)
        .map(b => ({ tester: item.tester.handle, bug: b }))
    );
    if (allUnlockedBugs.length > 0) {
      lines.push("## Reported Bugs & Friction");
      lines.push("");
      for (const entry of allUnlockedBugs) {
        lines.push(
          `- **[${entry.bug.severity.toUpperCase()} / ${entry.bug.category}] ${entry.bug.summary}** (@${entry.tester}): ${entry.bug.reproSteps.replace(/\r?\n/g, " ")}`
        );
      }
    }
    const slug = req.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "test-report";
    triggerClientDownload(`${slug}-v${req.versionLabel}.md`, lines.join("\n"), "text/markdown;charset=utf-8");
    toast("Markdown report exported.");
  }

  async function handleRefusePaymentConfirm() {
    if (!refuseTarget || !refuseAckChecked || actionBusy) return;
    setActionBusy(`refuse:${refuseTarget.id}`);
    setError(undefined);
    try {
      await testingApi.refuseSubmissionPayment(refuseTarget.id, {
        confirmPermanentBan: true,
        ...(refuseNote.trim() ? { note: refuseNote.trim() } : {})
      });
      setRefuseTarget(null);
      setRefuseAckChecked(false);
      setRefuseNote("");
      toast("Payment refused. Paid testing is now permanently disabled on your account.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not record payment refusal.");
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
      setError("Select an Alloy Hub to export bugs.");
      return;
    }
    setActionBusy(key);
    setError(undefined);
    try {
      const res = await testingApi.exportBugToKanban(submissionId, bugId, {
        alloyHubId: targetHub,
        column: "backlog"
      });
      toast(`Exported to Alloy (${res.task?.title || res.bug.summary}).`);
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
      setError(err instanceof Error ? err : "Could not export bug.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleResume() {
    if (!data || actionBusy) return;
    setActionBusy("resume");
    setError(undefined);
    try {
      const resumed = await testingApi.resume(data.request.id);
      setData(prev => (prev ? { ...prev, request: resumed.request } : prev));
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
      const closed = await testingApi.close(data.request.id);
      setData(prev => (prev ? { ...prev, request: closed.request } : prev));
      setShowCloseModal(false);
      toast("Test request closed. No new claims will be accepted.");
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

  const { request, items, paidTestingBanned } = data;
  const isPaid = request.bountyPerTesterCents > 0;
  const canClose = ["open", "paused_broken_build", "draft"].includes(request.status);
  const awaitingCount = items.filter(i => i.claim.status === "submitted").length;
  const paidCount = items.filter(i => i.paymentStatus === "paid").length;
  const totalPaidCents = items
    .filter(i => i.paymentStatus === "paid")
    .reduce((sum, i) => sum + (i.paidAmountCents ?? i.claim.bountyCents), 0);

  const testingRail = (
    <AssetActionRail
      eyebrow={`Playtest · v${request.versionLabel}`}
      ariaLabel="Playtest summary and actions"
      status={<RequestStatusBadge status={request.status} />}
      summary={[
        { label: "Target", value: formatTargetBadge(request) },
        {
          label: "Bounty",
          value: isPaid ? `${formatCents(request.bountyPerTesterCents, true)} / report` : "Free"
        },
        {
          label: "Slots",
          value: `${request.completedSlots}/${request.totalSlots} done · ${request.openSlots} open`
        },
        {
          label: isPaid ? "Awaiting Payment" : "Awaiting Review",
          value: String(awaitingCount)
        },
        ...(isPaid
          ? [{ label: `Paid (${paidCount})`, value: formatCents(totalPaidCents) }]
          : [])
      ]}
      actions={
        <>
          {request.status === "paused_broken_build" && (
            <button
              type="button"
              className="button"
              disabled={actionBusy === "resume"}
              onClick={() => void handleResume()}
            >
              {actionBusy === "resume" ? "Resuming..." : "Resume Paused Build"}
            </button>
          )}
          <Link className="button subtle" to={`/testing/new?clone=${encodeURIComponent(request.id)}`}>
            <Copy size={14} aria-hidden="true" />
            Clone for New Version
          </Link>
          <Link className="button subtle" to={`/testing/${request.id}`}>
            Public Listing
            <ArrowSquareOut size={14} aria-hidden="true" />
          </Link>
          {items.length > 0 && (
            <div className="asset-rail-actions-row">
              <button type="button" className="button subtle small" onClick={handleExportCsv}>
                <DownloadSimple size={14} aria-hidden="true" />
                Export CSV
              </button>
              <button type="button" className="button subtle small" onClick={handleExportMarkdown}>
                <DownloadSimple size={14} aria-hidden="true" />
                Export Markdown
              </button>
            </div>
          )}
        </>
      }
      footerActions={
        canClose ? (
          <button
            type="button"
            className="asset-rail-footer-link is-danger"
            disabled={Boolean(actionBusy)}
            onClick={() => setShowCloseModal(true)}
          >
            Close Request
          </button>
        ) : undefined
      }
    />
  );

  return (
    <PageFrame>
      <div className="testing-root">
        <Link className="text-link" to="/workspace/testing">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to My Tests
        </Link>

        <PageHead
          eyebrow={`Creator Review Desk · v${request.versionLabel}`}
          title={request.title}
        />

        <AssetEditorShell rail={testingRail}>
        <ErrorBox error={error} />

        {checkoutNotice && (
          <div className="testing-banner is-warning" role="status">
            <strong>Checkout Incomplete</strong>
            <p>{checkoutNotice}</p>
          </div>
        )}

        {paidTestingBanned && (
          <div className="testing-banner is-error" role="alert">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Warning size={16} aria-hidden="true" />
              Paid Testing Permanently Disabled on Your Account
            </strong>
            <p>
              Under the One-Strike Rule, your account is permanently banned from creating paid tests. Open paid requests have been closed.
            </p>
          </div>
        )}

        {/* Broken build auto-pause banner */}
        {request.status === "paused_broken_build" && (
          <section className="testing-banner is-error" role="alert">
            <div>
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Warning size={16} aria-hidden="true" />
                Request Paused: Broken Build Circuit Breaker ({request.brokenFlagsCount} Flags)
              </strong>
              <p>
                Two or more independent testers flagged this build as broken. Fix the hosted build or upload a replacement binary, then resume from the action panel to reopen claims.
              </p>
            </div>
          </section>
        )}

        {/* Slot & Payment Progress */}
        <section className="testing-panel" aria-label="Slot and payment progress">
          <div className="testing-row-between">
            <h2>{isPaid ? "Slot & Direct Payment Progress" : "Slot Progress"}</h2>
            <span className="testing-muted testing-num">
              {request.completedSlots} completed · {request.claimedSlots} claimed · {request.openSlots}{" "}
              open ({request.totalSlots} total)
            </span>
          </div>

          <div className="testing-escrow-grid">
            <div className="testing-stat-tile">
              <span className="testing-stat-label">Total Slots</span>
              <strong className="testing-stat-value">{request.totalSlots}</strong>
            </div>
            <div className="testing-stat-tile">
              <span className="testing-stat-label">Open Slots</span>
              <strong className="testing-stat-value">{request.openSlots}</strong>
            </div>
            <div className="testing-stat-tile">
              <span className="testing-stat-label">
                {isPaid ? "Awaiting Payment" : "Awaiting Review"}
              </span>
              <strong className="testing-stat-value">{awaitingCount}</strong>
            </div>
            <div className="testing-stat-tile">
              <span className="testing-stat-label">
                {isPaid ? `Paid (${paidCount})` : "Completed"}
              </span>
              <strong className="testing-stat-value">
                {isPaid ? formatCents(totalPaidCents) : request.completedSlots}
              </strong>
            </div>
          </div>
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

        {/* Known Issues summary */}
        {request.knownIssues && request.knownIssues.length > 0 && (
          <section className="testing-panel" aria-labelledby="manage-known-issues-heading">
            <h2 id="manage-known-issues-heading">
              Known Issues Shown to Testers ({request.knownIssues.length})
            </h2>
            <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>
              {request.knownIssues.map((issue, idx) => (
                <li key={idx} className="testing-muted">
                  {issue}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Submissions Queue */}
        <section className="testing-stack" aria-labelledby="manage-submissions-heading">
          <div className="testing-row-between">
            <h2 id="manage-submissions-heading">Tester Submissions ({items.length})</h2>
            {items.length > 0 && (
              <div className="testing-pills" role="group" aria-label="Submissions layout">
                <button
                  type="button"
                  className="testing-pill"
                  aria-pressed={viewMode === "tester"}
                  onClick={() => setViewMode("tester")}
                >
                  By Tester
                </button>
                <button
                  type="button"
                  className="testing-pill"
                  aria-pressed={viewMode === "matrix"}
                  onClick={() => setViewMode("matrix")}
                >
                  <SquaresFour size={13} aria-hidden="true" />
                  By Task Matrix
                </button>
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <Empty
              icon="files"
              title="No submissions yet"
              body="Once testers claim slots and submit Proof-of-Work reports, they appear here for review."
            />
          ) : viewMode === "matrix" ? (
            <div className="testing-stack" aria-label="Side-by-side task matrix">
              {request.scenarios.map((scenario, scIdx) => {
                const unlockedEntries = items
                  .map(item => ({
                    item,
                    result: item.scenarioResults.find(r => r.scenarioId === scenario.id)
                  }))
                  .filter(entry => Boolean(entry.result));
                const readable = unlockedEntries.filter(
                  e => e.result && !e.result.locked && !e.result.skipped
                );
                const passCount = readable.filter(e => e.result?.verdict === "pass").length;
                const failCount = readable.filter(e => e.result?.verdict === "fail").length;
                const blockedCount = readable.filter(e => e.result?.verdict === "blocked").length;
                const ratingVals = readable
                  .map(e => e.result?.rating)
                  .filter((v): v is number => typeof v === "number");
                const avgRating = ratingVals.length
                  ? (ratingVals.reduce((s, n) => s + n, 0) / ratingVals.length).toFixed(2)
                  : null;
                const yesCount = readable.filter(e => e.result?.yesNo === true).length;
                const noCount = readable.filter(e => e.result?.yesNo === false).length;

                return (
                  <article key={scenario.id} className="testing-panel testing-stack-sm">
                    <div className="testing-row-between">
                      <div>
                        <strong>
                          Task {scIdx + 1}: {scenario.title}
                        </strong>
                        <p className="testing-muted">{scenario.instructions}</p>
                      </div>
                      <div className="testing-row">
                        {scenario.responseType === "verdict" && readable.length > 0 && (
                          <>
                            <span className="testing-chip is-success testing-num">
                              Pass {Math.round((passCount / readable.length) * 100)}% ({passCount})
                            </span>
                            <span className="testing-chip is-error testing-num">
                              Fail {Math.round((failCount / readable.length) * 100)}% ({failCount})
                            </span>
                            <span className="testing-chip is-warning testing-num">
                              Blocked {Math.round((blockedCount / readable.length) * 100)}% ({blockedCount})
                            </span>
                          </>
                        )}
                        {scenario.responseType === "rating" && avgRating && (
                          <span className="testing-chip is-info testing-num">
                            Avg {avgRating} / 5* ({ratingVals.length})
                          </span>
                        )}
                        {scenario.responseType === "yes_no" && readable.length > 0 && (
                          <>
                            <span className="testing-chip is-success testing-num">
                              Yes {Math.round((yesCount / readable.length) * 100)}% ({yesCount})
                            </span>
                            <span className="testing-chip is-error testing-num">
                              No {Math.round((noCount / readable.length) * 100)}% ({noCount})
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="testing-matrix-grid">
                      {unlockedEntries.map(({ item, result }) => (
                        <div
                          key={`${scenario.id}-${item.id}`}
                          className={result?.locked ? "testing-locked-card" : "testing-subpanel"}
                        >
                          <div className="testing-row-between">
                            <strong>@{item.tester.handle}</strong>
                            {result?.locked ? (
                              <span className="testing-chip">
                                <LockSimple size={11} aria-hidden="true" />
                                Locked
                              </span>
                            ) : result?.skipped ? (
                              <span className="testing-chip">SKIPPED</span>
                            ) : result?.verdict ? (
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
                            ) : typeof result?.rating === "number" ? (
                              <span className="testing-chip is-info">{result.rating}/5*</span>
                            ) : typeof result?.yesNo === "boolean" ? (
                              <span className={`testing-chip ${result.yesNo ? "is-success" : "is-error"}`}>
                                {result.yesNo ? "YES" : "NO"}
                              </span>
                            ) : null}
                          </div>
                          {result?.locked ? (
                            <p className="testing-muted" style={{ fontSize: 12 }}>
                              Pay to unlock this tester&apos;s answer.
                            </p>
                          ) : !result?.skipped ? (
                            <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                              {result?.note}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            items.map(item => {
              const awaitingReview = item.claim.status === "submitted";
              const chosenRating = ratings[item.id] ?? 5;
              const chosenNote = notes[item.id] ?? "";
              const lowRatingNeedsReason =
                chosenRating <= 2 && chosenNote.trim().length < TESTING_LIMITS.minLowRatingNoteChars;
              const stats = item.previewStats;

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
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={Boolean(actionBusy)}
                        onClick={() =>
                          void handleUpdateTesterList(
                            item.testerId,
                            item.tester.handle,
                            item.creatorListStatus === "bench" ? "remove" : "bench"
                          )
                        }
                      >
                        <UserPlus size={13} aria-hidden="true" />
                        {item.creatorListStatus === "bench" ? "On Bench" : "Save to Bench"}
                      </button>
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={Boolean(actionBusy)}
                        onClick={() =>
                          void handleUpdateTesterList(
                            item.testerId,
                            item.tester.handle,
                            item.creatorListStatus === "blocked" ? "remove" : "block"
                          )
                        }
                      >
                        {item.creatorListStatus === "blocked" ? "Blocked (Undo)" : "Block Tester"}
                      </button>
                      {awaitingReview && item.claim.reviewDeadlineAt && (
                        <span className="testing-chip is-warning testing-num">
                          <Clock size={12} aria-hidden="true" />
                          {item.isPaid
                            ? `Pay deadline: ${formatCountdown(item.claim.reviewDeadlineAt)}`
                            : `Auto-approve: ${formatCountdown(item.claim.reviewDeadlineAt)}`}
                        </span>
                      )}
                      {item.isPaid && (
                        <span
                          className={`testing-chip ${
                            item.paymentStatus === "paid"
                              ? "is-success"
                              : item.paymentStatus === "refused"
                                ? "is-error"
                                : "is-warning"
                          }`}
                        >
                          {item.paymentStatus === "paid"
                            ? `Paid ${formatCents(item.paidAmountCents ?? item.claim.bountyCents)}`
                            : item.paymentStatus === "refused"
                              ? "Payment Refused"
                              : item.paymentStatus === "checkout_pending"
                                ? "Checkout Open"
                                : "Partial Preview"}
                        </span>
                      )}
                      {!item.isPaid && (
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
                      )}
                    </div>
                  </div>

                  {/* Verified Environment & Quality Scorecard Strip */}
                  <div className="testing-env-strip" aria-label="Verified test environment and summary">
                    <span className="testing-chip is-info testing-num">
                      Duration: {formatElapsedHuman(stats?.elapsedSeconds ?? item.elapsedSeconds)}
                    </span>
                    {request.targetKind === "glint" && (
                      <span className="testing-chip is-info testing-num">
                        Glint Playtime: {formatDurationClock(item.verifiedGlintSeconds)}
                      </span>
                    )}
                    {item.environment?.device && (
                      <span className="testing-chip">{item.environment.device}</span>
                    )}
                    {item.environment?.viewport && (
                      <span className="testing-chip testing-mono">{item.environment.viewport}</span>
                    )}
                    {item.environment?.browser && (
                      <span className="testing-chip">{item.environment.browser}</span>
                    )}
                    {item.environment?.os && (
                      <span className="testing-chip">{item.environment.os}</span>
                    )}
                    {stats && (
                      <>
                        <span className="testing-chip testing-num">{stats.totalWords} words</span>
                        <span className="testing-chip testing-num">
                          {stats.screenshotCount} shot{stats.screenshotCount === 1 ? "" : "s"} ·{" "}
                          {stats.clipCount} clip{stats.clipCount === 1 ? "" : "s"}
                        </span>
                        {stats.bugCount > 0 && (
                          <span className="testing-chip is-warning testing-num">
                            {stats.bugCount} bug{stats.bugCount === 1 ? "" : "s"}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {/* Randomized Partial Preview Banner for Unpaid Paid Submissions */}
                  {item.redacted && (
                    <div className="testing-banner is-info" role="status">
                      <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <LockSimple size={15} aria-hidden="true" />
                        Randomized Partial Preview ({stats?.revealedTasks ?? 0} of{" "}
                        {stats?.answeredTasks ?? item.scenarioResults.length} tasks shown)
                      </strong>
                      <p>
                        Preview tasks are chosen randomly per report so testers cannot predict which answers show up. Pay {formatCents(item.claim.bountyCents)} directly to @{item.tester.handle} via Stripe Checkout (no Foundry cut) to unlock all remaining tasks, bug reproduction steps, full session recording, and locked proof.
                      </p>
                    </div>
                  )}

                  {item.sessionRecording && (
                    <SessionRecordingPlayer
                      recording={item.sessionRecording}
                      bountyLabel={item.isPaid ? formatCents(item.claim.bountyCents) : undefined}
                    />
                  )}

                  {item.crashes.length > 0 && (
                    <div className="testing-banner is-warning">
                      <strong>Auto-Attached Glint Crashes ({item.crashes.length})</strong>
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {item.crashes.map(crash => (
                          <li key={crash.id} className="testing-mono">
                            {crash.locked ? "Locked until report payment completes" : crash.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Scenario Results (Revealed + Locked Cards) */}
                  <div className="testing-stack-sm">
                    <strong>Task Results</strong>
                    {item.scenarioResults.map((result, idx) => {
                      const scenario = request.scenarios.find(s => s.id === result.scenarioId);
                      if (result.locked) {
                        return (
                          <div
                            key={result.scenarioId}
                            className="testing-locked-card"
                            aria-label={`Locked task ${idx + 1}`}
                          >
                            <div className="testing-row-between">
                              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                <LockSimple size={14} aria-hidden="true" />
                                {idx + 1}. {scenario?.title || result.scenarioId}
                              </strong>
                              <span className="testing-chip testing-num">
                                Locked · {result.charCount ?? 0} chars
                                {result.evidenceCount ? ` · ${result.evidenceCount} proof` : ""}
                              </span>
                            </div>
                            <div className="testing-redacted-bar" style={{ width: "86%" }} />
                            <div className="testing-redacted-bar" style={{ width: "62%" }} />
                          </div>
                        );
                      }

                      return (
                        <div key={result.scenarioId} className="testing-subpanel">
                          <div className="testing-row-between">
                            <strong>
                              {idx + 1}. {scenario?.title || result.scenarioId}
                            </strong>
                            {result.skipped ? (
                              <span className="testing-chip">SKIPPED (OPTIONAL)</span>
                            ) : result.verdict ? (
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
                            ) : typeof result.rating === "number" ? (
                              <span className="testing-chip is-info">{result.rating}/5*</span>
                            ) : typeof result.yesNo === "boolean" ? (
                              <span className={`testing-chip ${result.yesNo ? "is-success" : "is-error"}`}>
                                {result.yesNo ? "YES" : "NO"}
                              </span>
                            ) : null}
                          </div>
                          {!result.skipped && (
                            <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                              {result.note}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Media Proof Playback */}
                  {item.mediaIds.length > 0 && (
                    <div className="testing-stack-sm">
                      <strong>
                        {item.redacted
                          ? `Preview Proof (${item.mediaIds.length} shown)`
                          : `Attached Proof (${item.mediaIds.length})`}
                      </strong>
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

                  {/* Structured Bugs */}
                  {item.bugs.length > 0 && (
                    <div className="testing-stack-sm">
                      <strong>Reported Bugs &amp; Friction ({item.bugs.length})</strong>
                      {item.bugs.map(bug => {
                        if (bug.locked) {
                          return (
                            <div key={bug.id} className="testing-locked-card">
                              <div className="testing-row-between">
                                <div className="testing-row">
                                  <span className="testing-chip">{BUG_CATEGORY_LABELS[bug.category]}</span>
                                  <span className="testing-chip is-warning">
                                    {BUG_SEVERITY_LABELS[bug.severity]}
                                  </span>
                                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                    <LockSimple size={13} aria-hidden="true" />
                                    Bug summary &amp; reproduction steps locked until paid
                                  </strong>
                                </div>
                              </div>
                            </div>
                          );
                        }
                        const exportKey = `kanban:${item.id}:${bug.id}`;
                        const canExport = Boolean(request.alloyHubId || selectedHubId);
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

                              <div className="testing-row">
                                <button
                                  type="button"
                                  className="button subtle small"
                                  disabled={
                                    Boolean(actionBusy) ||
                                    Boolean(
                                      request.knownIssues?.some(
                                        ki => ki.toLowerCase() === bug.summary.trim().toLowerCase()
                                      )
                                    )
                                  }
                                  onClick={() => void handlePromoteKnownIssue(bug.summary)}
                                >
                                  {request.knownIssues?.some(
                                    ki => ki.toLowerCase() === bug.summary.trim().toLowerCase()
                                  )
                                    ? "In Known Issues"
                                    : "Add to Known Issues"}
                                </button>
                                {bug.alloyTaskId ? (
                                  <span className="testing-chip is-success">
                                    <Check size={13} aria-hidden="true" />
                                    Exported: {bug.alloyTaskId}
                                  </span>
                                ) : canExport ? (
                                  <button
                                    type="button"
                                    className="button subtle small"
                                    disabled={actionBusy === exportKey}
                                    onClick={() => void handleExportKanban(item.id, bug.id)}
                                  >
                                    <Kanban size={14} aria-hidden="true" />
                                    {actionBusy === exportKey ? "Exporting..." : "Send to Hub Board"}
                                  </button>
                                ) : null}
                              </div>
                            </div>
                            <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                              {bug.reproSteps}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Review / Payment Controls */}
                  {awaitingReview ? (
                    item.isPaid ? (
                      <div className="testing-subpanel" aria-label={`Pay and unlock submission ${item.id}`}>
                        <div className="testing-row-between">
                          <div>
                            <strong>Approve, Rate &amp; Pay Directly ({formatCents(item.claim.bountyCents)})</strong>
                            <p className="testing-muted">
                              Stripe Hosted Checkout pays @{item.tester.handle} directly with no Foundry cut and unlocks 100% of this report immediately. Low ratings (1-2*) drop sloppy testers to Probation.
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
                          placeholder={
                            chosenRating <= 2
                              ? "Required for 1-2* ratings: explain specifically what missed the brief (min 20 chars)"
                              : "Optional feedback for the tester"
                          }
                        />
                        {chosenRating <= 2 && (
                          <span
                            className={`testing-char-meter ${lowRatingNeedsReason ? "is-short" : "is-valid"}`}
                          >
                            {chosenNote.trim().length} / {TESTING_LIMITS.minLowRatingNoteChars} chars required for 1-2* rating
                          </span>
                        )}

                        <div className="testing-row-between">
                          <button
                            type="button"
                            className="button small"
                            disabled={Boolean(actionBusy) || lowRatingNeedsReason}
                            onClick={() => void handlePayAndUnlock(item)}
                          >
                            {actionBusy === `pay:${item.id}`
                              ? "Opening Stripe Checkout..."
                              : `Approve & Pay ${formatCents(item.claim.bountyCents)} (${chosenRating}*)`}
                          </button>
                          <button
                            type="button"
                            className="button subtle small testing-danger-btn"
                            disabled={Boolean(actionBusy)}
                            onClick={() => {
                              setRefuseTarget(item);
                              setRefuseAckChecked(false);
                              setRefuseNote("");
                            }}
                          >
                            Refuse to Pay (Permanent Ban)
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="testing-subpanel" aria-label={`Review submission ${item.id}`}>
                        <div className="testing-row-between">
                          <div>
                            <strong>Approve &amp; Rate (1 to 5 Stars)</strong>
                            <p className="testing-muted">
                              Rate the quality of this report. High ratings help reliable testers earn Trusted and Verified rank; low ratings (1-2*) drop sloppy testers to Probation.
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
                          placeholder={
                            chosenRating <= 2
                              ? "Required for 1-2* ratings: explain specifically what missed the brief (min 20 chars)"
                              : "Optional feedback for the tester"
                          }
                        />
                        {chosenRating <= 2 && (
                          <span
                            className={`testing-char-meter ${lowRatingNeedsReason ? "is-short" : "is-valid"}`}
                          >
                            {chosenNote.trim().length} / {TESTING_LIMITS.minLowRatingNoteChars} chars required for 1-2* rating
                          </span>
                        )}

                        <div className="testing-row-between">
                          <button
                            type="button"
                            className="button small"
                            disabled={Boolean(actionBusy) || lowRatingNeedsReason}
                            onClick={() => void handleApproveFree(item)}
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
                    )
                  ) : (
                    <div className="testing-subpanel">
                      {item.paymentStatus === "paid" && (
                        <strong>
                          Paid &amp; Unlocked · Rated {item.creatorRating ?? 5}/5*
                        </strong>
                      )}
                      {item.paymentStatus === "refused" && (
                        <strong>
                          Payment Refused · Account Permanently Banned from Paid Tests
                        </strong>
                      )}
                      {!item.isPaid && item.creatorRating !== undefined && (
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
        </AssetEditorShell>

        {/* One-Strike Permanent Ban Warning Modal for Refuse to Pay */}
        {refuseTarget && (
          <Modal
            title="Refuse to Pay: One-Strike Permanent Ban"
            onClose={() => setRefuseTarget(null)}
          >
            <div className="testing-stack">
              <div className="testing-banner is-error">
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Warning size={16} aria-hidden="true" />
                  This action permanently bans your account from paid testing.
                </strong>
                <p>
                  Refusing to pay a submitted paid report immediately and permanently removes your access to paid tests on Foundry, closes all of your open paid tests, and keeps the masked portion of this report locked forever. If the report was thin, use Approve &amp; Pay with a 1-2* rating instead to drop the tester to Probation.
                </p>
              </div>

              <Field label="Optional Note" name="refuseNote">
                <textarea
                  rows={2}
                  value={refuseNote}
                  onChange={e => setRefuseNote(e.target.value)}
                  placeholder="Optional reason for refusing payment"
                />
              </Field>

              <label className="testing-task-toggle">
                <input
                  type="checkbox"
                  checked={refuseAckChecked}
                  onChange={e => setRefuseAckChecked(e.target.checked)}
                />
                <span>
                  I understand refusing to pay permanently bans my account from paid tests.
                </span>
              </label>

              <div className="testing-row">
                <button
                  type="button"
                  className="button testing-danger-btn"
                  disabled={!refuseAckChecked || Boolean(actionBusy)}
                  onClick={() => void handleRefusePaymentConfirm()}
                >
                  {actionBusy?.startsWith("refuse:")
                    ? "Applying Ban..."
                    : "Confirm Refuse to Pay & Permanent Ban"}
                </button>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => setRefuseTarget(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* Free Test Objective Non-Delivery Rejection Modal */}
        {rejectTarget && (
          <Modal
            title="Reject Submission (Objective Non-Delivery Only)"
            onClose={() => setRejectTarget(null)}
          >
            <div className="testing-stack">
              <p className="testing-muted">
                Rejections are strictly for objective non-delivery. If the tester delivered Proof of Work that was thin or unpolished, use Approve &amp; Rate (1-2*) instead. Testers get a 48-hour appeal window.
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

        {/* Close Request Confirmation Modal */}
        {showCloseModal && (
          <Modal title="Close Test Request" onClose={() => setShowCloseModal(false)}>
            <div className="testing-stack">
              <p className="testing-muted">
                Closing stops new claims immediately. Any already-submitted reports stay available here for review{isPaid ? " and direct payment within their 72-hour window" : ""}.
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
