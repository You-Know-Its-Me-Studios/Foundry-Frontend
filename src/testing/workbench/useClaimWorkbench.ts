import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useApp } from "../../app/state";
import { useNavigate } from "../../components/ApplicationNavigation";
import { isRequestCancelled } from "../../services/connection";
import {
  TESTING_LIMITS,
  detectBrowserEnvironment,
  formatDurationClock,
  getWebDeviceMismatch,
  testingApi,
  type ClaimWorkbenchResponse,
  type GlintClaimLaunchResponse,
  type PublicTestRecording,
  type SubmissionEnvironment
} from "../../services/testing";
import type { SessionRecorderHandle } from "../SessionRecorderBar";
import {
  DRAFT_STORAGE_PREFIX,
  clearLocalDraft,
  isFailedProofState,
  readLocalDraft,
  type AttachedProof,
  type BugDraftState,
  type SavedWorkbenchDraft,
  type ScenarioDraftState
} from "./draft";
import { useWorkbenchUploads } from "./useWorkbenchUploads";
import { computeStepCompletionFlags, validateAndBuildSubmission } from "./validation";

export function useClaimWorkbench(claimId: string) {
  const { toast } = useApp();
  const navigate = useNavigate();

  const [data, setData] = useState<ClaimWorkbenchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | string>();
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Glint inline launch
  const [glintLaunch, setGlintLaunch] = useState<GlintClaimLaunchResponse | null>(null);
  const [glintLaunching, setGlintLaunching] = useState(false);

  // Proof-of-Work state
  const [scenarioDrafts, setScenarioDrafts] = useState<ScenarioDraftState[]>([]);
  const [bugs, setBugs] = useState<BugDraftState[]>([]);
  const [attachedMedia, setAttachedMedia] = useState<AttachedProof[]>([]);
  const sessionRecorderRef = useRef<SessionRecorderHandle | null>(null);
  const [sessionRecording, setSessionRecording] = useState<PublicTestRecording | null>(null);
  const [recordingBusy, setRecordingBusy] = useState(false);
  const [liveRecState, setLiveRecState] = useState({
    recording: false,
    elapsedSec: 0,
    silentAlert: false
  });
  const [unlockedStepIndex, setUnlockedStepIndex] = useState(0);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string>("");
  const draftHydratedRef = useRef(false);
  const taskCardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [envInfo, setEnvInfo] = useState<SubmissionEnvironment>(() => detectBrowserEnvironment());
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [nextStepsDismissed, setNextStepsDismissed] = useState(false);
  const [validationError, setValidationError] = useState("");

  // Release / Flag Broken Build modal
  const [showBrokenModal, setShowBrokenModal] = useState(false);
  const [brokenReason, setBrokenReason] = useState("");
  const [releasing, setReleasing] = useState(false);

  // Appeal state
  const [appealNote, setAppealNote] = useState("");
  const [appealing, setAppealing] = useState(false);

  // Rate creator state
  const [stability, setStability] = useState(5);
  const [clarity, setClarity] = useState(5);
  const [fairness, setFairness] = useState(5);
  const [creatorNote, setCreatorNote] = useState("");
  const [ratingBusy, setRatingBusy] = useState(false);

  const uploads = useWorkbenchUploads({
    claimId,
    attachedMedia,
    setAttachedMedia,
    setScenarioDrafts,
    setValidationError
  });

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!claimId) return;
      setError(undefined);
      try {
        const res = await testingApi.getClaim(claimId, signal);
        if (signal?.aborted) return;
        setData(res);
        setSessionRecording(res.sessionRecording ?? null);
        const saved =
          res.claim.status === "claimed" && !draftHydratedRef.current
            ? readLocalDraft(claimId)
            : null;
        if (saved) {
          draftHydratedRef.current = true;
          const savedById = new Map(saved.scenarioDrafts.map(item => [item.scenarioId, item]));
          setScenarioDrafts(
            res.request.scenarios.map(sc => {
              const prev = savedById.get(sc.id);
              if (prev) return prev;
              return {
                scenarioId: sc.id,
                verdict: "pass",
                rating: 4,
                yesNo: null,
                skipped: false,
                note: "",
                evidenceMediaIds: []
              };
            })
          );
          if (saved.bugs.length > 0) setBugs(saved.bugs);
          if (saved.attachedMedia.length > 0) setAttachedMedia(saved.attachedMedia);
          setUnlockedStepIndex(
            Math.min(Math.max(0, res.request.scenarios.length - 1), saved.unlockedStepIndex)
          );
          setDraftRestored(true);
          setDraftSavedAt(saved.savedAt);
        } else {
          draftHydratedRef.current = true;
          setScenarioDrafts(prev => {
            if (prev.length === res.request.scenarios.length) return prev;
            return res.request.scenarios.map(sc => ({
              scenarioId: sc.id,
              verdict: "pass",
              rating: 4,
              yesNo: null,
              skipped: false,
              note: "",
              evidenceMediaIds: []
            }));
          });
        }
      } catch (err) {
        if (isRequestCancelled(err) || signal?.aborted) return;
        setError(err instanceof Error ? err : "Could not load claim workbench.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [claimId]
  );

  useEffect(() => {
    setLoading(true);
    draftHydratedRef.current = false;
    setDraftRestored(false);
    setJustSubmitted(false);
    setNextStepsDismissed(false);
    setUnlockedStepIndex(0);
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Crash-proof local draft auto-save (300ms debounce while claim is active).
  useEffect(() => {
    if (!claimId || data?.claim.status !== "claimed" || !draftHydratedRef.current) return;
    if (scenarioDrafts.length === 0) return;
    const timer = window.setTimeout(() => {
      try {
        const savedAt = new Date().toISOString();
        const payload: SavedWorkbenchDraft = {
          scenarioDrafts,
          bugs,
          attachedMedia: attachedMedia.map(m => ({
            id: m.id,
            mime: m.mime,
            name: m.name,
            inspectionState: m.inspectionState
          })),
          unlockedStepIndex,
          savedAt
        };
        window.localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${claimId}`, JSON.stringify(payload));
        setDraftSavedAt(savedAt);
      } catch {
        // Ignore quota / private-mode storage errors.
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [claimId, data?.claim.status, scenarioDrafts, bugs, attachedMedia, unlockedStepIndex]);

  useEffect(() => {
    document.title = data?.request
      ? `Workbench: ${data.request.title} · UX Testing`
      : "Claim Workbench · UX Testing";
  }, [data?.request]);

  // Tick every second while minimum time-on-test countdown is active, else every 15s.
  const minRequiredSeconds = (data?.request.minTestMinutes || 0) * 60;
  const claimedAtMs = data?.claim.claimedAt ? Date.parse(data.claim.claimedAt) : NaN;
  const elapsedSeconds = Number.isFinite(claimedAtMs)
    ? Math.max(0, Math.floor((nowMs - claimedAtMs) / 1000))
    : 0;
  const minTimeRemainingSec =
    data?.claim.status === "claimed" && minRequiredSeconds > 0
      ? Math.max(0, minRequiredSeconds - elapsedSeconds)
      : 0;

  const hasMinTimeCountdown = minTimeRemainingSec > 0;
  useEffect(() => {
    const intervalMs = hasMinTimeCountdown ? 1000 : 15_000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [hasMinTimeCountdown]);

  useEffect(() => {
    const onResize = () => setEnvInfo(detectBrowserEnvironment());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Poll verified Glint playtime while an inline Glint build is active.
  useEffect(() => {
    if (!glintLaunch || data?.claim.status !== "claimed") return;
    const poll = window.setInterval(() => {
      void testingApi
        .getClaim(claimId)
        .then(fresh => setData(fresh))
        .catch(() => {});
    }, 15_000);
    return () => window.clearInterval(poll);
  }, [glintLaunch, data?.claim.status, claimId]);

  const hasReadySessionRecording = Boolean(sessionRecording && sessionRecording.status === "ready");

  const mediaRequirementMet = useMemo(() => {
    if (!data) return false;
    if (data.request.targetKind === "glint") return true;
    if (hasReadySessionRecording) return true;
    const usable = attachedMedia.filter(m => !isFailedProofState(m.inspectionState));
    const hasClip = usable.some(
      m => m.mime.startsWith("video/") || m.mime.startsWith("audio/")
    );
    const imageCount = usable.filter(m => m.mime.startsWith("image/")).length;
    return hasClip || imageCount >= 2;
  }, [data, attachedMedia, hasReadySessionRecording]);

  const verifiedSeconds = Math.max(
    data?.claim.verifiedGlintSeconds || 0,
    glintLaunch?.verifiedGlintSeconds || 0
  );
  const minGlintSeconds = data?.request.minGlintSeconds || TESTING_LIMITS.defaultGlintSeconds;
  const playtimeRatio = Math.min(100, Math.round((verifiedSeconds / Math.max(1, minGlintSeconds)) * 100));

  async function handleGlintLaunch() {
    if (!claimId || glintLaunching) return;
    setGlintLaunching(true);
    setError(undefined);
    try {
      const res = await testingApi.glintLaunch(claimId);
      setGlintLaunch(res);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not launch Glint build.");
    } finally {
      setGlintLaunching(false);
    }
  }

  async function handleRelease(flagBrokenBuild: boolean) {
    if (!claimId || releasing) return;
    if (flagBrokenBuild && brokenReason.trim().length < 5) {
      setValidationError("Describe why the build is broken (at least 5 characters).");
      return;
    }
    setReleasing(true);
    setError(undefined);
    try {
      const res = await testingApi.releaseClaim(claimId, {
        flagBrokenBuild,
        ...(flagBrokenBuild ? { brokenReason: brokenReason.trim() } : {})
      });
      setShowBrokenModal(false);
      clearLocalDraft(claimId);
      toast(
        res.requestPaused
          ? "Broken build flagged. Multiple independent flags paused this test request."
          : flagBrokenBuild
            ? "Broken build flagged and slot released."
            : "Slot released."
      );
      navigate("/testing");
    } catch (err) {
      setError(err instanceof Error ? err : "Could not release slot.");
    } finally {
      setReleasing(false);
    }
  }

  async function handleSubmitReport(event: FormEvent) {
    event.preventDefault();
    if (!data || submitting) return;
    setValidationError("");
    setError(undefined);

    const liveEnv = detectBrowserEnvironment();
    setEnvInfo(liveEnv);

    const validated = validateAndBuildSubmission({
      data,
      liveEnv,
      minTimeRemainingSec,
      recordingBusy,
      sessionRecording,
      hasReadySessionRecording,
      attachedMedia,
      hasPendingProof: uploads.hasPendingProof,
      hasFailedProof: uploads.hasFailedProof,
      mediaRequirementMet,
      scenarioDrafts,
      bugs
    });
    if ("error" in validated) {
      setValidationError(validated.error);
      return;
    }

    setSubmitting(true);
    try {
      await testingApi.submitClaim(claimId, validated.payload);
      clearLocalDraft(claimId);
      setJustSubmitted(true);
      setNextStepsDismissed(false);
      toast(
        data.claim.bountyCents > 0
          ? "Report submitted. The creator has 72 hours to preview and pay directly via Stripe."
          : "Test report submitted. Creator has 5 days to review before automatic approval."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Submission failed validation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAppeal(event: FormEvent) {
    event.preventDefault();
    if (!data?.submission || appealing) return;
    if (appealNote.trim().length < 20) {
      setValidationError("Explain why your report met the brief in at least 20 characters.");
      return;
    }
    setAppealing(true);
    setError(undefined);
    try {
      await testingApi.appealSubmission(data.submission.id, appealNote.trim());
      toast("Appeal filed. Moderators will review the rejection and evidence.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not submit appeal.");
    } finally {
      setAppealing(false);
    }
  }

  async function handleRateCreator(event: FormEvent) {
    event.preventDefault();
    if (!data?.submission || ratingBusy) return;
    setRatingBusy(true);
    setError(undefined);
    try {
      await testingApi.rateCreator(data.submission.id, {
        stability,
        clarity,
        fairness,
        ...(creatorNote.trim() ? { note: creatorNote.trim() } : {})
      });
      toast("Creator reliability rating recorded.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : "Could not save creator rating.");
    } finally {
      setRatingBusy(false);
    }
  }

  const deviceMismatch = data ? getWebDeviceMismatch(data.request, envInfo) : null;
  const isClaimed = data?.claim.status === "claimed";
  const isReviewed = Boolean(
    data &&
      [
        "approved",
        "auto_approved",
        "rejected_pending_appeal",
        "rejected_upheld",
        "appeal_overturned",
        "payment_refused"
      ].includes(data.claim.status)
  );
  const isSequential = Boolean(data?.request.sequentialTasks);

  const stepCompletionFlags = useMemo(() => {
    if (!data) return [];
    return computeStepCompletionFlags({
      scenarios: data.request.scenarios,
      scenarioDrafts,
      attachedMedia,
      hasReadySessionRecording
    });
  }, [data, attachedMedia, scenarioDrafts, hasReadySessionRecording]);

  function addTimestampedBugDraft() {
    const bugNum = bugs.length + 1;
    const stampedSec = sessionRecorderRef.current?.stampChapter(`Bug #${bugNum}`, "bug");
    setBugs(prev => [
      ...prev,
      {
        id: `bug_${Date.now()}_${prev.length}`,
        category: "bug",
        severity: "medium",
        summary: "",
        reproSteps: "",
        clipTimestampSec: stampedSec !== undefined ? String(stampedSec) : ""
      }
    ]);
    toast(
      stampedSec !== undefined
        ? `Bug #${bugNum} marked at ${formatDurationClock(stampedSec)}`
        : `Bug #${bugNum} added to Section 4`
    );
  }

  function handleFocusAndStampTask(idx: number) {
    const scenario = data?.request.scenarios[idx];
    if (!scenario) return;
    sessionRecorderRef.current?.stampChapter(
      `Task ${idx + 1}: ${scenario.title}`,
      "task",
      scenario.id
    );
    const el = taskCardRefs.current[idx];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  return {
    toast,
    data,
    loading,
    error,
    validationError,
    nowMs,
    load,
    glintLaunch,
    glintLaunching,
    handleGlintLaunch,
    scenarioDrafts,
    setScenarioDrafts,
    bugs,
    setBugs,
    attachedMedia,
    sessionRecorderRef,
    sessionRecording,
    setSessionRecording,
    setRecordingBusy,
    liveRecState,
    setLiveRecState,
    unlockedStepIndex,
    setUnlockedStepIndex,
    draftRestored,
    draftSavedAt,
    taskCardRefs,
    envInfo,
    submitting,
    justSubmitted,
    nextStepsDismissed,
    setNextStepsDismissed,
    showBrokenModal,
    setShowBrokenModal,
    brokenReason,
    setBrokenReason,
    releasing,
    appealNote,
    setAppealNote,
    appealing,
    stability,
    setStability,
    clarity,
    setClarity,
    fairness,
    setFairness,
    creatorNote,
    setCreatorNote,
    ratingBusy,
    minRequiredSeconds,
    elapsedSeconds,
    minTimeRemainingSec,
    mediaRequirementMet,
    verifiedSeconds,
    minGlintSeconds,
    playtimeRatio,
    deviceMismatch,
    isClaimed,
    isReviewed,
    isSequential,
    stepCompletionFlags,
    handleRelease,
    handleSubmitReport,
    handleAppeal,
    handleRateCreator,
    addTimestampedBugDraft,
    handleFocusAndStampTask,
    ...uploads
  };
}
