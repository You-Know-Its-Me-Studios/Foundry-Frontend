import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useApp } from "../../app/state";
import { isRequestCancelled } from "../../services/connection";
import {
  TESTING_LIMITS,
  testingApi,
  type ManageSubmissionsResponse,
  type ManagedSubmissionItem,
  type TestInviteCode,
  type TestRejectionReason
} from "../../services/testing";
import { exportSubmissionsCsv, exportSubmissionsMarkdown } from "./exports";

export function useTestingManage() {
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
      ? `Manage: ${data.request.title} · UX Testing`
      : "Manage Test Request · UX Testing";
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
    exportSubmissionsCsv(data);
    toast("CSV exported.");
  }

  function handleExportMarkdown() {
    if (!data) return;
    exportSubmissionsMarkdown(data);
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

  function handleCopyInviteCode(code: string) {
    void navigator.clipboard?.writeText(code);
    toast(`Copied ${code}`);
  }

  function setRatingFor(submissionId: string, next: number) {
    setRatings(prev => ({ ...prev, [submissionId]: next }));
  }

  function setNoteFor(submissionId: string, next: string) {
    setNotes(prev => ({ ...prev, [submissionId]: next }));
  }

  function openRefuseModal(item: ManagedSubmissionItem) {
    setRefuseTarget(item);
    setRefuseAckChecked(false);
    setRefuseNote("");
  }

  function openRejectModal(item: ManagedSubmissionItem) {
    setRejectTarget(item);
    setRejectReason("wrong_app_or_blank_media");
    setRejectNote("");
  }

  return {
    data,
    inviteCodes,
    selectedHubId,
    loading,
    error,
    checkoutNotice,
    ratings,
    notes,
    actionBusy,
    viewMode,
    setViewMode,
    rejectTarget,
    setRejectTarget,
    rejectReason,
    setRejectReason,
    rejectNote,
    setRejectNote,
    refuseTarget,
    setRefuseTarget,
    refuseAckChecked,
    setRefuseAckChecked,
    refuseNote,
    setRefuseNote,
    showCloseModal,
    setShowCloseModal,
    load,
    handleApproveFree,
    handlePayAndUnlock,
    handleUpdateTesterList,
    handlePromoteKnownIssue,
    handleExportCsv,
    handleExportMarkdown,
    handleRefusePaymentConfirm,
    handleRejectConfirm,
    handleExportKanban,
    handleResume,
    handleClose,
    handleGenerateInviteCodes,
    handleUploadReplacementBuild,
    handleCopyInviteCode,
    setRatingFor,
    setNoteFor,
    openRefuseModal,
    openRejectModal
  };
}
