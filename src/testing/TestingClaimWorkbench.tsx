import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  Check,
  Clock,
  Copy,
  Flag,
  GameController,
  LockSimple,
  Microphone,
  MonitorPlay,
  Plus,
  PushPin,
  Trash,
  Warning,
  X
} from "@/components/icons";
import { useApp } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  MediaRecorderWidget,
  canRecord,
  type RecordingKind
} from "../components/MediaRecorderWidget";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, ErrorBox, Field, Modal, PageHead } from "../components/ui";
import { isRequestCancelled } from "../services/connection";
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  REJECTION_REASON_LABELS,
  SCENARIO_EVIDENCE_TYPE_LABELS,
  TESTING_LIMITS,
  detectBrowserEnvironment,
  formatCents,
  formatCountdown,
  formatDurationClock,
  formatTargetBadge,
  getWebDeviceMismatch,
  testingApi,
  type ClaimWorkbenchResponse,
  type GlintClaimLaunchResponse,
  type PublicTestRecording,
  type ScenarioVerdict,
  type SubmissionEnvironment,
  type TestBugCategory,
  type TestBugSeverity
} from "../services/testing";
import { PopoutTaskChecklist } from "./PopoutTaskChecklist";
import { ScreenshotAnnotatorModal } from "./ScreenshotAnnotatorModal";
import { SessionRecorderBar, type SessionRecorderHandle } from "./SessionRecorderBar";
import { SessionRecordingPlayer } from "./SessionRecordingPlayer";
import {
  PackageXRaySafetyCard,
  StarRatingInput,
  SubmissionMediaCard
} from "./shared";
import "./testing.css";
import "../components/NextStepBar.css";

type ScenarioDraftState = {
  scenarioId: string;
  verdict: ScenarioVerdict;
  rating: number;
  yesNo: boolean | null;
  skipped: boolean;
  note: string;
  evidenceMediaIds: string[];
};

type BugDraftState = {
  id: string;
  category: TestBugCategory;
  severity: TestBugSeverity;
  summary: string;
  reproSteps: string;
  clipTimestampSec: string;
};

type AttachedProof = {
  id: string;
  mime: string;
  name: string;
  inspectionState?: string;
  validationError?: string;
  localUrl?: string;
};

const isPendingProofState = (state?: string) => state === "pending" || state === "inspecting";
const isFailedProofState = (state?: string) =>
  state === "failed" || state === "threat_detected" || state === "review_required";

const DRAFT_STORAGE_PREFIX = "foundry:testing-draft:";

interface SavedWorkbenchDraft {
  scenarioDrafts: ScenarioDraftState[];
  bugs: BugDraftState[];
  attachedMedia: Array<{ id: string; mime: string; name: string; inspectionState?: string }>;
  unlockedStepIndex: number;
  savedAt: string;
}

