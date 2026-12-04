import { SellerNetPreview, sellerNet, useSellerFeeTerms } from "../components/SellerNetPreview";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Clock, LockSimple, Warning, X } from "@/components/icons";
import { useApp } from "../app/state";
import { ServiceError, type MediaAttachment } from "../domain/models";
import { FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { MediaImage } from "../components/ui/media";
import { LoadingIcon } from "../components/loading/Loaders";
import { PlayEmpty, PlayLoader } from "./brand";
import { services } from "../services";
import { authClient } from "../services/api";
import { putUploadPart } from "../uploads/transport";
import {
  dollars,
  durationLabel,
  playApi,
  sizeLabel,
  studioApi,
  studioSdkApi,
  supportApi,
  type PlayAchievementDef,
  type PlayActiveSale,
  type PlayGame,
  type PlayLeaderboardDef,
  type PlayLeaderboardEntry,
  type StudioGame,
  type StudioDocument,
  type StudioGameInput,
  type StudioOrder,
  type StudioUpload,
} from "./api";
import { requestState, SupportThread } from "./support";
import { PLAY_PASS_CREATOR_NOTE, PlayError, usePlayResource } from "./PlayPages";
import { usePlayMe, useSignIn } from "./PlayApp";
import { RatingQuestions } from "../components/RatingQuestions";
import { AiDisclosureEditor, DEFAULT_AI_DISCLOSURE } from "../components/AiDisclosure";

const CONTROLS = [["keyboard", "Keyboard"], ["gamepad", "Controller"], ["touch", "Touch"]] as const;
const ORIENTATIONS = [["landscape", "Landscape"], ["portrait", "Portrait"], ["any", "Any orientation"]] as const;
/** Where a game plays. Desktop Only is hidden and blocked on mobile/app; Mobile Only is hidden and blocked on desktop. */
const SCREENS = [
  ["desktop", "Desktop Only", "Built for desktop computers. Hidden on mobile and the app."],
  ["both", "Desktop and Mobile", "Works on desktop and touch devices. Adds the Optimized for Mobile tag."],
  ["mobile", "Mobile Only", "Phones and tablets only. Hidden on desktop."],
] as const;
const STATE_LABELS: Record<PlayGame["state"], string> = {
  draft: "Private draft",
  published: "Public",
  delisted: "Private draft",
  hidden: "Removed by Foundry",
};

/** Uploads still moving through storage, inspection and Package X-Ray. */
const working = (upload?: StudioUpload) =>
  !!upload && ["uploading", "quarantined", "scanning", "inspecting", "inspection_passed"].includes(upload.state);

/** A status stamp: a square dot, an icon and the word (Public, Private draft, Removed by Foundry). */
function VisibilityPill({ state }: { state: PlayGame["state"] }) {
  const isPublic = state === "published";
  const isHidden = state === "hidden";
  const tone = isPublic ? "is-ready" : isHidden ? "is-blocked" : "is-draft";
  return (
    <span className={`play-neutral-pill studio-status-badge ${tone}`}>
      <span className="studio-status-square" aria-hidden="true" />
      {isPublic ? (
        <Check size={13} aria-hidden="true" />
      ) : isHidden ? (
        <Warning size={13} aria-hidden="true" />
      ) : (
        <LockSimple size={13} aria-hidden="true" />
      )}
      {STATE_LABELS[state]}
    </span>
  );
}

function StudioError({ error, retry }: { error: string; retry?: () => void }) {
  return <PlayError message={error} retry={retry} />;
}

function useStudioAccess(error?: unknown) {
  return error instanceof ServiceError && error.code === "ONBOARDING_REQUIRED";
}

/** A Studio request refused because the account has not finished Foundry setup. */
const needsSetup = (resource: { code?: string; error?: string }) =>
  resource.code === "ONBOARDING_REQUIRED" || /setup/i.test(resource.error || "");

/** `embedded` is for a page that already has its own heading above this notice. */
function SetupRequired({ embedded = false }: { embedded?: boolean }) {
  const notice = (
    <PlayEmpty
      heading={embedded ? "h2" : "h1"}
      title="Finish your Foundry setup to publish games"
      action={<a className="play-button play-button-accent" href={`${FOUNDRY_ORIGIN}/onboarding`}>Finish setup</a>}
    >
      <p>Publishing games uses your Foundry creator profile. Finish Foundry setup first.</p>
    </PlayEmpty>
  );
  return embedded ? notice : <div className="play-page">{notice}</div>;
}

/** Unauthorized Studio deep-link screen: leaks zero private game titles or metadata. */
function StudioUnauthorized() {
  const { account, toast } = useApp(), { reload } = usePlayMe(), signIn = useSignIn();
  const [busy, setBusy] = useState(false);

  const switchAccount = async () => {
    if (!account) {
      signIn();
      return;
    }
    setBusy(true);
    try {
      await authClient.logout();
      reload();
      signIn();
    } catch {
      toast("Could not switch accounts. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="play-page play-narrow">
      <PlayEmpty
        heading="h1"
        title="You don't have access to this Studio page"
        action={
          <div className="play-actions">
            <button type="button" className="play-button" disabled={busy} onClick={() => void switchAccount()}>
              Switch account
            </button>
            <Link className="play-button" to={playPath("/")}>
              Back to Glint
            </Link>
          </div>
        }
      >
        <p>Sign in with the creator account that owns this game, or return to Glint.</p>
      </PlayEmpty>
    </div>
  );
}

/** One entry on a Studio sheet: its name in the margin column, its fields and facts beside it. */
function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="studio-entry" id={id} aria-label={title}>
      <h2>{title}</h2>
      <div className="studio-entry-body">{children}</div>
    </section>
  );
}

/** A Studio page outside the release log: its heading, one line about it, then its content. */
function StudioSheet({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <div className="play-page studio-sheet">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>{title}</h1>
          <p className="play-muted">{lede}</p>
        </div>
      </header>
      {children}
    </div>
  );
}

function StudioSignedOut() {
  const signIn = useSignIn();
  return (
    <div className="play-page">
      <PlayEmpty
        heading="h1"
        title="Glint Studio"
        action={<button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>}
      >
        <p>Upload builds and manage your games on Glint.</p>
      </PlayEmpty>
    </div>
  );
}

/** Uploads a ZIP in parts straight to private storage, then hands it to inspection. Returns the upload's id. */
async function uploadZip(
  gameId: string,
  slot: "build" | "demo",
  file: File,
  progress: (fraction: number) => void,
  signal: AbortSignal,
  contentChanged?: boolean,
  notes?: string,
) {
  const start = await studioApi.startUpload(gameId, slot, file, crypto.randomUUID(), contentChanged, notes);
  const parts = [...start.parts.map(({ number, etag }) => ({ number, etag }))];
  for (let part = 1; part <= start.partCount; part++) {
    if (parts.some(value => value.number === part)) continue;
    const begin = (part - 1) * start.partSize, chunk = file.slice(begin, Math.min(file.size, begin + start.partSize));
    const grant = await studioApi.uploadPart(start.id, part);
    const etag = await putUploadPart(grant.url, chunk, signal, loaded => progress((begin + loaded) / file.size));
    parts.push({ number: part, etag });
  }
  progress(1);
  await studioApi.completeUpload(start.id, parts.sort((a, b) => a.number - b.number));
  return start.id;
}

/** The steps an upload goes through before players get it. The bar has a segment for every step
 * except "ready", which is where the bar ends. */
const PIPELINE_LABELS = {
  upload: "Upload",
  scan: "Scan & X-Ray",
  rating: "Rating answers",
  optimize: "Check & optimize",
  ready: "Ready",
} as const;
type PipelineStep = keyof typeof PIPELINE_LABELS;
type PipelineSegment = Exclude<PipelineStep, "ready">;
type PipelineView = {
  segments: PipelineSegment[];
  /** null when it failed at a step the server doesn't report. */
  current: PipelineStep | null;
  /** How far the current step is (0 to 1), when the browser or the server reports it. */
  fraction?: number;
  /** Replaces the "Step N of M" headline. */
  title?: string;
  detail: string;
  tone: "working" | "waiting" | "failed" | "done";
};

/** Where an upload stands between choosing the ZIP and players getting it. The server reports one
 * percent across its work: inspection runs to 55 ("queued" 5, "scanning" 20, "scan_passed" 55) and
 * the finalize job continues to 94 ("verifying" 60, "repackaging" 65 to 90, "saving" 94). */
function pipelineView({
  progress,
  upload,
  submitted,
  missing,
  done,
  rating,
  ratingDue,
}: {
  progress: number | null;
  upload?: StudioUpload;
  /** This page finished sending the ZIP and is waiting for fresh data that includes it. */
  submitted: boolean;
  /** Fresh data lists this page's upload as neither pending nor live. */
  missing: boolean;
  done: boolean;
  /** The upload waits for new rating answers between the scan and the optimization. */
  rating: boolean;
  ratingDue: boolean;
}): PipelineView | null {
  const segments: PipelineSegment[] = rating ? ["upload", "scan", "rating", "optimize"] : ["upload", "scan", "optimize"];
  const view = (current: PipelineStep | null, detail: string, tone: PipelineView["tone"] = "working", fraction?: number): PipelineView => ({
    segments,
    current,
    detail,
    tone,
    fraction,
  });
  if (done) return view("ready", "All checks passed", "done");
  if (progress !== null)
    return progress >= 1
      ? view("upload", "Confirming the upload with storage", "working", 1)
      : view("upload", "Sending the ZIP", "working", progress);
  if (submitted) return view("scan", "Queued for security scan", "working", 0);
  if (missing) return { ...view(null, "Upload the ZIP again if you still need it", "failed"), title: "This upload is no longer active" };
  if (!upload) return null;
  // How far the server's percent is through the scan (0 to 55) or through checking and optimizing (55 to 94).
  const percent = upload.processing?.percent;
  const scanned = percent === undefined ? 0 : Math.min(0.95, Math.max(0, percent / 55));
  const optimized = percent === undefined ? 0 : Math.min(0.95, Math.max(0, (percent - 55) / 45));
  if (upload.state === "uploading")
    return view("upload", "Waiting for the upload to finish. If it stopped, upload the ZIP again", "working", 0);
  if (upload.state === "quarantined") return view("scan", upload.processing?.detail || "Queued for security scan", "working", scanned);
  if (["scanning", "inspecting"].includes(upload.state))
    return view("scan", upload.processing?.detail || "Running security scan & Package X-Ray", "working", scanned);
  if (upload.state === "inspection_passed") {
    if (rating && ratingDue) return view("rating", "Answer the rating questions again to continue", "waiting", 0);
    return view("optimize", upload.processing?.detail || "Waiting to check and optimize the build", "working", optimized);
  }
  if (upload.state === "threat_detected") return view("scan", "The security scan found a threat", "failed");
  if (upload.state === "review_required") return view("scan", "Held for a support review", "failed");
  // The scan and the finalize job both record a failure as inspection_failed without the step it stopped at.
  return view(null, upload.state === "inspection_failed" ? "Didn't pass its checks" : `Stopped: ${upload.state.replace(/_/g, " ")}`, "failed");
}

/** One bar from choosing the ZIP to Ready: a segment per step, filled in the color of the step
 * running now. It only turns green and says Ready once the upload is what players get. */
function UploadPipeline({
  view,
  name,
  slot,
  studio,
  error,
  retry,
}: {
  view: PipelineView;
  name?: string;
  slot: "build" | "demo";
  studio: StudioGame;
  error?: string;
  retry?: () => void;
}) {
  const { segments, current, tone, detail } = view;
  const known = current !== null;
  // A failure at an unreported step shows the upload as done and no step after it as current.
  const at = current === null ? 1 : current === "ready" ? segments.length : segments.indexOf(current);
  // The whole way to Ready; it stays below 100 until the upload is the live build.
  const percent = tone === "done" ? 100 : Math.min(99, Math.round(((at + (known ? (view.fraction ?? 0) : 0)) / segments.length) * 100));
  const published = studio.game.state === "published";
  const hasLive = !!(slot === "build" ? studio.game.build : studio.game.demo);
  const liveName = slot === "build" ? `Build ${studio.game.revision}` : "the current demo";
  const step =
    tone === "done"
      ? ""
      : (view.title ?? (known ? `Step ${at + 1} of ${segments.length}: ${PIPELINE_LABELS[current]}` : "Stopped after the upload"));
  const headline =
    tone !== "done"
      ? step
      : slot === "build"
        ? published
          ? `Build ${studio.game.revision} is live.`
          : `Build ${studio.game.revision} is ready.`
        : published
          ? "The new demo is live."
          : "The new demo is ready.";
  const status = { working: "Not ready yet", waiting: "Waiting on you", failed: "Didn't pass", done: "Ready" }[tone];
  return (
    <div className="studio-pipeline" data-step={current ?? undefined} data-tone={tone}>
      <p className="studio-pipeline-head" role="status">
        <span className="play-neutral-pill studio-pipeline-status">
          <span className="studio-status-square" aria-hidden="true" />
          {status}
        </span>
        <span>{headline}</span>
      </p>
      <p className="studio-pipeline-detail">
        {name && <span className="play-mono">{name} · </span>}
        {detail}
        {tone !== "failed" && <span className="play-num"> ({percent}%)</span>}
        {tone === "waiting" && (
          <>
            {" · "}
            <a href="#rating">Go to Content rating</a>
          </>
        )}
      </p>
      <div
        className="studio-pipeline-bar"
        role="progressbar"
        aria-label={`${slot === "build" ? "Build" : "Demo"} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={tone === "done" ? "Ready" : `${step}. ${detail}`}
      >
        {segments.map((segment, index) => {
          const isCurrent = known && index === at;
          const fill =
            tone === "done" || index < at ? 100 : isCurrent ? (tone === "failed" ? 100 : Math.round((view.fraction ?? 0) * 100)) : 0;
          return (
            <span key={segment} className={isCurrent ? "is-current" : undefined}>
              <span style={{ width: `${fill}%` }} />
            </span>
          );
        })}
      </div>
      <ol className="studio-pipeline-steps">
        {[...segments, "ready" as const].map((item, index) => {
          const state = tone === "done" || index < at ? "done" : known && index === at ? "current" : "next";
          return (
            <li key={item} data-step={item} className={`is-${state}`} aria-current={state === "current" ? "step" : undefined}>
              <span className="studio-pipeline-mark" aria-hidden="true">
                {state === "done" ? (
                  <Check size={14} />
                ) : state === "next" ? null : tone === "failed" ? (
                  <Warning size={14} />
                ) : tone === "waiting" ? (
                  <Clock size={14} />
                ) : (
                  <LoadingIcon size={13} />
                )}
              </span>
              {PIPELINE_LABELS[item]}
            </li>
          );
        })}
      </ol>
      {tone !== "done" && (
        <p className="play-muted">
          {!hasLive
            ? `This ${slot} isn't playable until checks finish.`
            : tone === "failed"
              ? `Players keep getting ${liveName}.`
              : `Players will stay on ${liveName} until this one is ready.`}
        </p>
      )}
      {error && (
        <p className="play-form-error" role="alert">
          {error}
        </p>
      )}
      {retry && (
        <button type="button" className="play-button" onClick={retry}>
          Retry inspection
        </button>
      )}
    </div>
  );
}

