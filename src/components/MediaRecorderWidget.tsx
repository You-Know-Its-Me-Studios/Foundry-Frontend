import { useEffect, useRef, useState } from "react";
import { Microphone, MonitorPlay, Record, Stop, X } from "@/components/icons";
import styles from "./MediaRecorderWidget.module.css";

export type RecordingKind = "voice" | "screen";

export const RECORDING_UPLOAD_LIMIT = 10 * 1024 * 1024;

const RECORDING_SETTINGS = {
  voice: {
    title: "Voice Note",
    seconds: 180,
    types: ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"],
    bits: { audioBitsPerSecond: 32_000 }
  },
  screen: {
    title: "Screen Clip",
    seconds: 60,
    types: ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"],
    bits: { videoBitsPerSecond: 900_000, audioBitsPerSecond: 32_000 }
  }
} as const;

const EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "video/webm": "webm",
  "video/mp4": "mp4"
};

export function formatRecordingClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/** Whether this browser can record this media kind; most mobile browsers cannot capture a screen. */
export function canRecord(kind: RecordingKind): boolean {
  if (typeof MediaRecorder === "undefined" || typeof navigator === "undefined") return false;
  const devices = navigator.mediaDevices;
  if (!devices?.getUserMedia || (kind === "screen" && !devices.getDisplayMedia)) return false;
  return RECORDING_SETTINGS[kind].types.some(type => MediaRecorder.isTypeSupported(type));
}

