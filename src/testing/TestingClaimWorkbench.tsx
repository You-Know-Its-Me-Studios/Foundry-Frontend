import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowSquareOut,
  Check,
  Clock,
  Flag,
  GameController,
  Microphone,
  MonitorPlay,
  Plus,
  Trash,
  Warning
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
  type ScenarioVerdict,
  type SubmissionEnvironment,
  type TestBugCategory,
  type TestBugSeverity
} from "../services/testing";
import {
  PackageXRaySafetyCard,
  StarRatingInput,
  SubmissionMediaCard
} from "./shared";
import "./testing.css";

type ScenarioDraftState = {
  scenarioId: string;
  verdict: ScenarioVerdict;
  note: string;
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
  const [activeRecorder, setActiveRecorder] = useState<RecordingKind | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [envInfo, setEnvInfo] = useState<SubmissionEnvironment>(() => detectBrowserEnvironment());
  const [submitting, setSubmitting] = useState(false);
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
        setScenarioDrafts(prev => {
          if (prev.length === res.request.scenarios.length) return prev;
          return res.request.scenarios.map(sc => ({
            scenarioId: sc.id,
            verdict: "pass",
            note: ""
          }));
        });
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
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    document.title = data?.request
      ? `Workbench: ${data.request.title} · Foundry Testing`
      : "Claim Workbench · Foundry Testing";
  }, [data?.request]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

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
        results.filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)).map(e => [e.mediaId, e.status])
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

  const mediaRequirementMet = useMemo(() => {
    if (!data) return false;
    if (data.request.targetKind === "glint") return true;
    const usable = attachedMedia.filter(m => !isFailedProofState(m.inspectionState));
    const hasClip = usable.some(
      m => m.mime.startsWith("video/") || m.mime.startsWith("audio/")
    );
    const imageCount = usable.filter(m => m.mime.startsWith("image/")).length;
    return hasClip || imageCount >= 2;
  }, [data, attachedMedia]);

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

    for (let i = 0; i < scenarioDrafts.length; i++) {
      const item = scenarioDrafts[i];
      if (item.note.trim().length < TESTING_LIMITS.minScenarioNoteChars) {
        setValidationError(
          `Scenario ${i + 1} needs at least ${TESTING_LIMITS.minScenarioNoteChars} characters of concrete notes (currently ${item.note.trim().length}).`
        );
        return;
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
        scenarioResults: scenarioDrafts.map(s => ({
          scenarioId: s.scenarioId,
          verdict: s.verdict,
          note: s.note.trim()
        })),
        bugs: parsedBugs,
        mediaIds: attachedMedia.map(m => m.id),
        environment: liveEnv,
        glintSessionIds: data.claim.glintSessionIds || []
      });
      toast("Test report submitted. Creator has 5 days to review before auto-release.");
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
    "appeal_overturned"
  ].includes(claim.status);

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
              {claim.bountyCents > 0 ? `${formatCents(claim.bountyCents)} Bounty` : "Free ($0)"}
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
        </section>

        {isClaimed ? (
          <form className="testing-stack" onSubmit={event => void handleSubmitReport(event)}>
            {/* Proof-of-Work Media */}
            <section className="testing-panel" aria-labelledby="workbench-proof-heading">
              <div className="testing-row-between">
                <div>
                  <h2 id="workbench-proof-heading">2. Proof-of-Work Clips &amp; Screenshots</h2>
                  <p className="testing-muted">
                    {request.targetKind === "glint"
                      ? "Optional alongside verified Glint playtime, recommended for visual or audio bugs."
                      : "Required: record at least 1 screen/voice clip OR upload at least 2 unique screenshots."}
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
                      onRemove={() => {
                        if (item.localUrl) {
                          localUrlsRef.current.delete(item.localUrl);
                          try {
                            URL.revokeObjectURL(item.localUrl);
                          } catch {
                            /* ignore */
                          }
                        }
                        setAttachedMedia(prev => prev.filter(entry => entry.id !== item.id));
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Per-Scenario Verdicts */}
            <section className="testing-panel" aria-labelledby="workbench-scenarios-heading">
              <h2 id="workbench-scenarios-heading">
                3. Scenario Results ({request.scenarios.length})
              </h2>
              <p className="testing-muted">
                Mark each scenario Pass, Fail, or Blocked and write at least{" "}
                {TESTING_LIMITS.minScenarioNoteChars} characters of direct, concrete findings.
              </p>

              <div className="testing-stack-sm">
                {request.scenarios.map((scenario, idx) => {
                  const draft = scenarioDrafts[idx] || {
                    scenarioId: scenario.id,
                    verdict: "pass" as ScenarioVerdict,
                    note: ""
                  };
                  const count = draft.note.trim().length;
                  const valid = count >= TESTING_LIMITS.minScenarioNoteChars;
                  return (
                    <div key={scenario.id} className="testing-subpanel">
                      <div className="testing-row-between">
                        <div>
                          <strong>
                            {idx + 1}. {scenario.title}
                          </strong>
                          <p className="testing-muted">{scenario.instructions}</p>
                        </div>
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
                      </div>

                      <textarea
                        rows={3}
                        aria-label={`Scenario ${idx + 1} notes`}
                        value={draft.note}
                        onChange={e =>
                          setScenarioDrafts(prev =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, note: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Describe exact behavior observed, friction encountered, or what broke (min 40 characters)..."
                      />
                      <div className="testing-row-between">
                        <span
                          className={`testing-char-meter ${valid ? "is-valid" : "is-short"}`}
                        >
                          {count} / {TESTING_LIMITS.minScenarioNoteChars} min characters
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Structured Bugs & Friction */}
            <section className="testing-panel" aria-labelledby="workbench-bugs-heading">
              <div className="testing-row-between">
                <div>
                  <h2 id="workbench-bugs-heading">4. Structured Bugs &amp; Friction ({bugs.length})</h2>
                  <p className="testing-muted">
                    Log concrete bugs or UX friction items. Creators can export each entry to Alloy Kanban in 1 click.
                  </p>
                </div>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() =>
                    setBugs(prev => [
                      ...prev,
                      {
                        id: `bug_${Date.now()}_${prev.length}`,
                        category: "bug",
                        severity: "medium",
                        summary: "",
                        reproSteps: "",
                        clipTimestampSec: ""
                      }
                    ])
                  }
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
                  disabled={submitting || hasPendingProof || Boolean(deviceMismatch)}
                >
                  {submitting
                    ? "Submitting Report..."
                    : deviceMismatch
                      ? request.webDeviceTarget === "desktop"
                        ? "Desktop Browser Required"
                        : "Mobile Browser Required"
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
                    If you delivered real Proof of Work and followed the required scenarios, submit an appeal. Frivolous appeals incur +2 slop strikes; bad-faith rejections force payout.
                  </p>
                  <Field label="Appeal Statement (min 20 characters)" name="appealNote" required>
                    <textarea
                      rows={4}
                      value={appealNote}
                      onChange={e => setAppealNote(e.target.value)}
                      placeholder="Point directly to the timestamps, screenshots, or scenario notes proving completion."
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
                      Auto-release in {formatCountdown(claim.reviewDeadlineAt, nowMs)}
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

                <div className="testing-stack-sm">
                  {submission.scenarioResults.map((result, idx) => {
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