function UploadSlot({ studio, slot, onChange }: { studio: StudioGame; slot: "build" | "demo"; onChange: () => void }) {
  const { toast } = useApp();
  const live = slot === "build" ? studio.game.build : studio.game.demo;
  const liveUpload = slot === "build" ? studio.uploads.build : studio.uploads.demo;
  const pending = slot === "build" ? studio.uploads.pendingBuild : studio.uploads.pendingDemo;
  const [progress, setProgress] = useState<number | null>(null);
  /** The upload this bar follows until it says Ready: one started on this page (`own`), or a pending one
   * found in the data. `before` is the Studio data from a moment the bar can't trust (when the upload
   * finished sending, or when it seemed to vanish); the bar holds until newer data arrives. */
  const [run, setRun] = useState<{
    name: string;
    rating: boolean;
    id?: string;
    before?: StudioGame;
    own?: boolean;
    rechecked?: boolean;
  } | null>(null);
  const latest = useRef(studio);
  const [notes, setNotes] = useState("");
  const asks = !!studio.game.contentRating?.answeredAt && !!live;
  const [changed, setChanged] = useState<"" | "yes" | "no">("");
  // Replacing a rated build waits for this answer, so the page says so beside the button.
  const needsAnswer = asks && !changed;
  const input = useRef<HTMLInputElement>(null), abort = useRef<AbortController>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    latest.current = studio;
  }, [studio]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const rating = asks && changed === "yes";
    abort.current = new AbortController();
    setRun({ name: file.name, rating, own: true });
    setProgress(0);
    try {
      const id = await uploadZip(
        studio.game.id,
        slot,
        file,
        setProgress,
        abort.current.signal,
        asks ? changed === "yes" : undefined,
        slot === "build" ? notes : undefined,
      );
      setRun({ name: file.name, rating, id, before: latest.current, own: true });
      setChanged("");
      setNotes("");
    } catch (error) {
      setRun(null);
      toast(error instanceof Error ? error.message : "The upload failed. Try again.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
      onChange();
    }
  };

  const retry = async (upload: StudioUpload) => {
    try {
      await studioApi.retryInspection(upload.id);
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Inspection couldn't restart.");
    }
  };

  const xray = (pending && pending.xray) || liveUpload?.xray;
  // Data from before this page's upload finished sending may show an older upload, or this one still
  // sending, so the bar holds at Queued until fresh data arrives.
  const awaitingRefresh = !!run?.id && studio === run.before;
  const shown = progress === null && !awaitingRefresh ? pending : undefined;
  const stalled =
    !!shown &&
    working(shown) &&
    Number.isFinite(Date.parse(shown.updatedAt)) &&
    Date.now() - Date.parse(shown.updatedAt) > 3 * 60_000;
  const ratingDue = studio.ratingDue.includes(slot);
  const settled = !!run?.id && !awaitingRefresh && !pending;
  const gone = settled && liveUpload?.id !== run?.id;
  // Only this page's own upload is reported missing, and only once one more fetch confirms it.
  const unconfirmed = gone && !!run?.own && !run.rechecked;
  const view = pipelineView({
    progress,
    upload: shown,
    submitted: awaitingRefresh || unconfirmed,
    missing: gone && !!run?.own && !!run.rechecked,
    done: settled && liveUpload?.id === run?.id,
    // Only a published game's upload waits for new answers before it goes live.
    rating: studio.game.state === "published" && (ratingDue || !!run?.rating),
    ratingDue,
  });
  // Retrying rescans the upload, so it is never offered while the bar waits on rating answers, and
  // the server can't retry an upload that never finished sending.
  const canRetry = !!shown && view?.tone !== "waiting" && (shown.state === "inspection_failed" || (stalled && shown.state !== "uploading"));

  useEffect(() => {
    if (!awaitingRefresh) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) onChange();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [awaitingRefresh, onChange]);

  useEffect(() => {
    if (!unconfirmed) return;
    setRun(current => current && { ...current, before: latest.current, rechecked: true });
    onChange();
  }, [unconfirmed, onChange]);

  // A pending upload found on load (or started elsewhere) is followed too, so its bar also ends at Ready.
  const shownId = shown?.id, shownName = shown?.name;
  useEffect(() => {
    if (shownId && shownName && shownId !== run?.id) setRun({ name: shownName, rating: ratingDue, id: shownId });
  }, [shownId, shownName, run?.id, ratingDue]);

  return (
    <div className="play-upload">
      {live ? (
        <>
          <p>
            <strong>{slot === "build" ? `Build ${studio.game.revision}` : "Demo build"}</strong> ·{" "}
            <span className="play-num">{sizeLabel(live.size)}</span> ·{" "}
            <span className="play-num">{live.fileCount.toLocaleString("en-US")}</span> files · updated{" "}
            {new Date(live.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
          {(live.loadsFast || live.performanceScore !== undefined || (live.brotliFiles ?? 0) > 0) && (
            <p className="play-sdk-metrics">
              {live.loadsFast && <span className="play-fast-badge">Loads Fast</span>}
              {live.performanceScore !== undefined && (
                <span className="play-muted">
                  Score <strong className="play-num">{live.performanceScore}/100</strong>
                </span>
              )}
              {(live.brotliFiles ?? 0) > 0 && (
                <span className="play-muted">
                  Brotli-11: {live.brotliFiles} files ({sizeLabel(live.savedBytes || 0)} saved)
                </span>
              )}
            </p>
          )}
        </>
      ) : (
        <p className="play-muted">
          {slot === "build"
            ? "No build yet. Upload a ZIP with index.html at its top level."
            : "No demo yet. A demo is optional: players get 15 minutes of it."}
        </p>
      )}

      {view && (
        <UploadPipeline
          view={view}
          name={shown ? shown.name : run?.name}
          slot={slot}
          studio={studio}
          error={shown?.validationError}
          retry={canRetry && shown ? () => retry(shown) : undefined}
        />
      )}

      {ratingDue && !view?.segments.includes("rating") && (
        <p className="play-note" role="status">This {slot} goes live after you answer the rating questions again.</p>
      )}

      {asks && (
        <fieldset className="play-rating-check">
          <legend>Before you replace this {slot}: did the content change in a way that affects the rating?</legend>
          <label className="play-check">
            <input type="radio" name={`rating-change-${slot}`} checked={changed === "no"} onChange={() => setChanged("no")} />
            <span>No</span>
          </label>
          <label className="play-check">
            <input type="radio" name={`rating-change-${slot}`} checked={changed === "yes"} onChange={() => setChanged("yes")} />
            <span>Yes. I'll answer the rating questions again before it goes live.</span>
          </label>
        </fieldset>
      )}

      {slot === "build" && (
        <label className="play-field">
          <span>What's new in this build (optional)</span>
          <textarea
            value={notes}
            onChange={event => setNotes(event.target.value)}
            rows={2}
            maxLength={1500}
            placeholder="Bug fixes, new levels, balance tweaks… Shown on your game page and included in buyer update notices."
          />
        </label>
      )}

      <div className="play-actions">
        <label
          className="play-button"
          aria-disabled={needsAnswer ? true : undefined}
          title={needsAnswer ? "Answer the rating question above first" : undefined}
        >
          {live ? `Replace ${slot}` : `Upload ${slot}`}
          <input
            ref={input}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            disabled={progress !== null || needsAnswer}
            onChange={event => pick(event.target.files?.[0])}
          />
        </label>
        {progress !== null && (
          <button type="button" className="play-button" onClick={() => abort.current?.abort()}>
            Cancel upload
          </button>
        )}
      </div>
      {needsAnswer && (
        <p className="play-note" role="status">
          Answer the rating question above before replacing this {slot}.
        </p>
      )}

      {xray && (
        <details className="play-xray">
          <summary>Package X-Ray</summary>
          <ul className="play-facts">
            <li><span>Files</span><span className="play-num">{xray.totalFiles.toLocaleString("en-US")}</span></li>
            <li><span>Readable source</span><span className="play-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span></li>
            <li><span>Obfuscation</span><span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span></li>
            <li><span>Outside addresses</span><span className="play-mono">{xray.outboundHosts.join(", ") || "None"}</span></li>
          </ul>
        </details>
      )}

      <p className="play-muted">
        Up to 500 MB and 10,000 files ("Loads Fast" badge at &le; 2.0 MB compressed initial boot). Export uncompressed so Glint applies Brotli-11 automatically; Unity .br and .gz files stay as-is.
      </p>
    </div>
  );
}

function ImagePicker({ label, onUploaded, disabled }: { label: string; onUploaded: (media: MediaAttachment) => void; disabled?: boolean }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    setBusy(true);
    try {
      for (const file of Array.from(files || [])) {
        const media = await services.media.upload(file, {
          destination: {
            key: `play-studio:${label}:${crypto.randomUUID()}`,
            label,
            href: window.location.pathname,
            replace: true,
            silent: true,
          },
        });
        onUploaded(media);
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "The image didn't upload. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <label className="play-button">
      {busy ? "Uploading…" : label}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        multiple={label === "Add screenshots"}
        disabled={busy || disabled}
        onChange={event => pick(event.target.files)}
      />
    </label>
  );
}

function SellerDetails({ studio, onSaved }: { studio: StudioGame; onSaved: (value: StudioGame) => void }) {
  const { toast } = useApp();
  const [email, setEmail] = useState(studio.store.seller.supportEmail);
  const [disclosure, setDisclosure] = useState(studio.store.seller.sellerDisclosure);
  const [busy, setBusy] = useState(false);
  if (!studio.store.owner) return <p className="play-muted">The store owner adds the seller details for paid games.</p>;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      onSaved(await studioApi.seller(studio.game.id, { supportEmail: email, sellerDisclosure: disclosure }));
      toast("Seller details saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Seller details didn't save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="play-seller">
      <p className="play-muted">Buyers of paid games see who sells them and how to reach you.{studio.store.seller.ready ? " Saved." : ""}</p>
      <label className="play-field">
        <span>Support email</span>
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} required />
      </label>
      <label className="play-field">
        <span>Seller disclosure</span>
        <textarea
          value={disclosure}
          onChange={event => setDisclosure(event.target.value)}
          rows={3}
          minLength={10}
          maxLength={2000}
          required
          placeholder="Who is selling: your name or business, and where you are based."
        />
      </label>
      <button type="submit" className="play-button" disabled={busy}>Save seller details</button>
    </form>
  );
}

function Analytics({ gameId }: { gameId: string }) {
  const [days, setDays] = useState(30);
  const stats = usePlayResource(() => studioApi.analytics(gameId, days), [gameId, days]);
  const value = stats.value;
  return (
    <Section title="Analytics" id="analytics">
      <label className="play-select">
        <span>Period</span>
        <select value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </label>
      {stats.loading && !value ? (
        <PlayLoader label="Loading analytics…" />
      ) : stats.error || !value ? (
        <PlayError message={stats.error || "Analytics couldn't load."} retry={stats.retry} />
      ) : (
        <ul className="play-facts">
          <li><span>Plays</span><span className="play-num">{value.plays.toLocaleString("en-US")}</span></li>
          <li><span>Active playtime</span><span className="play-num">{durationLabel(value.seconds)}</span></li>
          <li><span>Unique players</span><span className="play-num">{value.players.toLocaleString("en-US")}</span></li>
          <li><span>Demo plays</span><span className="play-num">{value.demoPlays.toLocaleString("en-US")}</span></li>
          <li>
            <span>Demo to purchase</span>
            <span className="play-num">
              {value.demoToPurchase === null ? "None yet" : `${Math.round(value.demoToPurchase * 100)}%`}
            </span>
          </li>
          <li>
            <span>Sales</span>
            <span className="play-num">
              {value.sales.count.toLocaleString("en-US")} · {dollars(value.sales.gross)}
              {value.sales.refunded ? ` · ${value.sales.refunded} refunded` : ""}
            </span>
          </li>
        </ul>
      )}
      <p className="play-muted">Excludes your own plays, staff plays, and automated traffic.</p>
    </Section>
  );
}

function StudioAchievements({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const list = usePlayResource(() => studioSdkApi.listAchievements(gameId), [gameId]);
  const [key, setKey] = useState(""), [name, setName] = useState(""), [description, setDescription] = useState(""), [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const updated = await studioSdkApi.upsertAchievement(gameId, {
        key: key.trim().toLowerCase(),
        name: name.trim(),
        description: description.trim(),
        hidden,
      });
      list.set(updated);
      setKey("");
      setName("");
      setDescription("");
      setHidden(false);
      toast("Achievement saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Achievement couldn't save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (achKey: string) => {
    setBusy(true);
    try {
      list.set(await studioSdkApi.deleteAchievement(gameId, achKey));
      toast("Achievement removed.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Achievement couldn't be removed.");
    } finally {
      setBusy(false);
    }
  };

  const items: PlayAchievementDef[] = list.value?.items || [];
  return (
    <Section title="Achievements" id="achievements">
      <p className="play-muted">
        Unlock from your game via <code className="play-mono">sdk.achievements.unlock("key")</code>. Glint displays the unlock toast.
      </p>
      {items.length > 0 ? (
        <ul className="play-sdk-list">
          {items.map(item => (
            <li key={item.key} className="play-sdk-row">
              <div>
                <strong>{item.name}</strong> <code className="play-muted play-mono">{item.key}</code>
                {item.hidden && <span className="play-muted"> · Hidden</span>}
                {item.description && <p className="play-muted">{item.description}</p>}
              </div>
              <button type="button" className="play-link-button" disabled={busy} onClick={() => void remove(item.key)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">No achievements defined yet.</p>
      )}
      <form className="play-sdk-form" onSubmit={save}>
        <label className="play-field">
          <span>Key</span>
          <input value={key} onChange={e => setKey(e.target.value)} placeholder="first_win" pattern="[a-zA-Z0-9_-]{2,48}" required />
        </label>
        <label className="play-field">
          <span>Title</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="First Victory" maxLength={80} required />
        </label>
        <label className="play-field">
          <span>Description</span>
          <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Win your first round" maxLength={240} />
        </label>
        <label className="play-check">
          <input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)} />
          <span>Hidden until unlocked</span>
        </label>
        <button type="submit" className="play-button" disabled={busy || !key.trim() || !name.trim()}>Save achievement</button>
      </form>
    </Section>
  );
}

function StudioLeaderboardModeration({ gameId, boardKey }: { gameId: string; boardKey: string }) {
  const { toast } = useApp();
  const [scope, setScope] = useState<"all" | "weekly" | "daily">("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const entries = usePlayResource(
    () => studioSdkApi.listLeaderboardEntries(gameId, boardKey, scope, flaggedOnly),
    [gameId, boardKey, scope, flaggedOnly],
  );
  const rows: (PlayLeaderboardEntry & { entryId: string; flagged: boolean })[] = entries.value?.entries || [];

  const remove = async (entryId: string) => {
    setBusyId(entryId);
    try {
      await studioSdkApi.deleteLeaderboardEntry(gameId, boardKey, entryId);
      toast("Score removed.");
      entries.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Score couldn't be removed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="play-mod-panel">
      <div className="play-actions">
        <label className="play-select">
          <span>Period</span>
          <select value={scope} onChange={e => setScope(e.target.value as "all" | "weekly" | "daily")}>
            <option value="all">All-time</option>
            <option value="weekly">Weekly</option>
            <option value="daily">Daily</option>
          </select>
        </label>
        <label className="play-check">
          <input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} />
          <span>Flagged outliers only</span>
        </label>
      </div>
      {entries.loading && !entries.value ? (
        <PlayLoader label="Loading scores…" />
      ) : rows.length > 0 ? (
        <ul className="play-sdk-list">
          {rows.map(row => (
            <li key={row.entryId} className="play-sdk-row">
              <div>
                <span className="play-num">#{row.rank}</span> <strong>{row.displayName}</strong> ·{" "}
                <strong className="play-num">{row.score.toLocaleString("en-US")}</strong>
                {row.flagged && <span className="play-flag-pill">Flagged</span>}
              </div>
              <button
                type="button"
                className="play-link-button play-danger-link"
                disabled={busyId === row.entryId}
                onClick={() => void remove(row.entryId)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">{flaggedOnly ? "No flagged scores in this period." : "No scores recorded yet."}</p>
      )}
    </div>
  );
}

function StudioLeaderboards({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const list = usePlayResource(() => studioSdkApi.listLeaderboards(gameId), [gameId]);
  const [key, setKey] = useState(""), [name, setName] = useState(""), [sort, setSort] = useState<"desc" | "asc">("desc");
  const [minScore, setMinScore] = useState("0"), [maxScore, setMaxScore] = useState("1000000");
  const [maxPerMin, setMaxPerMin] = useState("10"), [minRunSeconds, setMinRunSeconds] = useState("0");
  const [inspectBoard, setInspectBoard] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const updated = await studioSdkApi.upsertLeaderboard(gameId, {
        key: key.trim().toLowerCase(),
        name: name.trim(),
        sort,
        minScore: Number(minScore),
        maxScore: Number(maxScore),
        maxSubmissionsPerMinute: Math.max(1, Math.min(60, Number(maxPerMin) || 10)),
        minRunSeconds: Math.max(0, Number(minRunSeconds) || 0),
      });
      list.set(updated);
      setKey("");
      setName("");
      toast("Leaderboard saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Leaderboard couldn't save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (boardKey: string) => {
    setBusy(true);
    try {
      list.set(await studioSdkApi.deleteLeaderboard(gameId, boardKey));
      if (inspectBoard === boardKey) setInspectBoard(null);
      toast("Leaderboard removed.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Leaderboard couldn't be removed.");
    } finally {
      setBusy(false);
    }
  };

  const items: PlayLeaderboardDef[] = list.value?.items || [];
  return (
    <Section title="Leaderboards" id="leaderboards">
      <p className="play-muted">
        Submit bounded scores via <code className="play-mono">sdk.leaderboards.submit("key", score)</code>. Out-of-range scores are rejected server-side.
      </p>
      {items.length > 0 ? (
        <ul className="play-sdk-list">
          {items.map(item => (
            <li key={item.key} className="play-sdk-row-wrap">
              <div className="play-sdk-row">
                <div>
                  <strong>{item.name}</strong> <code className="play-muted play-mono">{item.key}</code>
                  <p className="play-muted play-num">
                    {item.sort === "desc" ? "Highest first" : "Lowest first"} · {item.minScore.toLocaleString("en-US")} to{" "}
                    {item.maxScore.toLocaleString("en-US")}
                    {item.minRunSeconds > 0 ? ` · min ${item.minRunSeconds}s` : ""}
                  </p>
                </div>
                <div className="play-actions">
                  <button
                    type="button"
                    className="play-link-button"
                    aria-expanded={inspectBoard === item.key}
                    onClick={() => setInspectBoard(current => (current === item.key ? null : item.key))}
                  >
                    {inspectBoard === item.key ? "Hide scores" : "Inspect scores"}
                  </button>
                  <button type="button" className="play-link-button" disabled={busy} onClick={() => void remove(item.key)}>
                    Delete
                  </button>
                </div>
              </div>
              {inspectBoard === item.key && <StudioLeaderboardModeration gameId={gameId} boardKey={item.key} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">No leaderboards defined yet.</p>
      )}
      <form className="play-sdk-form" onSubmit={save}>
        <label className="play-field">
          <span>Key</span>
          <input value={key} onChange={e => setKey(e.target.value)} placeholder="high_score" pattern="[a-zA-Z0-9_-]{2,48}" required />
        </label>
        <label className="play-field">
          <span>Name</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="High Score" maxLength={80} required />
        </label>
        <label className="play-select">
          <span>Sort</span>
          <select value={sort} onChange={e => setSort(e.target.value as "desc" | "asc")}>
            <option value="desc">Highest score first</option>
            <option value="asc">Lowest score / fastest time first</option>
          </select>
        </label>
        <div className="play-sdk-inline">
          <label className="play-field">
            <span>Min score</span>
            <input type="number" value={minScore} onChange={e => setMinScore(e.target.value)} required />
          </label>
          <label className="play-field">
            <span>Max score</span>
            <input type="number" value={maxScore} onChange={e => setMaxScore(e.target.value)} required />
          </label>
        </div>
        <div className="play-sdk-inline">
          <label className="play-field">
            <span>Max / min</span>
            <input type="number" min={1} max={60} value={maxPerMin} onChange={e => setMaxPerMin(e.target.value)} />
          </label>
          <label className="play-field">
            <span>Min play (sec)</span>
            <input type="number" min={0} max={86400} value={minRunSeconds} onChange={e => setMinRunSeconds(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="play-button" disabled={busy || !key.trim() || !name.trim()}>Save leaderboard</button>
      </form>
    </Section>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function StudioSale({ studio, onChange }: { studio: StudioGame; onChange: () => void }) {
  const { toast } = useApp();
  const [sale, setSale] = useState<PlayActiveSale | null>(studio.sale ?? null);
  const [percent, setPercent] = useState(String(studio.sale?.percent || 25));
  const [startsAt, setStartsAt] = useState(() => toLocalInput(studio.sale?.startsAt || new Date().toISOString()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(studio.sale?.endsAt || new Date(Date.now() + 7 * 86400000).toISOString()));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSale(studio.sale ?? null);
  }, [studio.sale]);

  const pct = Math.max(5, Math.min(90, Math.round(Number(percent) || 0)));
  const previewPrice = Math.max(0, studio.game.price - Math.floor((studio.game.price * pct) / 100));
  // The game's seller is its store's owner, and the fee shown is the owner's own.
  const sellerTerms = useSellerFeeTerms(studio.store.owner);
  const regularNet = sellerTerms ? sellerNet(studio.game.price, sellerTerms).keeps : 0;
  const saleNet = sellerTerms ? sellerNet(previewPrice, sellerTerms).keeps : 0;
  const breakEvenLift = regularNet > 0 && saleNet > 0 ? Math.ceil(((regularNet / saleNet) - 1) * 100) : null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const startIso = new Date(startsAt).toISOString();
    const endIso = new Date(endsAt).toISOString();
    setBusy(true);
    try {
      const result = await studioApi.saveSale(studio.game.id, { percent: pct, startsAt: startIso, endsAt: endIso });
      setSale(result.sale);
      toast(result.sale.live ? "Sale is live. Wishlisters are being notified." : "Sale scheduled.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Sale couldn't be saved.");
    } finally {
      setBusy(false);
    }
  };

  const end = async () => {
    setBusy(true);
    try {
      await studioApi.endSale(studio.game.id);
      setSale(null);
      toast("Sale ended.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Sale couldn't be ended.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Sale" id="sale">
      {sale ? (
        <div className="play-note">
          <p>
            <strong>{sale.live ? "Live sale" : "Scheduled sale"}</strong> · <span className="play-num">-{sale.percent}%</span> ({dollars(sale.price)}, was {dollars(sale.originalPrice)})
          </p>
          <p className="play-muted">
            Ends {new Date(sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
          <button type="button" className="play-link-button play-danger-link" disabled={busy} onClick={() => void end()}>
            End sale now
          </button>
        </div>
      ) : (
        <p className="play-muted">Run a temporary discount on this game. Players who wishlisted it get a sale notification when it goes live.</p>
      )}
      <form className="play-sdk-form" onSubmit={save}>
        <label className="play-field">
          <span>Discount percent (5% to 90%)</span>
          <input type="number" min={5} max={90} value={percent} onChange={e => setPercent(e.target.value)} required />
        </label>
        <p className="play-muted play-num">
          Sale price: <strong>{dollars(previewPrice)}</strong> (regular {dollars(studio.game.price)})
          {previewPrice < 50
            ? " · Must be at least $0.50"
            : breakEvenLift !== null && breakEvenLift > 0
              ? ` · Break-even lift: +${breakEvenLift}% more units`
              : ""}
        </p>
        {previewPrice >= 50 && <SellerNetPreview priceLabel="Sale price" price={previewPrice} terms={sellerTerms} />}
        <div className="play-sdk-inline">
          <label className="play-field">
            <span>Starts</span>
            <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} required />
          </label>
          <label className="play-field">
            <span>Ends</span>
            <input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} required />
          </label>
        </div>
        <button type="submit" className="play-button" disabled={busy || previewPrice < 50}>
          {sale ? "Update sale" : "Start sale"}
        </button>
      </form>
    </Section>
  );
}

function Editor({ studio, onSaved }: { studio: StudioGame; onSaved: (value: StudioGame) => void }) {
  const { toast } = useApp();
  const genres = usePlayResource(() => playApi.genres(), []);
  const game = studio.game;
  const validRefundPolicyId = studio.refundPolicies.some(policy => policy.id === game.refundPolicyId)
    ? game.refundPolicyId
    : studio.refundPolicies[0]?.id || "";
  const [draft, setDraft] = useState(() => ({
    title: game.title,
    description: game.description,
    buildNotes: game.buildNotes || "",
    genres: game.genres,
    controls: game.controls,
    orientation: game.orientation,
    advanced: game.advanced,
    mobileOptimized: Boolean(game.mobileOptimized),
    mobileOnly: Boolean(game.mobileOnly),
    paid: game.price > 0,
    price: game.price ? (game.price / 100).toFixed(2) : "4.99",
    slug: game.slug,
    rightsConfirmed: game.rightsConfirmed,
    refundPolicyId: validRefundPolicyId,
    aiDisclosure: game.aiDisclosure || DEFAULT_AI_DISCLOSURE,
  }));
  const [cover, setCover] = useState(game.cover), [shots, setShots] = useState(game.screenshots);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  // The game's seller is its store's owner, and the fee shown is the owner's own.
  const sellerTerms = useSellerFeeTerms(studio.store.owner && draft.paid);
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) =>
    setDraft(current => ({ ...current, [key]: value }));
  const toggle = <T extends string>(list: T[], value: T, max: number) =>
    list.includes(value) ? list.filter(item => item !== value) : list.length < max ? [...list, value] : list;

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    const cents = draft.paid ? Math.round(Number(draft.price) * 100) : 0;
    const input: StudioGameInput = {
      title: draft.title,
      description: draft.description,
      buildNotes: draft.buildNotes,
      genres: draft.genres,
      controls: draft.controls,
      orientation: draft.orientation,
      advanced: draft.advanced,
      mobileOptimized: draft.mobileOptimized,
      mobileOnly: draft.mobileOnly,
      price: Number.isFinite(cents) ? cents : 0,
      coverMediaId: cover?.id || "",
      screenshotMediaIds: shots.map(shot => shot.id),
      rightsConfirmed: draft.rightsConfirmed,
      aiDisclosure: draft.aiDisclosure,
      ...(draft.paid && draft.refundPolicyId ? { refundPolicyId: draft.refundPolicyId } : {}),
      revision: game.revision,
      ...(!game.publishedAt && draft.slug !== game.slug ? { slug: draft.slug } : {}),
    };
    try {
      onSaved(await studioApi.update(game.id, input));
      toast("Saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your changes didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="play-studio-form" onSubmit={save} noValidate>
      <Section title="Game details" id="details">
        <label className="play-field">
          <span>Title</span>
          <input value={draft.title} onChange={event => set("title", event.target.value)} minLength={2} maxLength={120} required />
        </label>
        <label className="play-field">
          <span>Address</span>
          <input
            value={draft.slug}
            onChange={event => set("slug", event.target.value.toLowerCase())}
            disabled={!!game.publishedAt}
            pattern="[a-z0-9-]{3,48}"
            aria-describedby="slug-note"
          />
        </label>
        <p className="play-muted" id="slug-note">
          {game.publishedAt ? (
            "The address can't change after publishing."
          ) : (
            <>
              Players open it at <code className="play-mono">/games/{draft.slug}</code>.
            </>
          )}
        </p>
        <label className="play-field">
          <span>About</span>
          <textarea value={draft.description} onChange={event => set("description", event.target.value)} rows={6} maxLength={8000} />
        </label>
        <label className="play-field">
          <span>Latest update notes (optional)</span>
          <textarea
            value={draft.buildNotes}
            onChange={event => set("buildNotes", event.target.value)}
            rows={3}
            maxLength={1500}
            placeholder="Shown under What's new on your game page."
          />
        </label>
      </Section>

      <Section title="Cover and screenshots" id="media">
        <div className="play-studio-images">
          <div className="play-studio-cover">
            {cover ? <MediaImage mediaId={cover.id} media={cover} alt="Cover" className="play-cover-image" /> : <span className="play-cover-blank">16:10</span>}
          </div>
          <div className="play-actions">
            <ImagePicker label={cover ? "Replace cover" : "Upload cover"} onUploaded={setCover} />
            {cover && (
              <button type="button" className="play-button" onClick={() => setCover(undefined)}>
                Remove cover
              </button>
            )}
          </div>
          <p className="play-muted">The cover is 16:10, at least 640 by 400 pixels.</p>
        </div>
        <div className="play-shots">
          {shots.map(shot => (
            <figure key={shot.id} className="play-studio-shot">
              <MediaImage mediaId={shot.id} media={shot} alt="Screenshot" className="play-shot" />
              <button
                type="button"
                className="play-link-button"
                onClick={() => setShots(current => current.filter(item => item.id !== shot.id))}
              >
                Remove
              </button>
            </figure>
          ))}
        </div>
        {shots.length < 8 && (
          <ImagePicker
            label="Add screenshots"
            onUploaded={media => setShots(current => (current.length < 8 ? [...current, media] : current))}
          />
        )}
      </Section>

      <Section title="How it plays" id="plays">
        <fieldset className="play-chips" aria-label="Genres">
          <legend>Genres (up to 3)</legend>
          {genres.value?.items.map(genre => (
            <label key={genre.value} className={`play-chip${draft.genres.includes(genre.value) ? " is-active" : ""}`}>
              <input
                type="checkbox"
                className="sr-only"
                checked={draft.genres.includes(genre.value)}
                onChange={() => set("genres", toggle(draft.genres, genre.value, 3))}
              />
              {genre.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Controls</legend>
          {CONTROLS.map(([value, label]) => (
            <label key={value} className="play-check">
              <input
                type="checkbox"
                checked={draft.controls.includes(value)}
                onChange={() => set("controls", toggle(draft.controls, value, 3))}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="play-select">
          <span>Orientation</span>
          <select value={draft.orientation} onChange={event => set("orientation", event.target.value as PlayGame["orientation"])}>
            {ORIENTATIONS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <fieldset className="play-radio-stack">
          <legend>Where It Plays</legend>
          {SCREENS.map(([value, label, detail]) => (
            <label key={value} className="play-check">
              <input
                type="radio"
                name={`play-screens-${game.id}`}
                checked={(draft.mobileOnly ? "mobile" : draft.mobileOptimized ? "both" : "desktop") === value}
                onChange={() =>
                  setDraft(current => ({ ...current, mobileOptimized: value !== "desktop", mobileOnly: value === "mobile" }))
                }
              />
              <span>
                <strong>{label}</strong>: {detail}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="play-check">
          <input type="checkbox" checked={draft.advanced} onChange={event => set("advanced", event.target.checked)} />
          <span>
            Needs advanced browser features (threads or SharedArrayBuffer, as Godot 4 and some Unity builds do). The game opens in a full-screen player.
          </span>
        </label>
      </Section>

      <Section title="Content rating" id="rating">
        <RatingQuestions title="Rate your game" value={game.contentRating} onApply={async input => onSaved(await studioApi.rate(game.id, input))} />
      </Section>

      <Section title="AI authorship disclosure" id="ai-disclosure">
        <AiDisclosureEditor
          variant="play"
          value={draft.aiDisclosure}
          onChange={next => set("aiDisclosure", next)}
        />
      </Section>

      <Section title="Price" id="price">
        <div className="play-switch" role="radiogroup" aria-label="Price">
          <button type="button" role="radio" aria-checked={!draft.paid} className={!draft.paid ? "is-active" : ""} onClick={() => set("paid", false)} disabled={game.state === "published"}>
            Free
          </button>
          <button type="button" role="radio" aria-checked={draft.paid} className={draft.paid ? "is-active" : ""} onClick={() => set("paid", true)} disabled={game.state === "published"}>
            Paid
          </button>
        </div>
        {game.state === "published" && <p className="play-muted">Unpublish the game to switch between free and paid.</p>}
        {!draft.paid && <p className="play-muted">{PLAY_PASS_CREATOR_NOTE}</p>}
        {draft.paid && (
          <label className="play-field">
            <span>Price (USD)</span>
            <input type="number" min={0.5} step={0.01} value={draft.price} onChange={event => set("price", event.target.value)} />
          </label>
        )}
        {draft.paid && <SellerNetPreview price={Math.round(Number(draft.price) * 100)} terms={sellerTerms} />}
        {draft.paid && studio.refundPolicies.length > 0 && (
          <>
            <label className="play-field">
              <span>Refund policy</span>
              <select value={draft.refundPolicyId} onChange={event => set("refundPolicyId", event.target.value)}>
                {studio.refundPolicies.map(policy => (
                  <option key={policy.id} value={policy.id}>{policy.title}</option>
                ))}
              </select>
            </label>
            <p className="play-muted">
              {studio.refundPolicies.find(policy => policy.id === draft.refundPolicyId)?.text} Buyers see it before they pay, and you handle their refund requests in Orders.
            </p>
          </>
        )}
        {draft.paid && (
          <p className="play-muted">
            Players buy it once and keep it. Foundry's platform fee for your membership applies. Paid games are separate purchases and aren't part of Glint Pass.
          </p>
        )}
      </Section>

      <Section title="Rights and save" id="save">
        <label className="play-check">
          <input type="checkbox" checked={draft.rightsConfirmed} onChange={event => set("rightsConfirmed", event.target.checked)} />
          <span>I have the rights to publish this game and everything in it.</span>
        </label>
        {error && <p className="play-form-error" role="alert">{error}</p>}
        <button type="submit" className="play-button play-button-accent play-button-large" disabled={busy}>
          Save draft changes
        </button>
      </Section>
    </form>
  );
}

function Payouts({ returning = false }: { returning?: boolean }) {
  const { toast } = useApp();
  const payouts = usePlayResource(() => studioApi.payouts(false), []);
  const [country, setCountry] = useState("US"),
    [busy, setBusy] = useState(false),
    [consent, setConsent] = useState(false),
    [accepting, setAccepting] = useState(false);
  const refreshed = useRef(false);
  const statusValue = payouts.value?.status;
  useEffect(() => {
    if (refreshed.current || !statusValue) return;
    if (!returning && (statusValue === "ready" || statusValue === "not-started")) return;
    refreshed.current = true;
    let live = true;
    studioApi.payouts(true).then(fresh => {
      if (live) payouts.set(fresh);
    }).catch(() => {});
    return () => {
      live = false;
    };
  }, [returning, statusValue, payouts]);
  if (payouts.loading && !payouts.value) return <PlayLoader label="Loading payouts…" />;
  if (needsSetup(payouts)) return <SetupRequired embedded />;
  if (payouts.error || !payouts.value)
    return <PlayError message={payouts.error || "Payouts couldn't load."} retry={payouts.retry} />;
  const { status, available, countries, requirements } = payouts.value;
  const accountBlocked = requirements && !requirements.account.complete;
  const needsAgreement = !accountBlocked && requirements && !requirements.agreement.complete;
  const needsIdentity = !accountBlocked && !needsAgreement && requirements && !requirements.identity.complete;
  const acceptAgreement = async () => {
    const agreement = requirements?.agreement;
    if (!agreement?.policyId || !agreement.version || !agreement.digest || !agreement.consentText || !consent) return;
    setAccepting(true);
    try {
      await studioApi.acceptSellerAgreement({
        policyId: agreement.policyId,
        version: agreement.version,
        digest: agreement.digest,
        consentText: agreement.consentText,
      });
      setConsent(false);
      payouts.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not save your acceptance. Try again.");
    } finally {
      setAccepting(false);
    }
  };
  const start = async () => {
    setBusy(true);
    try {
      window.location.assign((await studioApi.startPayouts(countries.length ? country : undefined)).url);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Payout setup couldn't open.");
      setBusy(false);
      payouts.retry();
    }
  };
  return (
    <div className="studio-sheet-body">
      <p>
        {status === "ready"
          ? "Payouts are set up. Paid games can be published."
          : "Set up payouts before publishing a paid game. Free games don't need them."}
      </p>
      {!available ? (
        <p className="play-muted">Payouts aren't available right now.</p>
      ) : status !== "ready" ? (
        accountBlocked ? (
          <div className="studio-payout-step" role="status">
            <p>{requirements.account.message || "Your account is not currently eligible for paid payouts."}</p>
            {requirements.account.message?.toLowerCase().includes("verify your email") && (
              <div className="play-actions">
                <Link className="play-button" to={playPath("/verify-email")}>
                  Verify email
                </Link>
              </div>
            )}
          </div>
        ) : needsAgreement ? (
          <div className="studio-payout-step">
            <h2 className="studio-payout-step-title">Accept the Marketplace Seller Agreement</h2>
            <p className="play-muted">
              Review and accept the Marketplace Seller Agreement before connecting Stripe payouts.
              {requirements.agreement.version ? ` (Version ${requirements.agreement.version})` : ""}
            </p>
            <p>
              <a
                className="studio-link"
                href={`${FOUNDRY_ORIGIN}/marketplace/seller-agreement`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the Marketplace Seller Agreement
              </a>
            </p>
            <label className="play-check">
              <input
                type="checkbox"
                checked={consent}
                disabled={accepting}
                onChange={event => setConsent(event.target.checked)}
              />
              <span>{requirements.agreement.consentText}</span>
            </label>
            <div className="play-actions">
              <button
                type="button"
                className="play-button play-button-accent"
                disabled={!consent || accepting}
                onClick={() => void acceptAgreement()}
              >
                {accepting ? "Saving…" : "Accept Seller Agreement"}
              </button>
            </div>
          </div>
        ) : needsIdentity ? (
          <div className="studio-payout-step">
            <h2 className="studio-payout-step-title">Verify your identity</h2>
            <p className="play-muted">
              Verify your identity with a government-issued ID on Foundry before connecting Stripe payouts. This usually takes a few minutes.
            </p>
            <div className="play-actions">
              <a
                className="play-button play-button-accent"
                href={`${FOUNDRY_ORIGIN}/security#identity`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Verify identity
              </a>
              <button type="button" className="play-button" onClick={payouts.retry}>
                Check status
              </button>
            </div>
          </div>
        ) : (
          <div className="play-actions">
            {countries.length > 0 && (
              <label className="play-select">
                <span>Country</span>
                <select value={country} onChange={event => setCountry(event.target.value)}>
                  {countries.map(code => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" className="play-button" disabled={busy} onClick={start}>
              {status === "not-started" ? "Set up payouts" : "Finish payout setup"}
            </button>
          </div>
        )
      ) : null}
    </div>
  );
}

function OrderRow({ order, onChange }: { order: StudioOrder; onChange: () => void }) {
  const { toast, data } = useApp();
  const line = order.lines[0];
  const remaining = line ? line.productAmount - line.refunded : 0;
  const [thread, setThread] = useState<string>(), [refunding, setRefunding] = useState(false);
  const [amount, setAmount] = useState((remaining / 100).toFixed(2)), [reason, setReason] = useState(""), [busy, setBusy] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const ticket = order.requests[0];

  const refund = async (event: FormEvent) => {
    event.preventDefault();
    if (!line) return;
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents < 1 || cents > remaining)
      return toast(`Refund between $0.01 and ${dollars(remaining)}.`);
    setBusy(true);
    try {
      await supportApi.refund(order.id, {
        requestId: requestId.current,
        reason: reason.trim(),
        ...(ticket ? { ticketId: ticket.id } : {}),
        allocations: [{ lineId: line.id, amount: cents }],
      });
      requestId.current = crypto.randomUUID();
      toast("Refund started. The buyer is refunded through Stripe.");
      setRefunding(false);
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "The refund didn't start. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (id: string) => {
    try {
      await supportApi.resolve(id, "Resolved by the creator in Glint Studio.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn't work. Try again.");
    }
  };

  return (
    <li className="play-order">
      <div className="play-purchase-line">
        <span>
          <strong>{line?.title || "Game"}</strong>{" "}
          <span className="play-muted">
            · {order.buyer} ·{" "}
            {new Date(order.paidAt || order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </span>
        </span>
        <span className="play-num">
          {dollars(order.total)}
          {order.state === "refunded" ? " · Refunded" : order.state === "partially-refunded" ? " · Partly refunded" : ""}
        </span>
      </div>
      {order.requests.map(request => (
        <div key={request.id} className="play-request">
          <p>
            <strong>{request.kind === "refund" ? "Refund request" : "Support request"}</strong> · {requestState(request)}
            {request.subject ? <span className="play-muted"> · {request.subject}</span> : null}
          </p>
          <div className="play-actions">
            <button
              type="button"
              className="play-link-button"
              aria-expanded={thread === request.id}
              onClick={() => setThread(current => (current === request.id ? undefined : request.id))}
            >
              {thread === request.id ? "Hide messages" : "Messages"}
            </button>
            {request.state !== "resolved" && request.state !== "escalated" && (
              <button type="button" className="play-link-button" onClick={() => resolve(request.id)}>
                Mark resolved
              </button>
            )}
          </div>
          {thread === request.id && <SupportThread ticketId={request.id} me={data.session.profileId || ""} />}
        </div>
      ))}
      {order.canRefund &&
        remaining > 0 &&
        ["paid", "partially-refunded"].includes(order.state) &&
        (refunding ? (
          <form className="play-request" onSubmit={refund}>
            <label className="play-field">
              <span>Refund amount (USD, up to {dollars(remaining)})</span>
              <input type="number" min={0.01} max={remaining / 100} step={0.01} value={amount} onChange={event => setAmount(event.target.value)} required />
            </label>
            <label className="play-field">
              <span>Reason (kept with the order)</span>
              <textarea value={reason} onChange={event => setReason(event.target.value)} rows={2} minLength={10} maxLength={2000} required />
            </label>
            <div className="play-actions">
              <button type="submit" className="play-button" disabled={busy || reason.trim().length < 10}>Refund</button>
              <button type="button" className="play-button" onClick={() => setRefunding(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <button type="button" className="play-link-button" onClick={() => setRefunding(true)}>
            Issue a refund
          </button>
        ))}
    </li>
  );
}

function Orders() {
  const { toast } = useApp();
  const orders = usePlayResource(() => supportApi.orders(), []);
  const [extra, setExtra] = useState<StudioOrder[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setExtra([]);
    setCursor(undefined);
  }, [orders.value]);

  if (orders.loading && !orders.value) return <PlayLoader label="Loading orders…" />;
  if (needsSetup(orders)) return <SetupRequired embedded />;
  if (orders.error || !orders.value)
    return <PlayError message={orders.error || "Orders couldn't load."} retry={orders.retry} />;
  const items = [...orders.value.items, ...extra];
  const nextCursor = cursor !== undefined ? cursor : orders.value.nextCursor;

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await supportApi.orders(nextCursor);
      setExtra(prev => [...prev, ...page.items]);
      setCursor(page.nextCursor);
    } catch (error) {
      toast(error instanceof Error ? error.message : "More orders couldn't load. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="studio-sheet-body">
      {items.length ? (
        <>
          <ul className="play-purchases">
            {items.map(order => (
              <OrderRow key={order.id} order={order} onChange={orders.retry} />
            ))}
          </ul>
          {nextCursor && (
            <button type="button" className="play-button" disabled={loadingMore} onClick={() => void loadMore()}>
              {loadingMore ? "Loading…" : "Load more orders"}
            </button>
          )}
        </>
      ) : (
        <p className="studio-blank">No orders yet. Sales of your paid games show up here.</p>
      )}
      <p className="play-muted">
        Buyers ask for refunds under the policy you chose for the game. If a request goes seven days without your answer, or if they appeal a resolved decision, Foundry support steps in.
      </p>
    </div>
  );
}

function Storage() {
  const storage = usePlayResource(() => studioApi.storage(), []);
  if (storage.loading && !storage.value) return <PlayLoader label="Loading storage…" />;
  if (needsSetup(storage)) return <SetupRequired embedded />;
  if (storage.error || !storage.value)
    return <PlayError message={storage.error || "Storage couldn't load."} retry={storage.retry} />;
  const { usedBytes, limitBytes } = storage.value;
  return (
    <div className="studio-sheet-body">
      <p className="studio-figure">
        <span className="play-num">{sizeLabel(usedBytes)}</span>
        {limitBytes !== null ? (
          <>
            {" "}of <span className="play-num">{sizeLabel(limitBytes)}</span>
          </>
        ) : (
          ""
        )}{" "}
        used, across everything you store on Foundry.
      </p>
      {limitBytes !== null && (
        <div
          className="play-meter-bar"
          role="progressbar"
          aria-label="Storage used"
          aria-valuemin={0}
          aria-valuemax={limitBytes}
          aria-valuenow={usedBytes}
        >
          <span style={{ width: `${Math.min(100, Math.round((usedBytes / Math.max(1, limitBytes)) * 100))}%` }} />
        </div>
      )}
    </div>
  );
}

export function StudioOrdersPage() {
  const { account } = useApp();
  if (!account) return <StudioSignedOut />;
  return (
    <StudioSheet title="Orders" lede="Sales of your paid games, with any refund or support requests from buyers.">
      <Orders />
    </StudioSheet>
  );
}

export function StudioPayoutsPage() {
  const { account } = useApp();
  const [params] = useSearchParams();
  if (!account) return <StudioSignedOut />;
  const returning = params.get("payment") === "return";
  return (
    <StudioSheet title="Payouts" lede="Where the money from your paid games is sent.">
      {returning && (
        <p className="play-note" role="status">
          Back from payout setup. Your status below updates once Stripe confirms it.
        </p>
      )}
      <Payouts returning={returning} />
    </StudioSheet>
  );
}

export function StudioStoragePage() {
  const { account } = useApp();
  if (!account) return <StudioSignedOut />;
  return (
    <StudioSheet title="Storage" lede="The space your builds, covers, screenshots and documents take up.">
      <Storage />
    </StudioSheet>
  );
}

/** The general upload limit (Backend media router); a game document is a general upload. */
const DOCUMENT_BYTES = 10 * 1024 * 1024;
const DOCUMENT_LIMIT = 10;
const DOCUMENT_STATUS: Record<StudioDocument["status"], string> = {
  ready: "On the game page",
  checking: "Checking. It shows on the game page once it passes",
  failed: "Didn't pass inspection",
};

/** One game's PDFs: add, rename and remove them. Each change saves at once; a PDF shows on the game's
 * page once it passes inspection, and stays in My Files when removed from the game. */
function GameDocuments({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const studio = usePlayResource(() => studioApi.game(gameId), [gameId]);
  /** The newest copy of the game: a reply older than one already saved never replaces it. */
  const [game, setGame] = useState<StudioGame>();
  const latest = useRef<StudioGame | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [saving, setSaving] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const checking = !!game?.documents.some(item => item.status === "checking");
  const retryStudio = studio.retry;
  const fetched = studio.value;

  useEffect(() => {
    if (!fetched || (latest.current && fetched.game.revision < latest.current.game.revision)) return;
    latest.current = fetched;
    setGame(fetched);
  }, [fetched]);
  useEffect(() => {
    if (!checking || saving) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) retryStudio();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [checking, saving, retryStudio]);

  if (!game) {
    if (studio.loading || fetched) return <PlayLoader label="Loading documents…" />;
    return <PlayError message={studio.error || "This game's documents couldn't load."} retry={studio.retry} />;
  }

  type Listed = { mediaId: string; title: string };
  /** Saves run one after another, each on the newest saved list, so an action taken while another
   * is saving (Remove right after editing a title, say) waits its turn instead of being dropped. */
  const save = (change: (documents: Listed[]) => Listed[], done: string) => {
    setSaving(count => count + 1);
    const run = queue.current.then(async () => {
      try {
        const current = latest.current!;
        const before = current.documents.map(item => ({ mediaId: item.id, title: item.title }));
        const documents = change(before);
        if (JSON.stringify(documents) === JSON.stringify(before)) return true;
        const saved = await studioApi.update(gameId, { documents, revision: current.game.revision });
        latest.current = saved;
        setGame(saved);
        toast(done);
        return true;
      } catch (error) {
        toast(error instanceof Error ? error.message : "The documents couldn't be saved. Try again.");
        retryStudio();
        return false;
      } finally {
        setSaving(count => count - 1);
      }
    });
    queue.current = run;
    return run;
  };
  const add = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return toast("Choose a PDF file.");
    if (file.size > DOCUMENT_BYTES) return toast("Each PDF can be up to 10 MB.");
    setUploading(true);
    try {
      const media = await services.media.upload(file, {
        destination: { key: `play-studio:documents:${gameId}`, label: "Game Documents", href: window.location.pathname, replace: true, silent: true },
      });
      const title = file.name.replace(/\.pdf$/i, "").trim().slice(0, 80) || "Document";
      await save(documents => [...documents, { mediaId: media.id, title }], "PDF added. It shows on your game's page once it passes inspection.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "The PDF didn't upload. Try again.");
    } finally {
      setUploading(false);
    }
  };
  /** Clears a typed title once it is handled, unless the box has changed again since. */
  const dropDraft = (id: string, typed: string) =>
    setTitles(current => {
      if (current[id] !== typed) return current;
      const { [id]: _, ...rest } = current;
      return rest;
    });
  const rename = async (id: string) => {
    const typed = titles[id];
    if (typed === undefined) return;
    const title = typed.trim();
    if (!title) {
      dropDraft(id, typed);
      return toast("Give each document a title.");
    }
    // Compared with the newest saved list when the save runs (an unchanged title sends nothing), and
    // the typed title stays in the box until then, so a failed save doesn't lose it.
    if (await save(documents => documents.map(item => (item.mediaId === id ? { ...item, title } : item)), "Title saved.")) dropDraft(id, typed);
  };
  const full = game.documents.length >= DOCUMENT_LIMIT;

  return (
    <div className="studio-sheet-body">
      {game.documents.length ? (
        <ul className="studio-docs-list">
          {game.documents.map(item => (
            <li key={item.id} data-status={item.status}>
              <label className="play-field">
                <span>Title</span>
                <input
                  value={titles[item.id] ?? item.title}
                  maxLength={80}
                  onChange={event => setTitles(current => ({ ...current, [item.id]: event.target.value }))}
                  onBlur={() => void rename(item.id)}
                />
              </label>
              <p className="play-muted">
                <span className="play-mono">{item.name || "PDF"}</span> · <span className="play-num">{sizeLabel(item.size)}</span> ·{" "}
                <span className="studio-docs-status">{DOCUMENT_STATUS[item.status]}</span>
              </p>
              {item.status === "failed" && item.error && <p className="play-form-error">{item.error}</p>}
              <button
                type="button"
                className="play-button"
                onClick={() =>
                  void save(
                    documents => documents.filter(entry => entry.mediaId !== item.id),
                    "Removed from the game. The PDF stays in My Files.",
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">No documents yet. Add a manual, controls guide or terms as a PDF.</p>
      )}
      <label className="play-button play-button-accent" aria-disabled={uploading || full ? true : undefined}>
        {uploading ? "Uploading…" : "Add PDF"}
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          disabled={uploading || full}
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void add(file);
          }}
        />
      </label>
      {/* Below the list, so it never moves a button under a click in progress. */}
      <p className="play-muted" role="status">
        {saving > 0 ? "Saving…" : ""}
      </p>
      <p className="play-muted">
        {full ? "You've reached the document limit for this game. Remove one to add another. " : ""}
        Up to {DOCUMENT_LIMIT} PDFs, 10 MB each. They count toward your storage, and anyone who can see the game can open them from its page.
      </p>
    </div>
  );
}

/** Glint Studio Docs: the PDFs each game's page offers players. */
export function StudioDocsPage() {
  const { account } = useApp();
  const [params, setParams] = useSearchParams();
  const games = usePlayResource(
    () => (account ? studioApi.games() : Promise.resolve({ items: [] as PlayGame[] })),
    [account?.email],
  );
  if (!account) return <StudioSignedOut />;
  const items = games.value?.items || [];
  const selected = items.find(game => game.id === params.get("game")) || items[0];
  return (
    <StudioSheet title="Docs" lede="PDFs players can open from your game's page: manuals, controls guides, terms.">
      {games.loading && !games.value ? (
        <PlayLoader label="Loading your games…" />
      ) : needsSetup(games) ? (
        <SetupRequired embedded />
      ) : !games.value ? (
        <PlayError message={games.error || "Your games couldn't load."} retry={games.retry} />
      ) : !selected ? (
        <div className="studio-sheet-body">
          <p className="play-muted">
            Create a game in <Link to={playPath("/studio")}>Releases</Link> first, then add its documents here.
          </p>
        </div>
      ) : (
        <>
          {items.length > 1 && (
            <label className="play-field studio-docs-game">
              <span>Game</span>
              <select
                value={selected.id}
                onChange={event => setParams({ game: event.target.value }, { replace: true })}
              >
                {items.map(game => (
                  <option key={game.id} value={game.id}>
                    {game.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <GameDocuments key={selected.id} gameId={selected.id} />
        </>
      )}
    </StudioSheet>
  );
}

/** Glint Studio home: the release log. One row per game, newest change first, and a line to start a new one. */
export function StudioHome() {
  const { account } = useApp(), navigate = useNavigate();
  const [params] = useSearchParams();
  const list = usePlayResource(
    () => (account ? studioApi.games() : Promise.resolve({ items: [] as PlayGame[] })),
    [account?.email],
  );
  const [title, setTitle] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<unknown>();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const setup = useStudioAccess(error);

  if (!account) return <StudioSignedOut />;
  if (setup || needsSetup(list)) return <SetupRequired />;
  // Payout setup returns here; its status lives on the Payouts page.
  if (params.get("payment") === "return") {
    return <Navigate to={`${playPath("/studio/payouts")}?payment=return`} replace />;
  }

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await studioApi.create(title.trim());
      navigate(playPath(`/studio/games/${created.game.id}`));
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  const items = list.value?.items || [];

  const renderRegisterRow = (game: PlayGame) => {
    const expanded = expandedId === game.id;
    const hasBuild = Boolean(game.build);
    return (
      <li key={game.id} className={`studio-register-row${expanded ? " is-expanded" : ""}`}>
        <div className="studio-register-cells">
          <time className="studio-register-date play-num" dateTime={game.updatedAt}>
            {new Date(game.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </time>
          <div className="studio-register-build">
            <Link to={playPath(`/studio/games/${game.id}`)} className="studio-register-title">
              <strong>{game.title}</strong>
            </Link>
            <span className="studio-register-slug play-mono">/games/{game.slug}</span>
          </div>
          <div className="studio-register-cell play-num" data-label="Offer">
            {game.price ? dollars(game.price) : "Free"}
          </div>
          <div className="studio-register-cell play-num" data-label="Build">
            {hasBuild ? `Build ${game.revision}` : "No build"}
          </div>
          <div className="studio-register-cell" data-label="Checks">
            <span className={`studio-status-badge ${hasBuild ? "is-ready" : "is-checking"}`}>
              <span className="studio-status-square" aria-hidden="true" />
              {hasBuild ? <Check size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
              {hasBuild ? "Ready" : "Awaiting build"}
            </span>
          </div>
          <div className="studio-register-cell" data-label="Visibility">
            <VisibilityPill state={game.state} />
          </div>
          <div className="studio-register-actions">
            <button
              type="button"
              className="studio-row-expand"
              aria-expanded={expanded}
              onClick={() => setExpandedId(current => (current === game.id ? null : game.id))}
            >
              {expanded ? "Collapse" : "Inspect"}
            </button>
            <Link className="play-button play-button-small" to={playPath(`/studio/games/${game.id}`)}>
              Open
            </Link>
          </div>
        </div>
        {expanded && (
          <div className="studio-register-drawer">
            <dl className="studio-register-meta">
              <div>
                <dt>Package</dt>
                <dd className="play-num">
                  {game.build
                    ? `Build ${game.revision} · ${sizeLabel(game.build.size)} · ${game.build.fileCount.toLocaleString("en-US")} files`
                    : "No ZIP uploaded yet"}
                </dd>
              </div>
              <div>
                <dt>Visibility</dt>
                <dd>{STATE_LABELS[game.state]}</dd>
              </div>
              <div>
                <dt>Preview</dt>
                <dd>
                  <Link
                    to={playPath(
                      `/games/${game.slug}?preview=1&studio=${encodeURIComponent(game.id)}&build=${game.revision}`
                    )}
                  >
                    Open private preview
                  </Link>
                </dd>
              </div>
            </dl>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="play-page studio-sheet" id="games">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>Releases</h1>
          <p className="play-muted">
            Upload builds, preview drafts, and publish games to Glint.
          </p>
        </div>
        <form className="studio-new-entry" onSubmit={create}>
          <label className="play-field">
            <span>New game title</span>
            <input value={title} onChange={event => setTitle(event.target.value)} minLength={2} maxLength={120} required />
          </label>
          <button type="submit" className="play-button play-button-accent" disabled={busy || title.trim().length < 2}>
            Create draft game
          </button>
          {error !== undefined && !setup && (
            <p className="play-form-error" role="alert">
              {error instanceof Error ? error.message : "The game couldn't be created."}
            </p>
          )}
        </form>
      </header>
      {list.loading && !list.value ? (
        <PlayLoader label="Loading your releases…" />
      ) : list.error ? (
        <StudioError error={list.error} retry={list.retry} />
      ) : items.length ? (
        <section className="studio-register-table" aria-label="Game releases">
          <div className="studio-register-head" aria-hidden="true">
            <span>Updated</span>
            <span>Game</span>
            <span>Offer</span>
            <span>Build</span>
            <span>Checks</span>
            <span>Visibility</span>
            <span />
          </div>
          <ul className="studio-register-rows">{items.map(renderRegisterRow)}</ul>
        </section>
      ) : (
        <p className="studio-blank">
          No games yet. Name one above to start a draft, or push a build with{" "}
          <code className="play-mono">foundry-play publish</code>.
        </p>
      )}
    </div>
  );
}

/** The sign-off sheet: what is about to go public, confirmed once before it does. */
function PublishReviewModal({
  game,
  busy,
  onConfirm,
  onClose,
}: {
  game: PlayGame;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div
      className="play-invite-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-publish-title"
      onClick={() => !busy && onClose()}
    >
      <div className="play-invite-modal play-release-modal studio-signoff-sheet" onClick={event => event.stopPropagation()}>
        <div className="play-invite-head">
          <h2 id="studio-publish-title">Review release before publishing</h2>
          <button
            ref={closeRef}
            type="button"
            className="play-icon-button"
            aria-label="Close release review"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <p className="play-muted">
          Check the details below before publishing to Glint.
        </p>
        <ul className="play-facts">
          <li><span>Target game</span><strong>{game.title}</strong></li>
          <li>
            <span>Build version</span>
            <span className="play-num">
              {game.build
                ? `Build ${game.revision} · ${sizeLabel(game.build.size)} (${game.build.fileCount.toLocaleString("en-US")} files)`
                : "No build uploaded yet"}
            </span>
          </li>
          <li><span>Visibility</span><span>Public on Glint</span></li>
          <li><span>Public URL</span><code className="play-mono">/games/{game.slug}</code></li>
          <li><span>Price</span><span className="play-num">{game.price > 0 ? dollars(game.price) : "Free"}</span></li>
        </ul>
        <div className="play-actions">
          <button
            type="button"
            className="play-button play-button-accent"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "Publishing…" : "Publish to Glint"}
          </button>
          <button type="button" className="play-button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

/** One game's sheet: where it stands in the release sequence, live build against draft, then every entry in one column. */
export function StudioGamePage() {
  const { id = "" } = useParams();
  const { account, toast } = useApp();
  const studio = usePlayResource(
    () => (account ? studioApi.game(id) : Promise.reject(new ServiceError("PERMISSION", "Sign in to open this Studio page."))),
    [id, account?.email],
  );
  const [busy, setBusy] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();
  const value = studio.value;
  const pending = !!value && (working(value.uploads.pendingBuild) || working(value.uploads.pendingDemo));
  const retryStudio = studio.retry;

  useEffect(() => {
    if (!pending) return;
    const poll = () => {
      if (!document.hidden) retryStudio();
    };
    const timer = window.setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [pending, retryStudio]);

  if (studio.loading && !value) return <PlayLoader label="Loading Studio page…" />;

  if (!value) {
    if (needsSetup(studio)) return <SetupRequired />;
    const unauthorized =
      !account ||
      studio.code === "PERMISSION" ||
      studio.code === "NOT_FOUND" ||
      /unauthorized|forbidden|not found|access|permission/i.test(studio.error || "");
    if (unauthorized) {
      return <StudioUnauthorized />;
    }
    return <PlayError message={studio.error || "This Studio page couldn't load."} retry={studio.retry} />;
  }

  const game = value.game;
  const previewHref = playPath(`/games/${game.slug}?preview=1&studio=${encodeURIComponent(game.id)}&build=${game.revision}`);

  const act = async (work: () => Promise<StudioGame>, done: string) => {
    setBusy(true);
    setPublishError("");
    try {
      studio.set(await work());
      setReviewOpen(false);
      toast(done);
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : "That didn't work. Try again.");
      setReviewOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const paid = game.price > 0;
  const sections: [string, string][] = [
    ["build", "Build"],
    ...(paid ? ([["demo", "Demo"]] as [string, string][]) : []),
    ["details", "Game details"],
    ["media", "Cover"],
    ["plays", "How it plays"],
    ["rating", "Rating"],
    ["ai-disclosure", "AI disclosure"],
    ["price", "Price"],
    ["save", "Save"],
    ...(paid ? ([["seller", "Seller"], ["sale", "Sale"]] as [string, string][]) : []),
    ["analytics", "Analytics"],
    ["achievements", "Achievements"],
    ["leaderboards", "Leaderboards"],
  ];

  return (
    <div className="play-page studio-sheet studio-game">
      <header className="studio-head">
        <div className="studio-head-copy">
          <Link className="studio-back" to={playPath("/studio")}>
            <ArrowLeft size={15} aria-hidden="true" /> Releases
          </Link>
          <div className="play-studio-title-row">
            <h1>{game.title}</h1>
            <VisibilityPill state={game.state} />
          </div>
          <p className="studio-head-address play-mono">
            /games/{game.slug}
            {game.build ? ` · Build ${game.revision}` : " · No build yet"}
          </p>
        </div>
        <div className="play-actions">
          <Link className="play-button" to={previewHref}>
            Private preview
          </Link>
          {game.state === "published" ? (
            <button
              type="button"
              className="play-button"
              disabled={busy}
              onClick={() => void act(() => studioApi.unpublish(game.id), "Unpublished.")}
            >
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              className="play-button play-button-accent"
              disabled={busy || game.state === "hidden"}
              onClick={() => setReviewOpen(true)}
            >
              Publish
            </button>
          )}
          <button type="button" className="play-button" disabled={busy} onClick={() => setConfirmDelete(true)}>
            Delete game
          </button>
        </div>
      </header>
      {confirmDelete && (
        <div className="studio-delete-confirm" role="alertdialog" aria-labelledby="studio-delete-title">
          <p id="studio-delete-title">
            Delete {game.title} for good? Its builds, achievements and leaderboards go with it. A game players have bought
            or claimed can only be unpublished.
          </p>
          <div className="play-actions">
            <button
              type="button"
              className="play-button play-button-danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setPublishError("");
                try {
                  await studioApi.deleteGame(game.id);
                  toast("Game deleted.");
                  navigate(playPath("/studio"), { replace: true });
                } catch (error) {
                  setPublishError(error instanceof Error ? error.message : "The game couldn't be deleted. Try again.");
                  setConfirmDelete(false);
                  setBusy(false);
                }
              }}
            >
              Delete game
            </button>
            <button type="button" className="play-button" disabled={busy} onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <ol className="studio-release-sequence" aria-label="Release sequence">
        <li className={game.build ? "is-done" : "is-current"}>
          <span className="studio-step-num play-num">1</span>
          <span>Build</span>
        </li>
        <li className={game.build && !pending ? "is-done" : game.build && pending ? "is-current" : ""}>
          <span className="studio-step-num play-num">2</span>
          <span>Checks</span>
        </li>
        <li className={game.build && !pending ? "is-done" : ""}>
          <span className="studio-step-num play-num">3</span>
          <span>Preview</span>
        </li>
        <li className={game.rightsConfirmed ? "is-done" : game.build && !pending ? "is-current" : ""}>
          <span className="studio-step-num play-num">4</span>
          <span>Offer</span>
        </li>
        <li
          className={
            game.state === "published"
              ? "is-done"
              : game.build && !pending && game.rightsConfirmed
                ? "is-current"
                : ""
          }
        >
          <span className="studio-step-num play-num">5</span>
          <span>Release</span>
        </li>
      </ol>

      <section className="play-studio-compare" aria-label="Live public build compared with private draft">
        <div className="play-compare-card">
          <div className="play-compare-head">
            <h2>Live public build</h2>
            {game.state === "published" ? (
              <VisibilityPill state="published" />
            ) : (
              <span className="play-neutral-pill">Not live</span>
            )}
          </div>
          {game.state === "published" && game.build ? (
            <>
              <p className="play-num">
                <strong>Build {game.revision}</strong> · {sizeLabel(game.build.size)} ·{" "}
                {game.build.fileCount.toLocaleString("en-US")} files
              </p>
              <p className="play-muted">
                Public at <Link to={playPath(`/games/${game.slug}`)}>/games/{game.slug}</Link>
              </p>
            </>
          ) : (
            <p className="play-muted">
              Not published yet. Check your build and game details before publishing.
            </p>
          )}
        </div>

        <div className="play-compare-card">
          <div className="play-compare-head">
            <h2>Private draft</h2>
            <VisibilityPill state="draft" />
          </div>
          {value.uploads.pendingBuild ? (
            <>
              <p>
                <strong className="play-mono">{value.uploads.pendingBuild.name}</strong> ·{" "}
                <span className="play-num">{sizeLabel(value.uploads.pendingBuild.size)}</span>
              </p>
              <p className="play-muted">
                {working(value.uploads.pendingBuild)
                  ? value.uploads.pendingBuild.processing?.detail || "Inspection running"
                  : value.uploads.pendingBuild.state.replace(/_/g, " ")}
              </p>
            </>
          ) : game.build ? (
            <>
              <p className="play-num">
                <strong>Build {game.revision}</strong> · {sizeLabel(game.build.size)} · updated{" "}
                {new Date(game.build.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </p>
              <p className="play-muted">
                Preview mode doesn't use free hours, allow purchases, or count toward analytics.
              </p>
            </>
          ) : (
            <p className="play-muted">No draft build uploaded yet. Upload a ZIP file in the Build section below.</p>
          )}
          <div className="play-actions">
            <Link className="play-link-button" to={previewHref}>
              Open private preview
            </Link>
          </div>
        </div>
      </section>

      {publishError && <p className="play-form-error" role="alert">{publishError}</p>}
      {studio.error && <p className="play-form-error" role="alert">Live status refresh paused: {studio.error}</p>}

      <nav className="studio-sections" aria-label="Game sections">
        {sections.map(([anchor, label]) => (
          <a key={anchor} href={`#${anchor}`}>
            {label}
          </a>
        ))}
      </nav>

      <div className="studio-entries">
        <Section title="Build" id="build">
          <UploadSlot studio={value} slot="build" onChange={studio.retry} />
        </Section>
        {paid && (
          <Section title="Demo" id="demo">
            <UploadSlot studio={value} slot="demo" onChange={studio.retry} />
          </Section>
        )}
        <Editor key={game.id} studio={value} onSaved={studio.set} />
        {paid && (
          <Section title="Seller details" id="seller">
            <SellerDetails studio={value} onSaved={studio.set} />
          </Section>
        )}
        {paid && <StudioSale studio={value} onChange={studio.retry} />}
        <Analytics gameId={game.id} />
        <StudioAchievements gameId={game.id} />
        <StudioLeaderboards gameId={game.id} />
      </div>

      {reviewOpen && (
        <PublishReviewModal
          game={game}
          busy={busy}
          onConfirm={() => void act(() => studioApi.publish(game.id), "Published on Glint.")}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </div>
  );
}