function readLocalDraft(claimId: string): SavedWorkbenchDraft | null {
  if (!claimId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${claimId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWorkbenchDraft>;
    if (!Array.isArray(parsed.scenarioDrafts)) return null;
    return {
      scenarioDrafts: parsed.scenarioDrafts,
      bugs: Array.isArray(parsed.bugs) ? parsed.bugs : [],
      attachedMedia: Array.isArray(parsed.attachedMedia) ? parsed.attachedMedia : [],
      unlockedStepIndex:
        typeof parsed.unlockedStepIndex === "number" && parsed.unlockedStepIndex >= 0
          ? parsed.unlockedStepIndex
          : 0,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : ""
    };
  } catch {
    return null;
  }
}

function clearLocalDraft(claimId: string) {
  if (!claimId || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${claimId}`);
  } catch {
    // ignore storage errors
  }
}

function createSafeObjectUrl(file: File): string | undefined {
  try {
    return typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
      ? URL.createObjectURL(file)
      : undefined;
  } catch {
    return undefined;
  }
}

export function TestingClaimWorkbench() {
  const { claimId = "" } = useParams();
  const { services, toast } = useApp();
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
  const localUrlsRef = useRef<Set<string>>(new Set());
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
  const [annotatingFile, setAnnotatingFile] = useState<{ file: File; taskIdx?: number } | null>(null);
  const taskCardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [activeRecorder, setActiveRecorder] = useState<RecordingKind | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadingTaskIndex, setUploadingTaskIndex] = useState<number | null>(null);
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

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!claimId) return;
      setError(undefined);
      try {
        const res = await testingApi.getClaim(claimId, signal);
        if (signal?.aborted) return;
        setData(res);
        setSessionRecording(res.sessionRecording ?? null);
        const saved = res.claim.status === "claimed" && !draftHydratedRef.current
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
      ? `Workbench: ${data.request.title} · Foundry Testing`
      : "Claim Workbench · Foundry Testing";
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

  useEffect(() => {
    const urls = localUrlsRef.current;
    return () => {
      for (const objectUrl of urls) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          /* ignore */
        }
      }
      urls.clear();
    };
  }, []);

  const pendingMediaIdsKey = attachedMedia
    .filter(item => isPendingProofState(item.inspectionState))
    .map(item => item.id)
    .join(",");

  useEffect(() => {
    if (!pendingMediaIdsKey) return;
    const ids = pendingMediaIdsKey.split(",").filter(Boolean);
    let alive = true;
    const controller = new AbortController();
    let timer: number | undefined;
    let attempts = 0;

    const poll = async () => {
      if (!alive || attempts >= 40) return;
      attempts += 1;
      const results = await Promise.all(
        ids.map(async mediaId => {
          try {
            const status = await services.media.status(mediaId, controller.signal);
            return { mediaId, status };
          } catch {
            return null;
          }
        })
      );
      if (!alive) return;
      const byId = new Map(
        results
          .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
          .map(e => [e.mediaId, e.status])
      );
      const stillPending = ids.some(id => {
        const fresh = byId.get(id);
        return !fresh || isPendingProofState(fresh.inspectionState);
      });
      if (byId.size > 0) {
        setAttachedMedia(prev =>
          prev.map(item => {
            const fresh = byId.get(item.id);
            if (!fresh) return item;
            return {
              ...item,
              mime: fresh.mime || item.mime,
              name: fresh.name || item.name,
              inspectionState: fresh.inspectionState ?? item.inspectionState,
              validationError: fresh.validationError
            };
          })
        );
      }
      if (alive && stillPending && attempts < 40) {
        timer = window.setTimeout(() => void poll(), 400);
      }
    };

    timer = window.setTimeout(() => void poll(), 250);
    return () => {
      alive = false;
      if (timer !== undefined) window.clearTimeout(timer);
      controller.abort();
    };
  }, [pendingMediaIdsKey, services.media]);

  const hasPendingProof = attachedMedia.some(item => isPendingProofState(item.inspectionState));
  const hasFailedProof = attachedMedia.some(item => isFailedProofState(item.inspectionState));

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

  async function handleUploadProofFile(file: File) {
    const localUrl = createSafeObjectUrl(file);
    if (localUrl) localUrlsRef.current.add(localUrl);
    try {
      const uploaded = await services.media.upload(file, {
        destination: {
          key: `testing-claim:${claimId}`,
          label: "Test Proof",
          href: `/testing/claims/${claimId}`,
          silent: true
        }
      });
      setAttachedMedia(prev => [
        ...prev,
        {
          id: uploaded.id,
          mime: uploaded.mime || file.type || "image/png",
          name: uploaded.name || file.name,
          inspectionState: uploaded.inspectionState,
          validationError: uploaded.validationError,
          localUrl
        }
      ]);
      return uploaded;
    } catch (err) {
      if (localUrl) {
        localUrlsRef.current.delete(localUrl);
        try {
          URL.revokeObjectURL(localUrl);
        } catch {
          /* ignore */
        }
      }
      throw err;
    }
  }

  async function handleFileInput(files: FileList | null) {
    if (!files || !files.length || uploadingFiles) return;
    setUploadingFiles(true);
    setValidationError("");
    try {
      for (const file of Array.from(files)) {
        await handleUploadProofFile(file);
      }
      toast("Proof file uploaded.");
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Could not upload proof file.");
    } finally {
      setUploadingFiles(false);
    }
  }

  async function handleTaskEvidenceUpload(taskIdx: number, files: FileList | null) {
    if (!files || !files.length || uploadingTaskIndex !== null) return;
    setUploadingTaskIndex(taskIdx);
    setValidationError("");
    try {
      const addedIds: string[] = [];
      for (const file of Array.from(files)) {
        const uploaded = await handleUploadProofFile(file);
        addedIds.push(uploaded.id);
      }
      setScenarioDrafts(prev =>
        prev.map((item, i) =>
          i === taskIdx
            ? { ...item, evidenceMediaIds: [...new Set([...item.evidenceMediaIds, ...addedIds])] }
            : item
        )
      );
      toast("Task proof uploaded.");
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Could not upload task proof.");
    } finally {
      setUploadingTaskIndex(null);
    }
  }

  function removeProofMedia(mediaId: string) {
    const target = attachedMedia.find(entry => entry.id === mediaId);
    if (target?.localUrl) {
      localUrlsRef.current.delete(target.localUrl);
      try {
        URL.revokeObjectURL(target.localUrl);
      } catch {
        /* ignore */
      }
    }
    setAttachedMedia(prev => prev.filter(entry => entry.id !== mediaId));
    setScenarioDrafts(prev =>
      prev.map(item => ({
        ...item,
        evidenceMediaIds: item.evidenceMediaIds.filter(id => id !== mediaId)
      }))
    );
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
    const submitDeviceMismatch = getWebDeviceMismatch(data.request, liveEnv);
    if (submitDeviceMismatch) {
      setValidationError(submitDeviceMismatch);
      return;
    }

    if (minTimeRemainingSec > 0) {
      setValidationError(
        `Spend at least ${data.request.minTestMinutes} minutes testing before submitting (${formatDurationClock(minTimeRemainingSec)} remaining).`
      );
      return;
    }

    if (recordingBusy) {
      setValidationError(
        "Stop and finish saving your active session recording before submitting your report."
      );
      return;
    }

    const recReq = data.request.recordingRequirement || "optional";
    if (recReq === "screen_and_mic") {
      if (!hasReadySessionRecording || !sessionRecording?.hasVideo || !sessionRecording?.hasMicAudio) {
        setValidationError(
          "This test requires a full session recording with both screen video and microphone audio."
        );
        return;
      }
    } else if (recReq === "screen_only") {
      if (!hasReadySessionRecording || !sessionRecording?.hasVideo) {
        setValidationError("This test requires a screen session recording before submitting.");
        return;
      }
    } else if (recReq === "voice_only") {
      if (!hasReadySessionRecording || !sessionRecording?.hasMicAudio) {
        setValidationError("This test requires a voice narration recording before submitting.");
        return;
      }
    }

    if (
      (recReq === "screen_and_mic" || recReq === "voice_only") &&
      sessionRecording &&
      sessionRecording.durationSec >= TESTING_LIMITS.minSpeechCheckDurationSec &&
      typeof sessionRecording.speechActivityRatio === "number" &&
      sessionRecording.speechActivityRatio < TESTING_LIMITS.minSpeechActivityRatio
    ) {
      setValidationError(
        "Your session recording appears silent (under 3% microphone speech activity). Unmute your mic and re-record before submitting."
      );
      return;
    }

    const mediaById = new Map(attachedMedia.map(m => [m.id, m]));

    for (let i = 0; i < data.request.scenarios.length; i++) {
      const scenario = data.request.scenarios[i];
      const item = scenarioDrafts[i];
      if (!item) continue;
      if (!scenario.required && item.skipped) continue;

      if (scenario.responseType === "yes_no" && item.yesNo === null) {
        setValidationError(`Task ${i + 1} (${scenario.title}): choose Yes or No.`);
        return;
      }

      const len = item.note.trim().length;
      const minChars = scenario.minChars || TESTING_LIMITS.minScenarioNoteChars;
      if (len < minChars) {
        setValidationError(
          `Task ${i + 1} (${scenario.title}) requires at least ${minChars} characters (currently ${len}).`
        );
        return;
      }
      if (scenario.maxChars && len > scenario.maxChars) {
        setValidationError(
          `Task ${i + 1} (${scenario.title}) exceeds the ${scenario.maxChars}-character limit (currently ${len}).`
        );
        return;
      }

      if (scenario.evidenceType === "screenshot") {
        const hasShot = item.evidenceMediaIds.some(id => mediaById.get(id)?.mime.startsWith("image/"));
        if (!hasShot) {
          setValidationError(`Task ${i + 1} (${scenario.title}) requires an attached screenshot.`);
          return;
        }
      } else if (scenario.evidenceType === "clip") {
        const hasClip =
          hasReadySessionRecording ||
          item.evidenceMediaIds.some(id => {
            const mime = mediaById.get(id)?.mime || "";
            return mime.startsWith("video/") || mime.startsWith("audio/");
          });
        if (!hasClip) {
          setValidationError(`Task ${i + 1} (${scenario.title}) requires an attached video or voice clip (or a saved session recording).`);
          return;
        }
      }
    }

    if (hasPendingProof) {
      setValidationError(
        "Wait a moment for your uploaded proof files to finish safety inspection before submitting."
      );
      return;
    }

    if (hasFailedProof) {
      setValidationError(
        "Remove proof files that failed safety inspection before submitting your report."
      );
      return;
    }

    if (data.request.targetKind !== "glint" && !mediaRequirementMet) {
      setValidationError(
        "Attach at least 1 screen/voice recording clip OR at least 2 unique screenshots as Proof of Work."
      );
      return;
    }

    const parsedBugs = [];
    for (let i = 0; i < bugs.length; i++) {
      const bug = bugs[i];
      if (bug.summary.trim().length < 4 || bug.reproSteps.trim().length < 10) {
        setValidationError(
          `Bug #${i + 1} needs a summary (4+ chars) and reproduction steps (10+ chars).`
        );
        return;
      }
      const ts = bug.clipTimestampSec.trim() ? Number(bug.clipTimestampSec) : undefined;
      parsedBugs.push({
        category: bug.category,
        severity: bug.severity,
        summary: bug.summary.trim(),
        reproSteps: bug.reproSteps.trim(),
        ...(ts !== undefined && Number.isFinite(ts) && ts >= 0 ? { clipTimestampSec: ts } : {})
      });
    }

    setSubmitting(true);
    try {
      await testingApi.submitClaim(claimId, {
        scenarioResults: data.request.scenarios.map((scenario, idx) => {
          const draft = scenarioDrafts[idx];
          if (!scenario.required && draft?.skipped) {
            return {
              scenarioId: scenario.id,
              skipped: true,
              note: "",
              evidenceMediaIds: []
            };
          }
          return {
            scenarioId: scenario.id,
            ...(scenario.responseType === "verdict" ? { verdict: draft?.verdict || "pass" } : {}),
            ...(scenario.responseType === "rating" ? { rating: draft?.rating || 4 } : {}),
            ...(scenario.responseType === "yes_no" ? { yesNo: Boolean(draft?.yesNo) } : {}),
            note: (draft?.note || "").trim(),
            evidenceMediaIds: draft?.evidenceMediaIds || []
          };
        }),
        bugs: parsedBugs,
        mediaIds: attachedMedia.map(m => m.id),
        ...(hasReadySessionRecording && sessionRecording ? { sessionRecordingId: sessionRecording.id } : {}),
        environment: liveEnv,
        glintSessionIds: data.claim.glintSessionIds || []
      });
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

  if (loading) {
    return (
      <PageFrame>
        <ContentLoading label="Loading claim workbench..." />
      </PageFrame>
    );
  }

  if (!data) {
    return (
      <PageFrame>
        <div className="testing-root">
          <ErrorBox error={error || "Claim not found."} retry={() => void load()} />
          <Link className="text-link" to="/workspace/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to My Tests
          </Link>
        </div>
      </PageFrame>
    );
  }

  const { claim, request, submission, crashes, canPenaltyFreeRelease, penaltyFreeEndsAt } = data;
  const isClaimed = claim.status === "claimed";
  const deviceMismatch = getWebDeviceMismatch(request, envInfo);
  const isReviewed = [
    "approved",
    "auto_approved",
    "rejected_pending_appeal",
    "rejected_upheld",
    "appeal_overturned",
    "payment_refused"
  ].includes(claim.status);

  const isSequential = Boolean(request.sequentialTasks);
  const mediaByIdForSteps = new Map(attachedMedia.map(m => [m.id, m]));
  const stepCompletionFlags = request.scenarios.map((scenario, idx) => {
    const draft = scenarioDrafts[idx];
    if (!draft) return false;
    if (!scenario.required && draft.skipped) return true;
    if (scenario.responseType === "yes_no" && draft.yesNo === null) return false;
    const len = draft.note.trim().length;
    const minChars = scenario.minChars || TESTING_LIMITS.minScenarioNoteChars;
    if (len < minChars) return false;
    if (scenario.maxChars && len > scenario.maxChars) return false;
    if (scenario.evidenceType === "screenshot") {
      return draft.evidenceMediaIds.some(id => mediaByIdForSteps.get(id)?.mime.startsWith("image/"));
    }
    if (scenario.evidenceType === "clip") {
      return (
        hasReadySessionRecording ||
        draft.evidenceMediaIds.some(id => {
          const mime = mediaByIdForSteps.get(id)?.mime || "";
          return mime.startsWith("video/") || mime.startsWith("audio/");
        })
      );
    }
    return true;
  });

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
    const scenario = request.scenarios[idx];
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

  async function handleSaveAnnotatedScreenshot(file: File) {
    const targetTaskIdx = annotatingFile?.taskIdx;
    setAnnotatingFile(null);
    setValidationError("");
    if (targetTaskIdx !== undefined) {
      setUploadingTaskIndex(targetTaskIdx);
      try {
        const uploaded = await handleUploadProofFile(file);
        setScenarioDrafts(prev =>
          prev.map((item, i) =>
            i === targetTaskIdx
              ? { ...item, evidenceMediaIds: [...new Set([...item.evidenceMediaIds, uploaded.id])] }
              : item
          )
        );
        toast("Annotated task screenshot uploaded.");
      } catch (err) {
        setValidationError(err instanceof Error ? err.message : "Could not upload screenshot.");
      } finally {
        setUploadingTaskIndex(null);
      }
      return;
    }

    setUploadingFiles(true);
    try {
      await handleUploadProofFile(file);
      toast("Annotated screenshot uploaded.");
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Could not upload screenshot.");
    } finally {
      setUploadingFiles(false);
    }
  }

  return (
    <PageFrame>
      <div className="testing-root">
        <div className="testing-row-between">
          <Link className="text-link" to={`/testing/${request.id}`}>
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Test Brief
          </Link>
          <div className="testing-row">
            <span className={`testing-bounty-pill ${claim.bountyCents > 0 ? "is-paid" : "is-free"}`}>
              {claim.bountyCents > 0 ? `${formatCents(claim.bountyCents)} Direct Pay` : "Free ($0)"}
            </span>
            <span className="testing-chip">{claim.status.replace(/_/g, " ")}</span>
          </div>
        </div>

        <PageHead
          eyebrow={`Claim Workbench · v${request.versionLabel} · ${formatTargetBadge(request)}`}
          title={request.title}
          actions={
            isClaimed ? (
              <div className="testing-row">
                <span className="testing-chip is-info testing-num" role="status">
                  <Clock size={14} aria-hidden="true" />
                  {formatCountdown(claim.expiresAt, nowMs)}
                </span>
                <PopoutTaskChecklist
                  title={request.title}
                  scenarios={request.scenarios}
                  completedFlags={stepCompletionFlags}
                  sequential={isSequential}
                  unlockedStepIndex={unlockedStepIndex}
                  isRecording={liveRecState.recording}
                  recordingElapsedSec={liveRecState.elapsedSec}
                  silentAlert={liveRecState.silentAlert}
                  onSelectTask={handleFocusAndStampTask}
                  onMarkBugMoment={addTimestampedBugDraft}
                />
                <button
                  type="button"
                  className="button subtle small"
                  disabled={releasing}
                  onClick={() => void handleRelease(false)}
                >
                  {canPenaltyFreeRelease ? "Release Slot (Penalty-Free)" : "Release Slot"}
                </button>
                <button
                  type="button"
                  className="button subtle small"
                  disabled={releasing}
                  onClick={() => setShowBrokenModal(true)}
                >
                  <Flag size={14} aria-hidden="true" />
                  Flag Broken Build
                </button>
              </div>
            ) : undefined
          }
        />

        <ErrorBox error={error || validationError} />

        {isClaimed && (draftRestored || draftSavedAt) && (
          <div className="testing-row-between" style={{ fontSize: 12.5 }}>
            <span className="testing-chip is-success">
              <Check size={12} aria-hidden="true" />
              {draftRestored ? "Restored unsent local draft" : "Draft auto-saved locally"}
            </span>
            {draftSavedAt && (
              <span className="testing-muted">
                Crash-safe backup saved at {new Date(draftSavedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        {isClaimed && deviceMismatch && (
          <div className="testing-banner is-error" role="alert">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Warning size={16} aria-hidden="true" />
              {request.webDeviceTarget === "desktop"
                ? "Desktop Browser Required to Submit"
                : "Mobile Browser Required to Submit"}
            </strong>
            <p>{deviceMismatch}</p>
          </div>
        )}

        {isClaimed && minRequiredSeconds > 0 && (
          <div className={`testing-banner ${minTimeRemainingSec > 0 ? "is-warning" : "is-success"}`}>
            <div className="testing-row-between">
              <strong className="testing-num">
                {minTimeRemainingSec > 0
                  ? `Minimum Testing Time: ${formatDurationClock(elapsedSeconds)} / ${formatDurationClock(minRequiredSeconds)} (${formatDurationClock(minTimeRemainingSec)} left)`
                  : `Minimum Testing Time Met (${formatDurationClock(elapsedSeconds)} elapsed)`}
              </strong>
              <span className="testing-muted">
                Submit unlocks once you spend at least {request.minTestMinutes} min on the build.
              </span>
            </div>
          </div>
        )}

        {isClaimed && (
          <div className="testing-banner is-info">
            <div className="testing-row-between">
              <strong>
                {canPenaltyFreeRelease
                  ? `30-minute penalty-free release active (${formatCountdown(penaltyFreeEndsAt, nowMs)})`
                  : "Penalty-free 30-minute window has ended"}
              </strong>
              <span className="testing-muted">
                Flagging a broken build is always penalty-free and helps pause broken builds automatically.
              </span>
            </div>
          </div>
        )}

        {/* Target Launcher */}
        <section className="testing-panel" aria-labelledby="workbench-target-heading">
          <div className="testing-row-between">
            <h2 id="workbench-target-heading">1. Launch &amp; Inspect Target Build</h2>
            <span className="testing-chip">{formatTargetBadge(request)}</span>
          </div>
          <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
            {request.instructions}
          </p>

          {request.targetKind === "glint" && (
            <div className="testing-stack-sm">
              <div className="testing-subpanel">
                <div className="testing-row-between">
                  <strong>
                    Verified Glint Playtime:{" "}
                    <span className="testing-num">
                      {formatDurationClock(verifiedSeconds)} / {formatDurationClock(minGlintSeconds)}
                    </span>
                  </strong>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      disabled={glintLaunching}
                      onClick={() => void handleGlintLaunch()}
                    >
                      <GameController size={15} aria-hidden="true" />
                      {glintLaunching
                        ? "Preparing Grant..."
                        : glintLaunch
                          ? "Relaunch Build"
                          : "Launch Glint Build Inline"}
                    </button>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => void load()}
                    >
                      Refresh Playtime
                    </button>
                  </div>
                </div>
                <div className="testing-progress-track" aria-label="Verified Glint playtime progress">
                  <div
                    className={`testing-progress-fill ${verifiedSeconds >= minGlintSeconds ? "is-complete" : ""}`.trim()}
                    style={{ width: `${playtimeRatio}%` }}
                  />
                </div>
              </div>

              {glintLaunch && (
                <div className="testing-glint-stage">
                  <iframe
                    src={glintLaunch.url}
                    title={`Glint Playtest: ${request.title}`}
                    allow="fullscreen; gamepad; autoplay; cross-origin-isolated"
                    sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups"
                  />
                </div>
              )}

              {crashes.length > 0 && (
                <div className="testing-banner is-warning">
                  <strong>Auto-Attached Glint Crashes ({crashes.length})</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {crashes.map(crash => (
                      <li key={crash.id} className="testing-mono">
                        {crash.message} ({new Date(crash.occurredAt).toLocaleTimeString()})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {(request.targetKind === "web" || request.targetKind === "testflight") &&
            request.targetUrl && (
              <div className="testing-subpanel">
                <div className="testing-row-between">
                  <code className="testing-mono">{request.targetUrl}</code>
                  <a
                    className="button small"
                    href={request.targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Target Build
                    <ArrowSquareOut size={15} aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}

          {(request.targetKind === "apk" || request.targetKind === "desktop_zip") && (
            <PackageXRaySafetyCard
              requestId={request.id}
              scanState={request.buildScanState}
              xraySummary={request.xraySummary}
              canDownload
            />
          )}

          {claim.assignedCredential && (
            <div className="testing-subpanel" aria-label="Assigned private test credentials">
              <div className="testing-row-between">
                <div className="testing-stack-sm" style={{ gap: 4 }}>
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <LockSimple size={14} aria-hidden="true" />
                    Your Assigned Private Test Credentials (Slot #{(claim.credentialSlotIndex ?? 0) + 1})
                  </strong>
                  <code className="testing-mono" style={{ fontSize: 13 }}>
                    {claim.assignedCredential}
                  </code>
                </div>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() => {
                    void navigator.clipboard?.writeText(claim.assignedCredential || "");
                    toast("Test credentials copied.");
                  }}
                >
                  <Copy size={13} aria-hidden="true" />
                  Copy Credentials
                </button>
              </div>
            </div>
          )}
        </section>

        {isClaimed ? (
          <form className="testing-stack" onSubmit={event => void handleSubmitReport(event)}>
            {/* Full-Session Direct-to-R2 Screen & Audio Recorder */}
            <SessionRecorderBar
              ref={sessionRecorderRef}
              claimId={claim.id}
              requirement={request.recordingRequirement || "optional"}
              initialRecording={sessionRecording}
              onRecordingChange={setSessionRecording}
              onBusyChange={setRecordingBusy}
              onLiveStateChange={setLiveRecState}
              disabled={submitting}
            />

            {/* General Proof-of-Work Media */}
            <section className="testing-panel" aria-labelledby="workbench-proof-heading">
              <div className="testing-row-between">
                <div>
                  <h2 id="workbench-proof-heading">2. Proof-of-Work Clips &amp; Screenshots</h2>
                  <p className="testing-muted">
                    {request.targetKind === "glint"
                      ? "Optional alongside verified Glint playtime, recommended for visual or audio bugs."
                      : "Required: record at least 1 screen/voice clip OR upload at least 2 unique screenshots. Reusing files from previous tests is blocked."}
                  </p>
                </div>
                {mediaRequirementMet && (
                  <span className="testing-chip is-success">
                    <Check size={13} aria-hidden="true" />
                    Proof Requirement Met
                  </span>
                )}
              </div>

              <div className="testing-row">
                {canRecord("screen") && (
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      setActiveRecorder(prev => (prev === "screen" ? null : "screen"))
                    }
                  >
                    <MonitorPlay size={15} aria-hidden="true" />
                    Record Screen + Mic (60s)
                  </button>
                )}
                {canRecord("voice") && (
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => setActiveRecorder(prev => (prev === "voice" ? null : "voice"))}
                  >
                    <Microphone size={15} aria-hidden="true" />
                    Record Voice Note (180s)
                  </button>
                )}
                <label className="button subtle small" style={{ cursor: "pointer" }}>
                  <span>{uploadingFiles ? "Uploading..." : "Upload Screenshots / Clips"}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp,image/gif,video/webm,video/mp4,audio/webm"
                    disabled={uploadingFiles}
                    onChange={e => {
                      void handleFileInput(e.target.files);
                      e.target.value = "";
                    }}
                    style={{ display: "none" }}
                  />
                </label>
                <label className="button subtle small" style={{ cursor: "pointer" }}>
                  <PushPin size={14} aria-hidden="true" />
                  <span>Pin &amp; Upload Screenshot</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingFiles}
                    onChange={e => {
                      const picked = e.target.files?.[0];
                      if (picked) setAnnotatingFile({ file: picked });
                      e.target.value = "";
                    }}
                    style={{ display: "none" }}
                  />
                </label>
              </div>

              {activeRecorder && (
                <MediaRecorderWidget
                  kind={activeRecorder}
                  onUpload={handleUploadProofFile}
                  onClose={() => setActiveRecorder(null)}
                  closeOnUpload
                  submitLabel={`Upload ${activeRecorder === "screen" ? "Screen Clip" : "Voice Note"}`}
                />
              )}

              {attachedMedia.length > 0 && (
                <div className="testing-media-grid">
                  {attachedMedia.map(item => (
                    <SubmissionMediaCard
                      key={item.id}
                      mediaId={item.id}
                      knownMime={item.mime}
                      knownName={item.name}
                      inspectionState={item.inspectionState}
                      validationError={item.validationError}
                      localUrl={item.localUrl}
                      onRemove={() => removeProofMedia(item.id)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Curated Per-Task Responses */}
            <section className="testing-panel" aria-labelledby="workbench-scenarios-heading">
              <div className="testing-row-between">
                <div>
                  <h2 id="workbench-scenarios-heading">
                    3. Curated Task Results ({request.scenarios.length})
                  </h2>
                  <p className="testing-muted">
                    {isSequential
                      ? `Sequential Blind-Step Mode: complete step ${Math.min(unlockedStepIndex + 1, request.scenarios.length)} of ${request.scenarios.length} to reveal the next task without spoilers.`
                      : "Complete every required task using its requested format and character floor. Do not pad responses or copy-paste task instructions."}
                  </p>
                </div>
                {isSequential && (
                  <span className="testing-chip is-info testing-num">
                    Step {Math.min(unlockedStepIndex + 1, request.scenarios.length)} /{" "}
                    {request.scenarios.length}
                  </span>
                )}
              </div>

              <div className="testing-stack-sm">
                {request.scenarios.map((scenario, idx) => {
                  const lockedStep = isSequential && idx > unlockedStepIndex;
                  if (lockedStep) {
                    return (
                      <div key={scenario.id} className="testing-locked-card" aria-label={`Locked step ${idx + 1}`}>
                        <div className="testing-row-between">
                          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <LockSimple size={14} aria-hidden="true" />
                            Step {idx + 1} locked until previous task is complete
                          </strong>
                          <span className="testing-chip">Blind-Step Mode</span>
                        </div>
                      </div>
                    );
                  }
                  const draft = scenarioDrafts[idx] || {
                    scenarioId: scenario.id,
                    verdict: "pass" as ScenarioVerdict,
                    rating: 4,
                    yesNo: null,
                    skipped: false,
                    note: "",
                    evidenceMediaIds: []
                  };
                  const count = draft.note.trim().length;
                  const minChars = scenario.minChars || TESTING_LIMITS.minScenarioNoteChars;
                  const isOver = Boolean(scenario.maxChars && count > scenario.maxChars);
                  const isValid = count >= minChars && !isOver;
                  const stepComplete = stepCompletionFlags[idx];
                  const taskMedia = draft.evidenceMediaIds
                    .map(id => attachedMedia.find(m => m.id === id))
                    .filter((item): item is AttachedProof => Boolean(item));

                  return (
                    <div
                      key={scenario.id}
                      ref={el => {
                        taskCardRefs.current[idx] = el;
                      }}
                      className="testing-subpanel"
                    >
                      <div className="testing-row-between">
                        <div className="testing-stack-sm" style={{ gap: 4 }}>
                          <div className="testing-row" style={{ gap: 6 }}>
                            <strong>
                              {idx + 1}. {scenario.title}
                            </strong>
                            <span className={`testing-chip ${scenario.required ? "is-info" : ""}`}>
                              {scenario.required ? "Required" : "Optional"}
                            </span>
                            {scenario.evidenceType !== "none" && (
                              <span className="testing-chip is-warning">
                                {SCENARIO_EVIDENCE_TYPE_LABELS[scenario.evidenceType]}
                              </span>
                            )}
                          </div>
                          <p className="testing-muted">{scenario.instructions}</p>
                          {scenario.expectedOutcome && (
                            <p className="testing-muted">
                              <strong>Check for:</strong> {scenario.expectedOutcome}
                            </p>
                          )}
                        </div>

                        {!scenario.required && (
                          <label className="testing-task-toggle">
                            <input
                              type="checkbox"
                              checked={draft.skipped}
                              onChange={e =>
                                setScenarioDrafts(prev =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, skipped: e.target.checked } : item
                                  )
                                )
                              }
                            />
                            <span>Skip optional task</span>
                          </label>
                        )}
                      </div>

                      {!draft.skipped && (
                        <>
                          <div className="testing-row-between">
                            {scenario.responseType === "verdict" && (
                              <div
                                className="testing-outcome-group"
                                role="group"
                                aria-label={`Verdict for ${scenario.title}`}
                              >
                                {(["pass", "fail", "blocked"] as const).map(verdict => (
                                  <button
                                    key={verdict}
                                    type="button"
                                    className={`testing-outcome-btn is-${verdict}`}
                                    aria-pressed={draft.verdict === verdict}
                                    onClick={() =>
                                      setScenarioDrafts(prev =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, verdict } : item
                                        )
                                      )
                                    }
                                  >
                                    {verdict === "pass"
                                      ? "Pass"
                                      : verdict === "fail"
                                        ? "Fail"
                                        : "Blocked"}
                                  </button>
                                ))}
                              </div>
                            )}

                            {scenario.responseType === "rating" && (
                              <div className="testing-row">
                                <span className="testing-muted">Rating (1-5):</span>
                                <StarRatingInput
                                  label={`Rating for ${scenario.title}`}
                                  value={draft.rating}
                                  onChange={next =>
                                    setScenarioDrafts(prev =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, rating: next } : item
                                      )
                                    )
                                  }
                                />
                              </div>
                            )}

                            {scenario.responseType === "yes_no" && (
                              <div
                                className="testing-outcome-group"
                                role="group"
                                aria-label={`Yes or No for ${scenario.title}`}
                              >
                                <button
                                  type="button"
                                  className="testing-outcome-btn is-pass"
                                  aria-pressed={draft.yesNo === true}
                                  onClick={() =>
                                    setScenarioDrafts(prev =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, yesNo: true } : item
                                      )
                                    )
                                  }
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  className="testing-outcome-btn is-fail"
                                  aria-pressed={draft.yesNo === false}
                                  onClick={() =>
                                    setScenarioDrafts(prev =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, yesNo: false } : item
                                      )
                                    )
                                  }
                                >
                                  No
                                </button>
                              </div>
                            )}
                          </div>

                          <textarea
                            rows={3}
                            aria-label={`Task ${idx + 1} notes`}
                            value={draft.note}
                            onFocus={() => {
                              sessionRecorderRef.current?.stampChapter(
                                `Task ${idx + 1}: ${scenario.title}`,
                                "task",
                                scenario.id
                              );
                            }}
                            onChange={e =>
                              setScenarioDrafts(prev =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, note: e.target.value } : item
                                )
                              )
                            }
                            placeholder={`Report exact behavior observed (min ${minChars} characters${scenario.maxChars ? `, max ${scenario.maxChars}` : ""})...`}
                          />

                          <div className="testing-row-between">
                            <span
                              className={`testing-char-meter ${
                                isOver ? "is-over" : isValid ? "is-valid" : "is-short"
                              }`}
                            >
                              {count} / {minChars} min characters
                              {scenario.maxChars ? ` (max ${scenario.maxChars})` : ""}
                            </span>

                            {scenario.evidenceType !== "none" && (
                              <label className="button subtle small" style={{ cursor: "pointer" }}>
                                <span>
                                  {uploadingTaskIndex === idx
                                    ? "Uploading..."
                                    : scenario.evidenceType === "screenshot"
                                      ? "Attach Task Screenshot"
                                      : "Attach Task Clip"}
                                </span>
                                <input
                                  type="file"
                                  accept={
                                    scenario.evidenceType === "screenshot"
                                      ? "image/png,image/jpeg,image/webp,image/gif"
                                      : "video/webm,video/mp4,audio/webm"
                                  }
                                  disabled={uploadingTaskIndex !== null}
                                  onChange={e => {
                                    void handleTaskEvidenceUpload(idx, e.target.files);
                                    e.target.value = "";
                                  }}
                                  style={{ display: "none" }}
                                />
                              </label>
                            )}
                          </div>

                          {taskMedia.length > 0 && (
                            <div className="testing-row">
                              {taskMedia.map(m => (
                                <span key={m.id} className="testing-chip is-success">
                                  <Check size={12} aria-hidden="true" />
                                  {m.name}
                                </span>
                              ))}
                            </div>
                          )}

                          {isSequential && idx === unlockedStepIndex && idx < request.scenarios.length - 1 && (
                            <div className="testing-row">
                              <button
                                type="button"
                                className="button small"
                                disabled={!stepComplete}
                                onClick={() => {
                                  const nextIdx = idx + 1;
                                  setUnlockedStepIndex(nextIdx);
                                  const nextSc = request.scenarios[nextIdx];
                                  if (nextSc) {
                                    sessionRecorderRef.current?.stampChapter(
                                      `Task ${nextIdx + 1}: ${nextSc.title}`,
                                      "task",
                                      nextSc.id
                                    );
                                  }
                                }}
                              >
                                <Check size={14} aria-hidden="true" />
                                Complete Step {idx + 1} &amp; Reveal Step {idx + 2}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Structured Bugs & Friction */}
            <section className="testing-panel" aria-labelledby="workbench-bugs-heading">
              {request.knownIssues && request.knownIssues.length > 0 && (
                <div className="testing-banner is-info" style={{ marginBottom: 10 }}>
                  <strong>Known Issues (Do Not Re-Report)</strong>
                  <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                    {request.knownIssues.map((issue, idx) => (
                      <li key={idx}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="testing-row-between">
                <div>
                  <h2 id="workbench-bugs-heading">4. Structured Bugs &amp; Friction ({bugs.length})</h2>
                  <p className="testing-muted">
                    Log concrete bugs or UX friction items with exact reproduction steps.
                  </p>
                </div>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={addTimestampedBugDraft}
                >
                  <Plus size={14} aria-hidden="true" />
                  Add Bug / Friction
                </button>
              </div>

              {bugs.map((bug, idx) => (
                <div key={bug.id} className="testing-bug-card">
                  <div className="testing-row-between">
                    <strong>Issue #{idx + 1}</strong>
                    <button
                      type="button"
                      className="button subtle small"
                      aria-label={`Remove bug ${idx + 1}`}
                      onClick={() => setBugs(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <div className="testing-form-grid-3">
                    <Field label="Category" name={`bug-cat-${idx}`}>
                      <select
                        value={bug.category}
                        onChange={e =>
                          setBugs(prev =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, category: e.target.value as TestBugCategory }
                                : item
                            )
                          )
                        }
                      >
                        {(Object.keys(BUG_CATEGORY_LABELS) as TestBugCategory[]).map(cat => (
                          <option key={cat} value={cat}>
                            {BUG_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Severity" name={`bug-sev-${idx}`}>
                      <select
                        value={bug.severity}
                        onChange={e =>
                          setBugs(prev =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, severity: e.target.value as TestBugSeverity }
                                : item
                            )
                          )
                        }
                      >
                        {(Object.keys(BUG_SEVERITY_LABELS) as TestBugSeverity[]).map(sev => (
                          <option key={sev} value={sev}>
                            {BUG_SEVERITY_LABELS[sev]}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Video Timestamp (sec, optional)" name={`bug-ts-${idx}`}>
                      <input
                        type="number"
                        min={0}
                        max={3600}
                        value={bug.clipTimestampSec}
                        onChange={e =>
                          setBugs(prev =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, clipTimestampSec: e.target.value } : item
                            )
                          )
                        }
                        placeholder="e.g. 24"
                      />
                    </Field>
                  </div>

                  <Field label="Summary" name={`bug-summary-${idx}`} required>
                    <input
                      type="text"
                      value={bug.summary}
                      onChange={e =>
                        setBugs(prev =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, summary: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Short factual title of the issue"
                    />
                  </Field>

                  <Field label="Reproduction Steps" name={`bug-repro-${idx}`} required>
                    <textarea
                      rows={2}
                      value={bug.reproSteps}
                      onChange={e =>
                        setBugs(prev =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, reproSteps: e.target.value } : item
                          )
                        )
                      }
                      placeholder="1. Open settings 2. Toggle fullscreen 3. Observe input freeze"
                    />
                  </Field>
                </div>
              ))}
            </section>

            {/* Environment & Submit */}
            <section className="testing-panel">
              <div className="testing-row-between">
                <div>
                  <strong>Auto-Captured Environment</strong>
                  <div className="testing-row" style={{ marginTop: 6 }}>
                    {envInfo.os && <span className="testing-chip">{envInfo.os}</span>}
                    {envInfo.browser && <span className="testing-chip">{envInfo.browser}</span>}
                    {envInfo.viewport && (
                      <span className="testing-chip testing-mono">{envInfo.viewport}</span>
                    )}
                    {envInfo.device && <span className="testing-chip">{envInfo.device}</span>}
                  </div>
                </div>
                <button
                  type="submit"
                  className="button"
                  disabled={
                    submitting ||
                    hasPendingProof ||
                    Boolean(deviceMismatch) ||
                    minTimeRemainingSec > 0
                  }
                >
                  {submitting
                    ? "Submitting Report..."
                    : deviceMismatch
                      ? request.webDeviceTarget === "desktop"
                        ? "Desktop Browser Required"
                        : "Mobile Browser Required"
                      : minTimeRemainingSec > 0
                        ? `Wait ${formatDurationClock(minTimeRemainingSec)} (Min Test Time)`
                        : hasPendingProof
                          ? "Scanning Proof Files..."
                          : "Submit Test Report"}
                </button>
              </div>
            </section>
          </form>
        ) : (
          /* Post-submission read-only & Appeal / Rate Creator view */
          <div className="testing-stack">
            {(justSubmitted || claim.status === "submitted") && !nextStepsDismissed && (
              <section
                className="next-step-bar"
                role="status"
                aria-label="Next steps after submitting test report"
              >
                <div className="next-step-bar-head">
                  <div className="next-step-bar-copy">
                    <span className="next-step-bar-eyebrow">Report submitted</span>
                    <h2 className="next-step-bar-title">
                      {claim.bountyCents > 0
                        ? "Your paid test report is with the creator"
                        : "Your test report is in review"}
                    </h2>
                    <p className="next-step-bar-body">
                      {claim.bountyCents > 0
                        ? "Claim another open test while the creator reviews and sends your payout."
                        : "Pick up another open test to build your rank, or track your review status."}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="next-step-bar-dismiss"
                    aria-label="Dismiss next steps"
                    onClick={() => setNextStepsDismissed(true)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <div className="next-step-bar-actions">
                  <Link className="button small" to="/testing">
                    Browse More Open Tests
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <Link className="button subtle small" to="/workspace/testing">
                    Track Rank &amp; Payouts
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </section>
            )}
            {submission?.isPaid && submission.paymentStatus === "awaiting_payment" && (
              <section className="testing-banner is-info">
                <strong>Awaiting Creator Payment ({formatCountdown(claim.reviewDeadlineAt, nowMs)})</strong>
                <p>
                  The creator sees a randomized 50% preview until they pay {formatCents(claim.bountyCents)} directly to your Stripe account. If they refuse or let the 72-hour window expire, they are permanently banned from paid testing.
                </p>
              </section>
            )}

            {submission?.isPaid && submission.paymentStatus === "paid" && (
              <section className="testing-banner is-success">
                <strong>
                  Paid Directly ({formatCents(submission.paidAmountCents ?? claim.bountyCents)})
                </strong>
                <p>
                  Your report is approved and payment went straight to your connected Stripe account with no Foundry cut.
                </p>
              </section>
            )}

            {submission?.isPaid && submission.paymentStatus === "refused" && (
              <section className="testing-banner is-warning">
                <strong>Creator Did Not Pay (Creator Permanently Banned)</strong>
                <p>
                  This creator refused or missed payment on your report and has been permanently banned from paid tests. Your reliability score and completion rate were not penalized.
                </p>
              </section>
            )}

            {submission?.creatorRejection && (
              <section className="testing-banner is-error" role="alert">
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Warning size={16} aria-hidden="true" />
                  Submission Rejected:{" "}
                  {REJECTION_REASON_LABELS[submission.creatorRejection.reason]}
                </strong>
                <p>Creator note: {submission.creatorRejection.note}</p>
                <p>
                  Appeal window:{" "}
                  {formatCountdown(submission.creatorRejection.appealDeadlineAt, nowMs)}
                </p>
              </section>
            )}

            {claim.status === "rejected_pending_appeal" &&
              submission &&
              !submission.testerAppeal && (
                <form
                  className="testing-panel"
                  onSubmit={event => void handleAppeal(event)}
                  aria-label="48-Hour Rejection Appeal"
                >
                  <h2>File 48-Hour Appeal</h2>
                  <p className="testing-muted">
                    If you delivered Proof of Work and followed the required tasks, submit an appeal. Frivolous appeals incur +2 quality strikes.
                  </p>
                  <Field label="Appeal Statement (min 20 characters)" name="appealNote" required>
                    <textarea
                      rows={4}
                      value={appealNote}
                      onChange={e => setAppealNote(e.target.value)}
                      placeholder="Point directly to the timestamps, screenshots, or task notes proving completion."
                      minLength={20}
                      required
                    />
                  </Field>
                  <div className="testing-row">
                    <button type="submit" className="button" disabled={appealing}>
                      {appealing ? "Submitting Appeal..." : "Submit Appeal"}
                    </button>
                  </div>
                </form>
              )}

            {submission?.testerAppeal && (
              <section className="testing-banner is-info">
                <strong>Appeal Status: {submission.testerAppeal.status}</strong>
                <p>{submission.testerAppeal.note}</p>
                {submission.testerAppeal.resolutionNote && (
                  <p>Resolution: {submission.testerAppeal.resolutionNote}</p>
                )}
              </section>
            )}

            {submission && (
              <section className="testing-panel" aria-label="Submitted Test Report">
                <div className="testing-row-between">
                  <h2>Submitted Report</h2>
                  {claim.status === "submitted" && claim.reviewDeadlineAt && (
                    <span className="testing-chip is-info">
                      {submission.isPaid
                        ? `Pay deadline: ${formatCountdown(claim.reviewDeadlineAt, nowMs)}`
                        : `Auto-approve in ${formatCountdown(claim.reviewDeadlineAt, nowMs)}`}
                    </span>
                  )}
                  {submission.creatorRating !== undefined && (
                    <span className="testing-chip is-success">
                      Creator Rating: {submission.creatorRating}/5*
                    </span>
                  )}
                </div>

                {submission.creatorRatingNote && (
                  <p className="testing-muted">Creator feedback: {submission.creatorRatingNote}</p>
                )}

                {sessionRecording && (
                  <SessionRecordingPlayer
                    recording={sessionRecording}
                    bountyLabel={claim.bountyCents > 0 ? formatCents(claim.bountyCents) : undefined}
                  />
                )}

                <div className="testing-stack-sm">
                  {submission.scenarioResults.map((result, idx) => {
                    const scenario = request.scenarios.find(s => s.id === result.scenarioId);
                    return (
                      <div key={result.scenarioId} className="testing-subpanel">
                        <div className="testing-row-between">
                          <strong>
                            {idx + 1}. {scenario?.title || result.scenarioId}
                          </strong>
                          {result.skipped ? (
                            <span className="testing-chip">SKIPPED</span>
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

                {submission.bugs.length > 0 && (
                  <div className="testing-stack-sm">
                    <h3>Logged Bugs &amp; Friction ({submission.bugs.length})</h3>
                    {submission.bugs.map(bug => (
                      <div key={bug.id} className="testing-bug-card">
                        <div className="testing-row">
                          <span className="testing-chip">{BUG_CATEGORY_LABELS[bug.category]}</span>
                          <span className="testing-chip is-warning">
                            {BUG_SEVERITY_LABELS[bug.severity]}
                          </span>
                          <strong>{bug.summary}</strong>
                        </div>
                        <p className="testing-muted">{bug.reproSteps}</p>
                      </div>
                    ))}
                  </div>
                )}

                {submission.mediaIds.length > 0 && (
                  <div className="testing-media-grid">
                    {submission.mediaIds.map(mediaId => {
                      const meta = submission.media?.find(entry => entry.id === mediaId);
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
                )}
              </section>
            )}

            {isReviewed && submission && !submission.testerCreatorRating && (
              <form
                className="testing-panel"
                onSubmit={event => void handleRateCreator(event)}
                aria-label="Rate Creator Reliability"
              >
                <h2>Rate Creator (1 to 5 Stars)</h2>
                <p className="testing-muted">
                  Your scores update this host&apos;s public Reliability badge on future test requests.
                </p>
                <div className="testing-form-grid-3">
                  <div className="testing-stack-sm">
                    <strong>Build Stability</strong>
                    <StarRatingInput
                      label="Build stability rating"
                      value={stability}
                      onChange={setStability}
                    />
                  </div>
                  <div className="testing-stack-sm">
                    <strong>Brief Clarity</strong>
                    <StarRatingInput
                      label="Brief clarity rating"
                      value={clarity}
                      onChange={setClarity}
                    />
                  </div>
                  <div className="testing-stack-sm">
                    <strong>Review Fairness</strong>
                    <StarRatingInput
                      label="Review fairness rating"
                      value={fairness}
                      onChange={setFairness}
                    />
                  </div>
                </div>
                <Field label="Optional Note" name="creatorRatingNote">
                  <textarea
                    rows={2}
                    value={creatorNote}
                    onChange={e => setCreatorNote(e.target.value)}
                    placeholder="Concise feedback about this host's brief or build quality"
                  />
                </Field>
                <div className="testing-row">
                  <button type="submit" className="button" disabled={ratingBusy}>
                    {ratingBusy ? "Saving..." : "Submit Creator Rating"}
                  </button>
                </div>
              </form>
            )}

            {submission?.testerCreatorRating && (
              <section className="testing-subpanel">
                <strong>
                  Your Creator Rating: {submission.testerCreatorRating.overall.toFixed(1)}/5* (Stability{" "}
                  {submission.testerCreatorRating.stability} · Clarity{" "}
                  {submission.testerCreatorRating.clarity} · Fairness{" "}
                  {submission.testerCreatorRating.fairness})
                </strong>
                {submission.testerCreatorRating.note && (
                  <p className="testing-muted">{submission.testerCreatorRating.note}</p>
                )}
              </section>
            )}
          </div>
        )}

        {annotatingFile && (
          <ScreenshotAnnotatorModal
            file={annotatingFile.file}
            onCancel={() => setAnnotatingFile(null)}
            onSave={annotated => void handleSaveAnnotatedScreenshot(annotated)}
          />
        )}

        {showBrokenModal && (
          <Modal title="Flag Broken Build & Release Slot" onClose={() => setShowBrokenModal(false)}>
            <div className="testing-stack">
              <p className="testing-muted">
                Use this when the build fails to boot, crashes immediately, or the target link is unreachable. Two independent broken-build flags within 24 hours automatically pause the request and alert the creator.
              </p>
              <Field label="What is broken?" name="brokenReason" required>
                <textarea
                  rows={3}
                  value={brokenReason}
                  onChange={e => setBrokenReason(e.target.value)}
                  placeholder="Example: WebGL build throws a 404 for data.wasm on load and hangs on a black screen."
                  required
                />
              </Field>
              <div className="testing-row">
                <button
                  type="button"
                  className="button"
                  disabled={releasing}
                  onClick={() => void handleRelease(true)}
                >
                  {releasing ? "Flagging..." : "Flag Broken Build & Release"}
                </button>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => setShowBrokenModal(false)}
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
