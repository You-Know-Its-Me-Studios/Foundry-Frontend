import { useEffect, useRef, useState } from "react";
import { Check, Clock, Warning } from "@/components/icons";
import { useApp } from "../../app/state";
import type { MediaAttachment } from "../../domain/models";
import { LoadingIcon } from "../../components/loading/Loaders";
import { services } from "../../services";
import { putUploadPart } from "../../uploads/transport";
import { sizeLabel, studioApi, type StudioGame, type StudioUpload } from "../api";
import { working } from "./shared";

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
    const begin = (part - 1) * start.partSize,
      chunk = file.slice(begin, Math.min(file.size, begin + start.partSize));
    const grant = await studioApi.uploadPart(start.id, part);
    const etag = await putUploadPart(grant.url, chunk, signal, loaded => progress((begin + loaded) / file.size));
    parts.push({ number: part, etag });
  }
  progress(1);
  await studioApi.completeUpload(start.id, parts.sort((a, b) => a.number - b.number));
  return start.id;
}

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
  current: PipelineStep | null;
  fraction?: number;
  title?: string;
  detail: string;
  tone: "working" | "waiting" | "failed" | "done";
};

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
  submitted: boolean;
  missing: boolean;
  done: boolean;
  rating: boolean;
  ratingDue: boolean;
}): PipelineView | null {
  const segments: PipelineSegment[] = rating ? ["upload", "scan", "rating", "optimize"] : ["upload", "scan", "optimize"];
  const view = (
    current: PipelineStep | null,
    detail: string,
    tone: PipelineView["tone"] = "working",
    fraction?: number,
  ): PipelineView => ({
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
  if (missing)
    return { ...view(null, "Upload the ZIP again if you still need it", "failed"), title: "This upload is no longer active" };
  if (!upload) return null;
  const percent = upload.processing?.percent;
  const scanned = percent === undefined ? 0 : Math.min(0.95, Math.max(0, percent / 55));
  const optimized = percent === undefined ? 0 : Math.min(0.95, Math.max(0, (percent - 55) / 45));
  if (upload.state === "uploading")
    return {
      ...view("upload", "Upload did not finish. Upload the ZIP again.", "failed"),
      title: "Upload incomplete",
    };
  if (upload.state === "quarantined") return view("scan", upload.processing?.detail || "Queued for security scan", "working", scanned);
  if (["scanning", "inspecting"].includes(upload.state))
    return view("scan", upload.processing?.detail || "Running security scan & Package X-Ray", "working", scanned);
  if (upload.state === "inspection_passed") {
    if (rating && ratingDue) return view("rating", "Answer the rating questions again to continue", "waiting", 0);
    return view("optimize", upload.processing?.detail || "Waiting to check and optimize the build", "working", optimized);
  }
  if (upload.state === "threat_detected") return view("scan", "The security scan found a threat", "failed");
  if (upload.state === "review_required") return view("scan", "Held for a support review", "failed");
  return view(null, upload.state === "inspection_failed" ? "Didn't pass its checks" : `Stopped: ${upload.state.replace(/_/g, " ")}`, "failed");
}

function UploadPipeline({
  view,
  name,
  slot,
  studio,
  error,
  retry,
  onOpenRating,
}: {
  view: PipelineView;
  name?: string;
  slot: "build" | "demo";
  studio: StudioGame;
  error?: string;
  retry?: () => void;
  onOpenRating?: () => void;
}) {
  const { segments, current, tone, detail } = view;
  const known = current !== null;
  const at = current === null ? 1 : current === "ready" ? segments.length : segments.indexOf(current);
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
        <span className="glint-neutral-pill studio-pipeline-status">
          <span className="studio-status-square" aria-hidden="true" />
          {status}
        </span>
        <span>{headline}</span>
      </p>
      <p className="studio-pipeline-detail">
        {name && <span className="glint-mono">{name} · </span>}
        {detail}
        {tone !== "failed" && <span className="glint-num"> ({percent}%)</span>}
        {tone === "waiting" && (
          <>
            {" · "}
            {onOpenRating ? (
              <button type="button" className="glint-link-button" onClick={onOpenRating}>
                Go to Rating &amp; AI
              </button>
            ) : (
              <a href="#rating">Go to Content rating</a>
            )}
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
        <p className="glint-muted">
          {!hasLive
            ? `This ${slot} isn't playable until checks finish.`
            : tone === "failed"
              ? `Players keep getting ${liveName}.`
              : `Players will stay on ${liveName} until this one is ready.`}
        </p>
      )}
      {error && (
        <p className="glint-form-error" role="alert">
          {error}
        </p>
      )}
      {retry && (
        <button type="button" className="glint-button" onClick={retry}>
          Retry inspection
        </button>
      )}
    </div>
  );
}

export function UploadSlot({
  studio,
  slot,
  onChange,
  onOpenRating,
}: {
  studio: StudioGame;
  slot: "build" | "demo";
  onChange: () => void;
  onOpenRating?: () => void;
}) {
  const { toast } = useApp();
  const live = slot === "build" ? studio.game.build : studio.game.demo;
  const liveUpload = slot === "build" ? studio.uploads.build : studio.uploads.demo;
  const pending = slot === "build" ? studio.uploads.pendingBuild : studio.uploads.pendingDemo;
  const previous = slot === "build" ? studio.uploads.previousBuild : studio.uploads.previousDemo;
  const [rollingBack, setRollingBack] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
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
  const needsAnswer = asks && !changed;
  const input = useRef<HTMLInputElement>(null),
    abort = useRef<AbortController>(null);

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
  const unconfirmed = gone && !!run?.own && !run.rechecked;
  const view = pipelineView({
    progress,
    upload: shown,
    submitted: awaitingRefresh || unconfirmed,
    missing: gone && !!run?.own && !!run.rechecked,
    done: settled && liveUpload?.id === run?.id,
    rating: studio.game.state === "published" && (ratingDue || !!run?.rating),
    ratingDue,
  });
  const canRetry =
    !!shown && view?.tone !== "waiting" && (shown.state === "inspection_failed" || (stalled && shown.state !== "uploading"));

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

  const shownId = shown?.id,
    shownName = shown?.name;
  useEffect(() => {
    if (shownId && shownName && shownId !== run?.id) setRun({ name: shownName, rating: ratingDue, id: shownId });
  }, [shownId, shownName, run?.id, ratingDue]);

  return (
    <div className="glint-upload">
      {live ? (
        <>
          <p>
            <strong>{slot === "build" ? `Build ${studio.game.revision}` : "Demo build"}</strong> ·{" "}
            <span className="glint-num">{sizeLabel(live.size)}</span> ·{" "}
            <span className="glint-num">{live.fileCount.toLocaleString("en-US")}</span> files · updated{" "}
            {new Date(live.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
          {(live.loadsFast || live.performanceScore !== undefined || (live.brotliFiles ?? 0) > 0) && (
            <p className="glint-sdk-metrics">
              {live.loadsFast && <span className="glint-fast-badge">Loads Fast</span>}
              {live.performanceScore !== undefined && (
                <span className="glint-muted">
                  Score <strong className="glint-num">{live.performanceScore}/100</strong>
                </span>
              )}
              {(live.brotliFiles ?? 0) > 0 && (
                <span className="glint-muted">
                  Brotli-11: {live.brotliFiles} files ({sizeLabel(live.savedBytes || 0)} saved)
                </span>
              )}
            </p>
          )}
          {previous && (
            <div className="glint-actions">
              <button
                type="button"
                className="glint-button"
                disabled={rollingBack || progress !== null}
                onClick={async () => {
                  setRollingBack(true);
                  try {
                    await studioApi.rollback(studio.game.id, slot);
                    toast(`Rolled back ${slot === "build" ? "live game" : "demo"} to previous build.`);
                    onChange();
                  } catch (error) {
                    toast(error instanceof Error ? error.message : "Rollback couldn't complete.");
                  } finally {
                    setRollingBack(false);
                  }
                }}
              >
                {rollingBack ? "Rolling back…" : `Rollback to previous ${slot} (${sizeLabel(previous.size)})`}
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="glint-muted">
          {slot === "build"
            ? "No build yet. Upload a ZIP with index.html at its top level."
            : "No demo yet. Demos are optional, and players get 15 minutes of one."}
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
          onOpenRating={onOpenRating}
        />
      )}

      {ratingDue && !view?.segments.includes("rating") && (
        <p className="glint-note" role="status">
          This {slot} goes live after you answer the rating questions again.
          {onOpenRating && (
            <>
              {" "}
              <button type="button" className="glint-link-button" onClick={onOpenRating}>
                Open Rating &amp; AI
              </button>
            </>
          )}
        </p>
      )}

      {asks && (
        <fieldset className="glint-rating-check">
          <legend>Before you replace this {slot}: did the content change in a way that affects the rating?</legend>
          <label className="glint-check">
            <input type="radio" name={`rating-change-${slot}`} checked={changed === "no"} onChange={() => setChanged("no")} />
            <span>No</span>
          </label>
          <label className="glint-check">
            <input type="radio" name={`rating-change-${slot}`} checked={changed === "yes"} onChange={() => setChanged("yes")} />
            <span>Yes. I'll answer the rating questions again before it goes live.</span>
          </label>
        </fieldset>
      )}

      {slot === "build" && (
        <label className="glint-field">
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

      <div className="glint-actions">
        <label
          className="glint-button"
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
          <button type="button" className="glint-button" onClick={() => abort.current?.abort()}>
            Cancel upload
          </button>
        )}
      </div>
      {needsAnswer && (
        <p className="glint-note" role="status">
          Answer the rating question above before replacing this {slot}.
        </p>
      )}

      {xray && (
        <section className="glint-xray">
          <h3 className="glint-xray-title">Package X-Ray</h3>
          <ul className="glint-facts">
            <li>
              <span>Files</span>
              <span className="glint-num">{xray.totalFiles.toLocaleString("en-US")}</span>
            </li>
            <li>
              <span>Readable source</span>
              <span className="glint-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span>
            </li>
            <li>
              <span>Obfuscation</span>
              <span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span>
            </li>
            <li>
              <span>Outside addresses</span>
              <span className="glint-mono">{xray.outboundHosts.join(", ") || "None"}</span>
            </li>
          </ul>
        </section>
      )}

      <p className="glint-muted">
        Up to 500 MB and 10,000 files ("Loads Fast" badge at &le; 2.0 MB compressed initial boot). Export uncompressed so Glint
        applies Brotli-11 automatically; Unity .br and .gz files stay as-is.
      </p>
    </div>
  );
}

export function ImagePicker({
  label,
  onUploaded,
  disabled,
}: {
  label: string;
  onUploaded: (media: MediaAttachment, localPreviewUrl?: string) => void;
  disabled?: boolean;
}) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    setBusy(true);
    try {
      for (const file of Array.from(files || [])) {
        const localUrl =
          typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
            ? URL.createObjectURL(file)
            : undefined;
        try {
          const media = await services.media.upload(file, {
            destination: {
              key: `glint-studio:${label}:${crypto.randomUUID()}`,
              label,
              href: window.location.pathname,
              replace: true,
              silent: true,
            },
          });
          onUploaded(media, localUrl);
        } catch (error) {
          if (localUrl && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(localUrl);
          throw error;
        }
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "The image didn't upload. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <label className="glint-button">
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