/** Converts a recorded Blob into a dated File with a clean container MIME type. */
export function recordingFile(kind: RecordingKind, blob: Blob, at = new Date()): File {
  const type = blob.type.split(";")[0] || (kind === "voice" ? "audio/webm" : "video/webm");
  const stamp = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}-${String(at.getHours()).padStart(2, "0")}${String(at.getMinutes()).padStart(2, "0")}`;
  return new File(
    [blob],
    `${kind === "voice" ? "voice-note" : "screen-clip"}-${stamp}.${EXTENSIONS[type] || "webm"}`,
    { type }
  );
}

function captureMessage(kind: RecordingKind, error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return kind === "voice"
      ? "Microphone access is blocked. Allow the microphone for this site in your browser, then try again."
      : "Screen sharing was canceled or blocked. Choose a window or screen to record.";
  }
  if (name === "NotFoundError") return "No microphone was found. Connect one and try again.";
  return "Recording could not start. Close other apps using the microphone or screen and try again.";
}

export type MediaRecorderWidgetProps = {
  kind: RecordingKind;
  onUpload: (file: File) => Promise<unknown>;
  onClose?: () => void;
  closeOnUpload?: boolean;
  submitLabel?: string;
  submittingLabel?: string;
  disabled?: boolean;
};

/**
 * Reusable in-browser screen+mic (60s / 10 MB) and voice (180s / 10 MB) recorder.
 * Captures via MediaRecorder, renders an inline preview, and hands the finished File to `onUpload`.
 */
export function MediaRecorderWidget({
  kind,
  onUpload,
  onClose,
  closeOnUpload,
  submitLabel,
  submittingLabel = "Uploading…",
  disabled = false
}: MediaRecorderWidgetProps) {
  const option = RECORDING_SETTINGS[kind];
  const [phase, setPhase] = useState<"ready" | "recording" | "review">("ready");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [take, setTake] = useState<{ file: File; url: string }>();

  const recorder = useRef<MediaRecorder | null>(null);
  const streams = useRef<MediaStream[]>([]);
  const mounted = useRef(true);

  const release = () => {
    for (const stream of streams.current) {
      for (const track of stream.getTracks()) track.stop();
    }
    streams.current = [];
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      recorder.current = null;
      release();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (take) URL.revokeObjectURL(take.url);
    };
  }, [take]);

  useEffect(() => {
    if (phase !== "recording") return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = (Date.now() - started) / 1000;
      setSeconds(elapsed);
      if (elapsed >= option.seconds && recorder.current?.state === "recording") {
        recorder.current.stop();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, option.seconds]);

  const supported = canRecord(kind);

  async function start() {
    if (disabled || uploading) return;
    if (!supported) {
      setError(
        kind === "screen"
          ? "Screen recording is not supported in this browser. Upload a video clip or screenshots instead."
          : "Voice recording is not supported in this browser."
      );
      return;
    }
    setError("");
    setNote("");
    setTake(undefined);
    try {
      const tracks: MediaStreamTrack[] = [];
      if (kind === "screen") {
        const display = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 15, max: 24 } },
          audio: false
        });
        streams.current.push(display);
        tracks.push(...display.getVideoTracks());
        try {
          const voice = await navigator.mediaDevices.getUserMedia({ audio: true });
          streams.current.push(voice);
          tracks.push(...voice.getAudioTracks());
        } catch {
          setNote("Microphone unavailable. Recording screen without audio.");
        }
      } else {
        const voice = await navigator.mediaDevices.getUserMedia({ audio: true });
        streams.current.push(voice);
        tracks.push(...voice.getAudioTracks());
      }

      const type = option.types.find(item => MediaRecorder.isTypeSupported(item));
      const chunks: Blob[] = [];
      const active = new MediaRecorder(new MediaStream(tracks), { mimeType: type, ...option.bits });
      active.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      active.onstop = () => {
        release();
        recorder.current = null;
        if (!mounted.current) return;
        const blob = new Blob(chunks, { type: active.mimeType || type });
        if (!blob.size) {
          setError("Nothing was recorded. Try again.");
          setPhase("ready");
          return;
        }
        if (blob.size > RECORDING_UPLOAD_LIMIT) {
          setError("This recording exceeds 10 MB. Record a shorter clip.");
          setPhase("ready");
          return;
        }
        setTake({ file: recordingFile(kind, blob), url: URL.createObjectURL(blob) });
        setPhase("review");
      };
      tracks
        .find(track => track.kind === "video")
        ?.addEventListener("ended", () => {
          if (active.state === "recording") active.stop();
        });
      recorder.current = active;
      setSeconds(0);
      active.start(1000);
      setPhase("recording");
    } catch (failure) {
      release();
      setError(captureMessage(kind, failure));
    }
  }

  async function handleSubmit() {
    if (!take || uploading || disabled) return;
    setError("");
    setUploading(true);
    try {
      await onUpload(take.file);
      if (!mounted.current) return;
      const shouldClose = closeOnUpload ?? Boolean(onClose);
      if (shouldClose && onClose) {
        onClose();
      } else {
        setTake(undefined);
        setPhase("ready");
      }
    } catch (failure) {
      if (!mounted.current) return;
      setError(
        failure instanceof Error && failure.message
          ? failure.message
          : "Upload failed. Try again."
      );
    } finally {
      if (mounted.current) setUploading(false);
    }
  }

  const finalSubmitLabel = submitLabel || `Attach ${option.title}`;

  return (
    <div className={styles.widget} role="group" aria-label={option.title}>
      <div className={styles.head}>
        <strong className={styles.title}>
          {kind === "voice" ? (
            <Microphone size={18} aria-hidden="true" />
          ) : (
            <MonitorPlay size={18} aria-hidden="true" />
          )}
          {option.title}
        </strong>
        {onClose && (
          <button
            type="button"
            className={styles.btnIcon}
            aria-label={`Close ${option.title}`}
            disabled={uploading}
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {phase === "ready" && (
        <div className={styles.row}>
          <button
            type="button"
            className={styles.btnSecondary}
            disabled={disabled || uploading}
            onClick={() => void start()}
          >
            <Record size={16} weight="fill" aria-hidden="true" />
            Start Recording
          </button>
          <span className={styles.muted}>
            Up to{" "}
            {option.seconds >= 120 ? `${option.seconds / 60} minutes` : `${option.seconds} seconds`}{" "}
            (max 10 MB).
            {kind === "screen" ? " Pick a window or tab when prompted." : ""}
          </span>
        </div>
      )}

      {phase === "recording" && (
        <div className={styles.row}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => recorder.current?.stop()}
          >
            <Stop size={16} weight="fill" aria-hidden="true" />
            Stop
          </button>
          <span className={styles.live} role="status">
            <span className={styles.liveDot} aria-hidden="true" />
            Recording · {formatRecordingClock(seconds)} of {formatRecordingClock(option.seconds)}
          </span>
        </div>
      )}

      {phase === "review" && take && (
        <>
          {kind === "voice" ? (
            <audio
              className={styles.previewAudio}
              controls
              src={take.url}
              aria-label="Recorded Voice Note"
            />
          ) : (
            <video
              className={styles.previewVideo}
              controls
              playsInline
              src={take.url}
              aria-label="Recorded Screen Clip"
            />
          )}
          <div className={styles.row}>
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={uploading || disabled}
              onClick={() => void handleSubmit()}
            >
              {uploading ? submittingLabel : finalSubmitLabel}
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              disabled={uploading || disabled}
              onClick={() => void start()}
            >
              Record Again
            </button>
            <button
              type="button"
              className={styles.btnGhost}
              disabled={uploading || disabled}
              onClick={() => {
                setTake(undefined);
                setPhase("ready");
              }}
            >
              Discard
            </button>
          </div>
        </>
      )}

      {note && (
        <p className={styles.muted} role="status">
          {note}
        </p>
      )}
    </div>
  );
}
