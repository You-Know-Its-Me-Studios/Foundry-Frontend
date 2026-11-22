import { useEffect, useRef, useState } from "react";
import { Microphone, MonitorPlay, Record, Stop, X } from "@phosphor-icons/react";
import { useAction } from "./state";
import { ErrorNotice } from "./ui";
import { formatSeconds } from "./IterationCompare";

export type RecordingKind = "voice" | "screen";
const settings = {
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
const UPLOAD_LIMIT = 10 * 1024 * 1024;
const extensions: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "video/webm": "webm",
  "video/mp4": "mp4"
};

/** Whether this browser can record at all; phones cannot capture a screen. */
export function canRecord(kind: RecordingKind) {
  if (typeof MediaRecorder === "undefined" || typeof navigator === "undefined") return false;
  const devices = navigator.mediaDevices;
  if (!devices?.getUserMedia || (kind === "screen" && !devices.getDisplayMedia)) return false;
  return settings[kind].types.some(type => MediaRecorder.isTypeSupported(type));
}

/** The file a finished recording becomes: a plain container type and a dated name. */
export function recordingFile(kind: RecordingKind, blob: Blob, at = new Date()) {
  const type = blob.type.split(";")[0] || (kind === "voice" ? "audio/webm" : "video/webm"),
    stamp = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}-${String(at.getHours()).padStart(2, "0")}${String(at.getMinutes()).padStart(2, "0")}`;
  return new File(
    [blob],
    `${kind === "voice" ? "voice-note" : "screen-clip"}-${stamp}.${extensions[type] || "webm"}`,
    { type }
  );
}

function captureMessage(kind: RecordingKind, error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return kind === "voice"
      ? "Microphone access is blocked. Allow the microphone for this site in your browser, then try again."
      : "Screen sharing was canceled or blocked. Choose a window or screen to record.";
  if (name === "NotFoundError") return "No microphone was found. Connect one and try again.";
  return "Recording could not start. Close other apps using the microphone or screen and try again.";
}

/** Records a voice note or a short screen clip, lets the member check it, then hands the file to `attach`. */
export function Recorder({
  kind,
  attach,
  close
}: {
  kind: RecordingKind;
  attach: (file: File) => Promise<unknown>;
  close: () => void;
}) {
  const option = settings[kind];
  const [phase, setPhase] = useState<"ready" | "recording" | "review">("ready"),
    [seconds, setSeconds] = useState(0),
    [error, setError] = useState(""),
    [note, setNote] = useState(""),
    [take, setTake] = useState<{ file: File; url: string }>();
  const recorder = useRef<MediaRecorder | null>(null),
    streams = useRef<MediaStream[]>([]),
    saving = useAction();
  const release = () => {
    for (const stream of streams.current) for (const track of stream.getTracks()) track.stop();
    streams.current = [];
  };
  useEffect(
    () => () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
      recorder.current = null;
      release();
    },
    []
  );
  useEffect(
    () => () => {
      if (take) URL.revokeObjectURL(take.url);
    },
    [take]
  );
  useEffect(() => {
    if (phase !== "recording") return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = (Date.now() - started) / 1000;
      setSeconds(elapsed);
      if (elapsed >= option.seconds && recorder.current?.state === "recording")
        recorder.current.stop();
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, option.seconds]);
  async function start() {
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
          setNote("Recording without your microphone, because it is not available.");
        }
      } else {
        const voice = await navigator.mediaDevices.getUserMedia({ audio: true });
        streams.current.push(voice);
        tracks.push(...voice.getAudioTracks());
      }
      const type = option.types.find(item => MediaRecorder.isTypeSupported(item)),
        chunks: Blob[] = [],
        active = new MediaRecorder(new MediaStream(tracks), { mimeType: type, ...option.bits });
      active.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      active.onstop = () => {
        release();
        recorder.current = null;
        const blob = new Blob(chunks, { type: active.mimeType || type });
        if (!blob.size) {
          setError("Nothing was recorded. Try again.");
          setPhase("ready");
          return;
        }
        if (blob.size > UPLOAD_LIMIT) {
          setError("This recording is over 10 MB. Record a shorter one.");
          setPhase("ready");
          return;
        }
        setTake({ file: recordingFile(kind, blob), url: URL.createObjectURL(blob) });
        setPhase("review");
      };
      // Ending the share from the browser's own bar finishes the clip.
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
  return (
    <div className="alloy-recorder" role="group" aria-label={option.title}>
      <div className="alloy-recorder-head">
        <strong>
          {kind === "voice" ? <Microphone size={18} /> : <MonitorPlay size={18} />}
          {option.title}
        </strong>
        <button
          type="button"
          className="alloy-icon"
          aria-label={`Close ${option.title}`}
          onClick={close}
        >
          <X size={16} />
        </button>
      </div>
      <ErrorNotice error={error || saving.error} />
      {phase === "ready" && (
        <div className="alloy-recorder-row">
          <button type="button" className="alloy-secondary" onClick={() => void start()}>
            <Record size={18} weight="fill" />
            Start Recording
          </button>
          <span className="alloy-muted">
            Up to{" "}
            {option.seconds >= 120 ? `${option.seconds / 60} minutes` : `${option.seconds} seconds`}
            {kind === "screen" ? ". Your browser asks which window to share." : "."}
          </span>
        </div>
      )}
      {phase === "recording" && (
        <div className="alloy-recorder-row">
          <button
            type="button"
            className="alloy-secondary"
            onClick={() => recorder.current?.stop()}
          >
            <Stop size={18} weight="fill" />
            Stop
          </button>
          <span className="alloy-recorder-live" role="status">
            <span aria-hidden="true" />
            Recording · {formatSeconds(seconds)} of {formatSeconds(option.seconds)}
          </span>
        </div>
      )}
      {phase === "review" && take && (
        <>
          {kind === "voice" ? (
            <audio controls src={take.url} aria-label="Recorded Voice Note" />
          ) : (
            <video controls playsInline src={take.url} aria-label="Recorded Screen Clip" />
          )}
          <div className="alloy-recorder-row">
            <button
              type="button"
              className="alloy-primary"
              disabled={saving.pending}
              onClick={() =>
                void saving.run(async () => {
                  await attach(take.file);
                  close();
                })
              }
            >
              {saving.pending ? "Attaching…" : `Attach ${option.title}`}
            </button>
            <button
              type="button"
              className="alloy-secondary"
              disabled={saving.pending}
              onClick={() => void start()}
            >
              Record Again
            </button>
            <button
              type="button"
              className="alloy-text-action"
              disabled={saving.pending}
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
        <p className="alloy-muted" role="status">
          {note}
        </p>
      )}
    </div>
  );
}

/** Plays a recording or shows a screenshot attached to an observation or a message. */
export function RecordingPlayer({
  url,
  mime,
  label
}: {
  url: string;
  mime: string;
  label: string;
}) {
  if (mime.startsWith("audio/"))
    return (
      <audio className="alloy-recording" controls preload="metadata" src={url} aria-label={label} />
    );
  if (mime.startsWith("video/"))
    return (
      <video
        className="alloy-recording"
        controls
        playsInline
        preload="metadata"
        src={url}
        aria-label={label}
      />
    );
  return null;
}
