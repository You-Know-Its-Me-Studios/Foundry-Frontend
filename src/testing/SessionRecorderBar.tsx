import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from "react";
import {
  Check,
  Flag,
  Microphone,
  MonitorPlay,
  Record,
  Stop,
  Trash,
  Warning
} from "@/components/icons";
import {
  RECORDING_REQUIREMENT_LABELS,
  TESTING_LIMITS,
  testingApi,
  type PublicTestRecording,
  type TestRecordingChapter,
  type TestRecordingMime,
  type TestRecordingMode,
  type TestRecordingRequirement,
  type TestRecordingTranscriptCue
} from "../services/testing";
import { Confirm } from "../components/ui";
import { putUploadPart } from "../uploads/transport";
import { formatBytes } from "./shared";
import { SessionRecordingPlayer } from "./SessionRecordingPlayer";

const TARGET_PART_BYTES = TESTING_LIMITS.recordingTargetPartBytes; // 5.5 MiB (>= 5 MiB S3/R2 non-final floor)
const SOFT_MAX_BYTES = TESTING_LIMITS.recordingMaxBytes - 2 * 1024 * 1024; // Stop cleanly before 150 MB cap
const MAX_DURATION_SEC = TESTING_LIMITS.recordingMaxDurationSec; // 30 min
const VIDEO_BITRATE = 550_000; // ~4.4 MB/min (~66 MB per 15 min)
const AUDIO_BITRATE = 32_000;

const VIDEO_MIMES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
  "video/mp4"
] as const;

const AUDIO_MIMES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus"
] as const;

function pickRecorderMime(wantsVideo: boolean): { full: string; base: TestRecordingMime } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const list = wantsVideo ? VIDEO_MIMES : AUDIO_MIMES;
  const found = list.find(t => MediaRecorder.isTypeSupported(t));
  if (!found) return null;
  const base = found.split(";")[0] as TestRecordingMime;
  return { full: found, base };
}

function canCaptureDisplay(): boolean {
  if (typeof navigator === "undefined" || typeof MediaRecorder === "undefined") return false;
  return Boolean(typeof navigator.mediaDevices?.getDisplayMedia === "function" && pickRecorderMime(true));
}

function canCaptureVoice(): boolean {
  if (typeof navigator === "undefined" || typeof MediaRecorder === "undefined") return false;
  return Boolean(typeof navigator.mediaDevices?.getUserMedia === "function" && pickRecorderMime(false));
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }>;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function defaultModeForRequirement(
  req: TestRecordingRequirement,
  hasDisplay: boolean
): TestRecordingMode {
  if (req === "voice_only") return "voice_only";
  if (req === "screen_only") return hasDisplay ? "screen_only" : "mobile_upload";
  if (req === "screen_and_mic") return hasDisplay ? "screen_and_mic" : "mobile_upload";
  return hasDisplay ? "screen_and_mic" : "mobile_upload";
}

function detectFileMime(file: File): TestRecordingMime | null {
  const raw = (file.type || "").split(";")[0].toLowerCase();
  if (raw === "video/webm" || raw === "video/mp4" || raw === "audio/webm" || raw === "audio/mp4" || raw === "audio/ogg") {
    return raw;
  }
  const name = file.name.toLowerCase();
  if (name.endsWith(".mp4") || name.endsWith(".mov") || name.endsWith(".m4v")) return "video/mp4";
  if (name.endsWith(".webm")) return "video/webm";
  if (name.endsWith(".m4a")) return "audio/mp4";
  if (name.endsWith(".ogg") || name.endsWith(".opus")) return "audio/ogg";
  return null;
}

async function probeMediaDuration(file: File): Promise<number> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const el = document.createElement(file.type.startsWith("audio/") ? "audio" : "video");
    el.preload = "metadata";
    const done = (secs: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(secs) && secs > 0 ? Math.round(secs) : 10);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(10);
    el.src = url;
  });
}

async function putPartWithRetries(
  claimId: string,
  recordingId: string,
  partNumber: number,
  blob: Blob,
  signal: AbortSignal
): Promise<{ number: number; etag: string }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) throw new DOMException("Upload aborted", "AbortError");
    try {
      const { url } = await testingApi.presignRecordingPart(claimId, recordingId, {
        partNumber,
        sizeBytes: blob.size
      });
      const etag = await putUploadPart(url, blob, signal, () => {});
      return { number: partNumber, etag };
    } catch (err) {
      lastError = err;
      if (signal.aborted) throw err;
      await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Recording chunk upload failed.");
}

export interface SessionRecorderHandle {
  isRecording: () => boolean;
  getElapsedSec: () => number;
  stampChapter: (
    label: string,
    kind: "task" | "bug" | "note",
    scenarioId?: string
  ) => number | undefined;
}

export interface SessionRecorderBarProps {
  claimId: string;
  requirement: TestRecordingRequirement;
  initialRecording: PublicTestRecording | null;
  onRecordingChange: (recording: PublicTestRecording | null) => void;
  onBusyChange?: (busy: boolean) => void;
  onLiveStateChange?: (state: { recording: boolean; elapsedSec: number; silentAlert: boolean }) => void;
  disabled?: boolean;
}

export const SessionRecorderBar = forwardRef<SessionRecorderHandle, SessionRecorderBarProps>(
  function SessionRecorderBar(
    {
      claimId,
      requirement,
      initialRecording,
      onRecordingChange,
      onBusyChange,
      onLiveStateChange,
      disabled = false
    },
    ref
  ) {
    const hasDisplay = useMemo(() => canCaptureDisplay(), []);
    const hasVoice = useMemo(() => canCaptureVoice(), []);
    const hasSpeechRecognition = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

    const [mode, setMode] = useState<TestRecordingMode>(() =>
      defaultModeForRequirement(requirement, hasDisplay)
    );
    const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
    const [captureTranscript, setCaptureTranscript] = useState(() => Boolean(getSpeechRecognitionCtor()));
    const [mobileIncludesVoice, setMobileIncludesVoice] = useState(true);
    const [recording, setRecording] = useState<PublicTestRecording | null>(initialRecording);
    const [phase, setPhase] = useState<"idle" | "recording" | "finalizing" | "uploading_file">(
      "idle"
    );
    const [elapsedSec, setElapsedSec] = useState(0);
    const [micLevel, setMicLevel] = useState(0);
    const [silentWarning, setSilentWarning] = useState(false);
    const [transcriptCount, setTranscriptCount] = useState(0);
    const [partsUploaded, setPartsUploaded] = useState(0);
    const [uploadedBytes, setUploadedBytes] = useState(0);
    const [fileProgressPct, setFileProgressPct] = useState(0);
    const [chapters, setChapters] = useState<TestRecordingChapter[]>([]);
    const [momentNote, setMomentNote] = useState("");
    const [error, setError] = useState<string>("");
    const [removing, setRemoving] = useState(false);
    const [confirmingRemove, setConfirmingRemove] = useState(false);

    const recorderRef = useRef<MediaRecorder | null>(null);
    const streamsRef = useRef<MediaStream[]>([]);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const meterRafRef = useRef<number | null>(null);
    const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
    const startedAtRef = useRef<number>(0);
    const activeRecordingIdRef = useRef<string | null>(null);
    const abortCtrlRef = useRef<AbortController | null>(null);
    const speechFramesTotalRef = useRef<number>(0);
    const speechFramesActiveRef = useRef<number>(0);
    const lastSpeechAtRef = useRef<number>(0);
    const transcriptRef = useRef<TestRecordingTranscriptCue[]>([]);

    // Buffered chunks & serialized R2 multipart upload queue.
    const pendingChunksRef = useRef<Blob[]>([]);
    const pendingBytesRef = useRef<number>(0);
    const totalBytesRef = useRef<number>(0);
    const nextPartNumRef = useRef<number>(1);
    const uploadedPartsRef = useRef<Array<{ number: number; etag: string }>>([]);
    const uploadQueueRef = useRef<Promise<void>>(Promise.resolve());
    const uploadFailureRef = useRef<Error | null>(null);
    const chaptersRef = useRef<TestRecordingChapter[]>([]);
    const activeMetaRef = useRef<{
      hasVideo: boolean;
      hasMicAudio: boolean;
      hasSystemAudio: boolean;
      mime: TestRecordingMime;
    }>({ hasVideo: true, hasMicAudio: true, hasSystemAudio: false, mime: "video/webm" });

    useEffect(() => {
      setRecording(initialRecording);
    }, [initialRecording]);

    useEffect(() => {
      onBusyChange?.(phase !== "idle");
    }, [phase, onBusyChange]);

    const releaseHardware = useCallback(() => {
      if (meterRafRef.current !== null) {
        cancelAnimationFrame(meterRafRef.current);
        meterRafRef.current = null;
      }
      if (recognitionRef.current) {
        const rec = recognitionRef.current;
        recognitionRef.current = null;
        rec.onend = null;
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      for (const stream of streamsRef.current) {
        for (const track of stream.getTracks()) track.stop();
      }
      streamsRef.current = [];
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setMicLevel(0);
      setSilentWarning(false);
    }, []);

    useEffect(() => {
      return () => {
        abortCtrlRef.current?.abort();
        if (recorderRef.current?.state === "recording") {
          try {
            recorderRef.current.stop();
          } catch {
            // ignore
          }
        }
        releaseHardware();
      };
    }, [releaseHardware]);

    // Tick recording clock, detect 20s continuous silence on mic recordings, and enforce 30-min cap.
    useEffect(() => {
      if (phase !== "recording") {
        onLiveStateChange?.({ recording: false, elapsedSec: 0, silentAlert: false });
        return;
      }
      const timer = window.setInterval(() => {
        const now = Date.now();
        const secs = Math.max(0, Math.floor((now - startedAtRef.current) / 1000));
        setElapsedSec(secs);
        const isSilent = Boolean(
          activeMetaRef.current.hasMicAudio &&
            secs >= TESTING_LIMITS.minSpeechCheckDurationSec &&
            now - lastSpeechAtRef.current >= TESTING_LIMITS.minSpeechCheckDurationSec * 1000
        );
        setSilentWarning(isSilent);
        onLiveStateChange?.({ recording: true, elapsedSec: secs, silentAlert: isSilent });
        if (secs >= MAX_DURATION_SEC && recorderRef.current?.state === "recording") {
          recorderRef.current.stop();
        }
      }, 500);
      return () => window.clearInterval(timer);
    }, [phase, onLiveStateChange]);

    const stampChapter = useCallback(
      (label: string, kind: "task" | "bug" | "note", scenarioId?: string): number | undefined => {
        if (phase !== "recording") return undefined;
        const sec = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
        if (chaptersRef.current.length >= TESTING_LIMITS.recordingMaxChapters) return sec;
        // Deduplicate automatic task chapters so clicking back and forth on the same task doesn't spam timestamps.
        if (kind === "task" && scenarioId && chaptersRef.current.some(c => c.scenarioId === scenarioId)) {
          return sec;
        }
        const next: TestRecordingChapter = {
          id: `ch-${Date.now()}-${chaptersRef.current.length + 1}`,
          timeSec: sec,
          label: label.slice(0, 140),
          kind,
          ...(scenarioId ? { scenarioId } : {})
        };
        chaptersRef.current = [...chaptersRef.current, next];
        setChapters(chaptersRef.current);
        return sec;
      },
      [phase]
    );

    useImperativeHandle(
      ref,
      () => ({
        isRecording: () => phase === "recording",
        getElapsedSec: () =>
          phase === "recording"
            ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
            : 0,
        stampChapter
      }),
      [phase, stampChapter]
    );

    const enqueuePart = useCallback(
      (blob: Blob, recordingId: string, signal: AbortSignal) => {
        const partNumber = nextPartNumRef.current++;
        uploadQueueRef.current = uploadQueueRef.current.then(async () => {
          if (uploadFailureRef.current || signal.aborted) return;
          try {
            const part = await putPartWithRetries(claimId, recordingId, partNumber, blob, signal);
            uploadedPartsRef.current.push(part);
            setPartsUploaded(uploadedPartsRef.current.length);
            setUploadedBytes(prev => prev + blob.size);
          } catch (err) {
            uploadFailureRef.current =
              err instanceof Error ? err : new Error("Failed to upload a recording chunk.");
          }
        });
      },
      [claimId]
    );

    async function startLiveRecording() {
      if (disabled || phase !== "idle") return;
      setError("");

      const wantsVideo = mode === "screen_and_mic" || mode === "screen_only";
      const wantsMic = mode === "screen_and_mic" || mode === "voice_only";
      const mimePick = pickRecorderMime(wantsVideo);
      if (!mimePick) {
        setError("This browser does not support live recording. Upload a recording file instead.");
        return;
      }

      const controller = new AbortController();
      abortCtrlRef.current = controller;
      pendingChunksRef.current = [];
      pendingBytesRef.current = 0;
      totalBytesRef.current = 0;
      nextPartNumRef.current = 1;
      uploadedPartsRef.current = [];
      uploadQueueRef.current = Promise.resolve();
      uploadFailureRef.current = null;
      chaptersRef.current = [];
      transcriptRef.current = [];
      speechFramesTotalRef.current = 0;
      speechFramesActiveRef.current = 0;
      lastSpeechAtRef.current = Date.now();
      setChapters([]);
      setTranscriptCount(0);
      setSilentWarning(false);
      setPartsUploaded(0);
      setUploadedBytes(0);
      setElapsedSec(0);

      let displayStream: MediaStream | null = null;
      let micStream: MediaStream | null = null;

      try {
        if (wantsVideo) {
          displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 15, max: 24 } },
            audio: includeSystemAudio
          });
          streamsRef.current.push(displayStream);
        }

        if (wantsMic) {
          try {
            micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamsRef.current.push(micStream);
          } catch {
            if (requirement === "screen_and_mic" || requirement === "voice_only") {
              releaseHardware();
              setError(
                "Microphone access is required for this test. Allow microphone access in your browser and try again."
              );
              return;
            }
          }
        }

        const videoTracks = displayStream ? displayStream.getVideoTracks() : [];
        const sysAudioTracks = displayStream ? displayStream.getAudioTracks() : [];
        const micAudioTracks = micStream ? micStream.getAudioTracks() : [];

        // Mix mic + optional tab/game audio through Web Audio API so browsers never drop the second audio track.
        const finalTracks: MediaStreamTrack[] = [...videoTracks];
        const hasAudioSources = micAudioTracks.length > 0 || sysAudioTracks.length > 0;
        if (hasAudioSources) {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx && (micAudioTracks.length > 0 || sysAudioTracks.length > 0)) {
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            const dest = ctx.createMediaStreamDestination();
            if (micAudioTracks.length > 0) {
              const micSrc = ctx.createMediaStreamSource(new MediaStream(micAudioTracks));
              micSrc.connect(dest);
              // Drive live mic level bar so the tester confirms audio is coming through.
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              micSrc.connect(analyser);
              const dataArr = new Uint8Array(analyser.frequencyBinCount);
              const tickMeter = () => {
                if (!audioCtxRef.current) return;
                analyser.getByteTimeDomainData(dataArr);
                let peak = 0;
                for (let i = 0; i < dataArr.length; i++) {
                  const v = Math.abs(dataArr[i] - 128) / 128;
                  if (v > peak) peak = v;
                }
                speechFramesTotalRef.current += 1;
                if (peak > 0.025) {
                  speechFramesActiveRef.current += 1;
                  lastSpeechAtRef.current = Date.now();
                }
                setMicLevel(Math.min(100, Math.round(peak * 220)));
                meterRafRef.current = requestAnimationFrame(tickMeter);
              };
              meterRafRef.current = requestAnimationFrame(tickMeter);
            }
            if (sysAudioTracks.length > 0) {
              const sysSrc = ctx.createMediaStreamSource(new MediaStream(sysAudioTracks));
              sysSrc.connect(dest);
            }
            finalTracks.push(...dest.stream.getAudioTracks());
          } else {
            finalTracks.push(...micAudioTracks, ...sysAudioTracks);
          }
        }

        const ext = mimePick.base.endsWith("mp4")
          ? wantsVideo
            ? "mp4"
            : "m4a"
          : mimePick.base.endsWith("ogg")
            ? "ogg"
            : "webm";
        const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
        const filename = `test-session-${stamp}.${ext}`;

        const init = await testingApi.initRecording(claimId, {
          mode,
          mime: mimePick.base,
          filename
        });
        activeRecordingIdRef.current = init.recordingId;
        activeMetaRef.current = {
          hasVideo: videoTracks.length > 0,
          hasMicAudio: micAudioTracks.length > 0,
          hasSystemAudio: sysAudioTracks.length > 0,
          mime: mimePick.base
        };

        const recorder = new MediaRecorder(new MediaStream(finalTracks), {
          mimeType: mimePick.full,
          ...(wantsVideo ? { videoBitsPerSecond: VIDEO_BITRATE } : {}),
          audioBitsPerSecond: AUDIO_BITRATE
        });

        recorder.ondataavailable = event => {
          if (!event.data || !event.data.size) return;
          pendingChunksRef.current.push(event.data);
          pendingBytesRef.current += event.data.size;
          totalBytesRef.current += event.data.size;

          // Flush >= 5.5 MiB parts live in the background while recording.
          if (pendingBytesRef.current >= TARGET_PART_BYTES && activeRecordingIdRef.current) {
            const partBlob = new Blob(pendingChunksRef.current, { type: mimePick.base });
            pendingChunksRef.current = [];
            pendingBytesRef.current = 0;
            enqueuePart(partBlob, activeRecordingIdRef.current, controller.signal);
          }

          if (totalBytesRef.current >= SOFT_MAX_BYTES && recorder.state === "recording") {
            recorder.stop();
          }
        };

        recorder.onstop = () => {
          releaseHardware();
          recorderRef.current = null;
          const recId = activeRecordingIdRef.current;
          const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
          setPhase("finalizing");

          void (async () => {
            try {
              if (!recId) throw new Error("Recording session ended unexpectedly.");
              // Flush any remaining buffered bytes as the final multipart part.
              if (pendingChunksRef.current.length > 0 && pendingBytesRef.current > 0) {
                const finalBlob = new Blob(pendingChunksRef.current, { type: mimePick.base });
                pendingChunksRef.current = [];
                pendingBytesRef.current = 0;
                enqueuePart(finalBlob, recId, controller.signal);
              }
              await uploadQueueRef.current;
              if (uploadFailureRef.current) throw uploadFailureRef.current;
              if (!uploadedPartsRef.current.length || totalBytesRef.current < 1) {
                throw new Error("Nothing was recorded. Try again.");
              }

              const speechActivityRatio =
                activeMetaRef.current.hasMicAudio && speechFramesTotalRef.current > 0
                  ? Math.min(1, speechFramesActiveRef.current / speechFramesTotalRef.current)
                  : undefined;

              const completed = await testingApi.completeRecording(claimId, recId, {
                parts: uploadedPartsRef.current,
                sizeBytes: totalBytesRef.current,
                durationSec,
                hasVideo: activeMetaRef.current.hasVideo,
                hasMicAudio: activeMetaRef.current.hasMicAudio,
                hasSystemAudio: activeMetaRef.current.hasSystemAudio,
                ...(speechActivityRatio !== undefined ? { speechActivityRatio } : {}),
                chapters: chaptersRef.current.map(c => ({
                  id: c.id,
                  timeSec: c.timeSec,
                  label: c.label,
                  kind: c.kind,
                  ...(c.scenarioId ? { scenarioId: c.scenarioId } : {})
                })),
                transcript: transcriptRef.current.slice(0, TESTING_LIMITS.maxTranscriptCues)
              });

              setRecording(completed.recording);
              onRecordingChange(completed.recording);
              setPhase("idle");
            } catch (err) {
              if (recId) {
                await testingApi.abortRecording(claimId, recId).catch(() => {});
              }
              setError(err instanceof Error ? err.message : "Could not finish saving recording.");
              setPhase("idle");
            } finally {
              activeRecordingIdRef.current = null;
            }
          })();
        };

        // If tester clicks browser's native "Stop sharing" button, finalize cleanly.
        videoTracks[0]?.addEventListener("ended", () => {
          if (recorder.state === "recording") recorder.stop();
        });

        recorderRef.current = recorder;
        startedAtRef.current = Date.now();
        lastSpeechAtRef.current = startedAtRef.current;
        recorder.start(1000);
        setPhase("recording");

        // Start zero-cost browser-local speech-to-text transcript if mic is active and supported.
        const SpeechCtor = captureTranscript ? getSpeechRecognitionCtor() : null;
        if (SpeechCtor && micAudioTracks.length > 0) {
          try {
            const sr = new SpeechCtor();
            sr.continuous = true;
            sr.interimResults = false;
            sr.lang = navigator.language || "en-US";
            sr.onresult = event => {
              for (let i = event.resultIndex; i < event.results.length; i++) {
                const res = event.results[i];
                if (!res?.isFinal) continue;
                const text = String(res[0]?.transcript || "").trim();
                if (!text) continue;
                if (transcriptRef.current.length >= TESTING_LIMITS.maxTranscriptCues) break;
                const timeSec = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
                transcriptRef.current = [
                  ...transcriptRef.current,
                  { timeSec, text: text.slice(0, 400) }
                ];
                setTranscriptCount(transcriptRef.current.length);
              }
            };
            sr.onerror = () => {
              // Non-fatal: audio still records normally even if speech API disconnects.
            };
            sr.onend = () => {
              if (recognitionRef.current === sr && recorderRef.current?.state === "recording") {
                try {
                  sr.start();
                } catch {
                  // ignore restart races
                }
              }
            };
            recognitionRef.current = sr;
            sr.start();
          } catch {
            // Browser speech API optional; ignore if unavailable.
          }
        }
      } catch (err) {
        releaseHardware();
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          setError("Recording permission was cancelled or blocked. Allow access and try again.");
        } else if (name === "NotFoundError") {
          setError("No microphone was found on this device.");
        } else {
          setError(err instanceof Error ? err.message : "Could not start session recording.");
        }
        setPhase("idle");
      }
    }

    function stopLiveRecording() {
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
    }

    async function handleUploadNativeFile(file: File | null) {
      if (!file || disabled || phase !== "idle") return;
      setError("");
      if (file.size > TESTING_LIMITS.recordingMaxBytes) {
        setError("Recording exceeds the 150 MB limit. Trim or compress it below 150 MB.");
        return;
      }
      const mime = detectFileMime(file);
      if (!mime) {
        setError("Upload an MP4, MOV, WebM, M4A, or Ogg recording file.");
        return;
      }
      const isVideo = mime.startsWith("video/");
      if ((requirement === "screen_and_mic" || requirement === "screen_only") && !isVideo) {
        setError("This test requires a video screen recording (MP4, MOV, or WebM).");
        return;
      }
      if (requirement === "screen_and_mic" && !mobileIncludesVoice) {
        setError("This test requires voice narration in your screen recording. Turn on your mic and re-record.");
        return;
      }

      const controller = new AbortController();
      abortCtrlRef.current = controller;
      setPhase("uploading_file");
      setFileProgressPct(0);

      let recId: string | null = null;
      try {
        const durationSec = await probeMediaDuration(file);
        const init = await testingApi.initRecording(claimId, {
          mode: isVideo ? "mobile_upload" : "voice_only",
          mime,
          filename: file.name
        });
        recId = init.recordingId;

        const parts: Array<{ number: number; etag: string }> = [];
        const chunkSize = TARGET_PART_BYTES;
        let offset = 0;
        let partNum = 1;
        while (offset < file.size) {
          const remaining = file.size - offset;
          // Ensure no trailing tiny non-final part: if remaining <= chunkSize + 1 MiB, send as final part.
          const end = remaining <= chunkSize + 1024 * 1024 ? file.size : offset + chunkSize;
          const slice = file.slice(offset, end);
          const uploaded = await putPartWithRetries(claimId, recId, partNum, slice, controller.signal);
          parts.push(uploaded);
          offset = end;
          partNum += 1;
          setFileProgressPct(Math.min(99, Math.round((offset / file.size) * 100)));
        }

        const completed = await testingApi.completeRecording(claimId, recId, {
          parts,
          sizeBytes: file.size,
          durationSec: Math.min(MAX_DURATION_SEC, Math.max(1, durationSec)),
          hasVideo: isVideo,
          hasMicAudio: !isVideo || mobileIncludesVoice,
          hasSystemAudio: false,
          chapters: []
        });
        setFileProgressPct(100);
        setRecording(completed.recording);
        onRecordingChange(completed.recording);
      } catch (err) {
        if (recId) {
          await testingApi.abortRecording(claimId, recId).catch(() => {});
        }
        setError(err instanceof Error ? err.message : "Could not upload recording.");
      } finally {
        setPhase("idle");
      }
    }

    async function handleRemoveRecording() {
      if (!recording || removing || phase !== "idle") return;
      setRemoving(true);
      setError("");
      try {
        await testingApi.abortRecording(claimId, recording.id);
        setRecording(null);
        onRecordingChange(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not remove recording.";
        setError(message);
        throw err instanceof Error ? err : new Error(message);
      } finally {
        setRemoving(false);
      }
    }

    function handleAddManualMoment() {
      const label = momentNote.trim() || `Moment #${chapters.length + 1}`;
      stampChapter(label, "note");
      setMomentNote("");
    }

    const modeOptions: Array<{
      id: TestRecordingMode;
      label: string;
      disabled: boolean;
    }> = [
      {
        id: "screen_and_mic",
        label: "Screen + Mic",
        disabled: !hasDisplay || requirement === "voice_only"
      },
      {
        id: "screen_only",
        label: "Screen Only",
        disabled: !hasDisplay || requirement === "screen_and_mic" || requirement === "voice_only"
      },
      {
        id: "voice_only",
        label: "Voice Only",
        disabled: !hasVoice || requirement === "screen_and_mic" || requirement === "screen_only"
      }
    ];

    const requirementMet = (() => {
      if (!recording || recording.status !== "ready") return requirement === "optional";
      if (requirement === "screen_and_mic") return recording.hasVideo && recording.hasMicAudio;
      if (requirement === "screen_only") return recording.hasVideo;
      if (requirement === "voice_only") return recording.hasMicAudio;
      return true;
    })();

    return (
      <section className="testing-panel testing-session-recorder" aria-label="Full Session Recorder">
        <div className="testing-row-between">
          <div>
            <h2 style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <MonitorPlay size={18} aria-hidden="true" />
              Session Screen &amp; Audio Recording
            </h2>
            <p className="testing-muted">
              Record up to 30 minutes (150 MB) straight to cloud storage in chunks as you test. Tasks and bugs you touch while recording auto-stamp timeline chapters. Recordings auto-delete after 30 days.
            </p>
          </div>
          <div className="testing-row">
            <span className={`testing-chip ${requirement === "optional" ? "" : "is-info"}`}>
              {RECORDING_REQUIREMENT_LABELS[requirement]}
            </span>
            {recording && recording.status === "ready" && requirementMet && (
              <span className="testing-chip is-success">
                <Check size={13} aria-hidden="true" />
                Recording Ready
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="testing-banner is-error" role="alert">
            <strong>Recording Error</strong>
            <p>{error}</p>
          </div>
        )}

        {phase === "recording" && (
          <div className="testing-recorder-live" role="status">
            <div className="testing-row-between">
              <div className="testing-row">
                <span className="testing-live-pill">
                  <span className="testing-live-dot" aria-hidden="true" />
                  REC {formatClock(elapsedSec)} / {formatClock(MAX_DURATION_SEC)}
                </span>
                {activeMetaRef.current.hasMicAudio && (
                  <div className="testing-mic-meter" aria-label="Microphone level">
                    <Microphone size={13} aria-hidden="true" />
                    <div className="testing-mic-track">
                      <div className="testing-mic-fill" style={{ width: `${Math.max(4, micLevel)}%` }} />
                    </div>
                  </div>
                )}
                <span className="testing-muted testing-num" style={{ fontSize: 12.5 }}>
                  {partsUploaded > 0
                    ? `${partsUploaded} part${partsUploaded === 1 ? "" : "s"} saved (${formatBytes(uploadedBytes)})`
                    : "Buffering first cloud chunk..."}
                </span>
                {transcriptCount > 0 && (
                  <span className="testing-chip is-info testing-num">
                    Transcript: {transcriptCount} line{transcriptCount === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              <button type="button" className="button small" onClick={stopLiveRecording}>
                <Stop size={14} weight="fill" aria-hidden="true" />
                Stop &amp; Save Recording
              </button>
            </div>

            {silentWarning && (
              <div className="testing-banner is-warning" role="alert" style={{ marginTop: 10 }}>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Warning size={15} aria-hidden="true" />
                  Mic Looks Silent (20+ Seconds)
                </strong>
                <p>
                  No microphone speech has been detected for 20 seconds. Check your mute switch or browser mic input. Required mic recordings under 3% speech activity are blocked on submit.
                </p>
              </div>
            )}

            <div className="testing-row" style={{ marginTop: 10 }}>
              <input
                type="text"
                value={momentNote}
                onChange={e => setMomentNote(e.target.value)}
                placeholder="Optional note for timestamp marker..."
                maxLength={120}
                style={{ flex: 1, minWidth: 180 }}
                onKeyDown={e => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddManualMoment();
                  }
                }}
              />
              <button type="button" className="button subtle small" onClick={handleAddManualMoment}>
                <Flag size={13} aria-hidden="true" />
                Mark Moment ({formatClock(elapsedSec)})
              </button>
            </div>

            {chapters.length > 0 && (
              <div className="testing-chapter-list" style={{ marginTop: 8 }}>
                {chapters.map(ch => (
                  <span key={ch.id} className="testing-chip testing-num">
                    {formatClock(ch.timeSec)} · {ch.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {phase === "finalizing" && (
          <div className="testing-banner is-info" role="status">
            <strong>Finalizing recording in cloud storage...</strong>
            <p>Uploading final chunk and verifying video container. Do not close this tab yet.</p>
          </div>
        )}

        {phase === "uploading_file" && (
          <div className="testing-banner is-info" role="status">
            <strong>Uploading screen recording ({fileProgressPct}%)...</strong>
            <div className="testing-progress-track" style={{ marginTop: 8 }}>
              <div className="testing-progress-fill" style={{ width: `${fileProgressPct}%` }} />
            </div>
          </div>
        )}

        {phase === "idle" && recording && recording.status === "ready" && (
          <div className="testing-stack-sm">
            {(requirement === "screen_and_mic" || requirement === "voice_only") &&
              recording.durationSec >= TESTING_LIMITS.minSpeechCheckDurationSec &&
              typeof recording.speechActivityRatio === "number" &&
              recording.speechActivityRatio < TESTING_LIMITS.minSpeechActivityRatio && (
                <div className="testing-banner is-error" role="alert">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Warning size={15} aria-hidden="true" />
                    Silent Microphone Detected ({Math.round(recording.speechActivityRatio * 100)}% Speech Activity)
                  </strong>
                  <p>
                    This test requires spoken narration. Your mic recorded almost no audio, so submitting is blocked until you unmute and re-record.
                  </p>
                </div>
              )}
            <SessionRecordingPlayer recording={recording} compact />
            <div className="testing-row">
              <button
                type="button"
                className="button subtle small"
                disabled={removing || disabled}
                onClick={() => setConfirmingRemove(true)}
              >
                <Trash size={14} aria-hidden="true" />
                {removing ? "Removing..." : "Delete & Re-record"}
              </button>
            </div>
          </div>
        )}

        {phase === "idle" && (!recording || recording.status !== "ready") && (
          <div className="testing-stack-sm">
            {hasDisplay ? (
              <>
                <div className="testing-row">
                  {modeOptions.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      className="testing-pill"
                      aria-pressed={mode === opt.id}
                      disabled={opt.disabled || disabled}
                      onClick={() => setMode(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {(mode === "screen_and_mic" || mode === "screen_only") && (
                    <label className="testing-task-toggle" style={{ minHeight: "auto" }}>
                      <input
                        type="checkbox"
                        checked={includeSystemAudio}
                        onChange={e => setIncludeSystemAudio(e.target.checked)}
                      />
                      <span>Include tab / game audio</span>
                    </label>
                  )}
                  {(mode === "screen_and_mic" || mode === "voice_only") && hasSpeechRecognition && (
                    <label className="testing-task-toggle" style={{ minHeight: "auto" }}>
                      <input
                        type="checkbox"
                        checked={captureTranscript}
                        onChange={e => setCaptureTranscript(e.target.checked)}
                      />
                      <span>Auto-capture searchable transcript (browser local)</span>
                    </label>
                  )}
                </div>

                <div className="testing-row">
                  <button
                    type="button"
                    className="button"
                    disabled={disabled}
                    onClick={() => void startLiveRecording()}
                  >
                    <Record size={15} weight="fill" aria-hidden="true" />
                    Start Full Session Recording
                  </button>
                  {requirement !== "voice_only" && (
                    <label className="button subtle" style={{ cursor: "pointer" }}>
                      <span>Upload Existing Video (up to 150 MB)</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                        disabled={disabled}
                        onChange={e => {
                          void handleUploadNativeFile(e.target.files?.[0] || null);
                          e.target.value = "";
                        }}
                        style={{ display: "none" }}
                      />
                    </label>
                  )}
                </div>
              </>
            ) : (
              <div className="testing-subpanel testing-stack-sm">
                <p className="testing-muted">
                  Mobile browsers block in-browser screen capture of other apps. Record your screen with your phone&apos;s built-in screen recorder (turn on the mic if voice is required), then upload the video below (up to 150 MB).
                </p>
                {requirement === "screen_and_mic" && (
                  <label className="testing-task-toggle" style={{ minHeight: "auto" }}>
                    <input
                      type="checkbox"
                      checked={mobileIncludesVoice}
                      onChange={e => setMobileIncludesVoice(e.target.checked)}
                    />
                    <span>My uploaded screen recording includes my voice narration</span>
                  </label>
                )}
                <div className="testing-row">
                  {requirement !== "voice_only" && (
                    <label className="button" style={{ cursor: "pointer" }}>
                      <span>Upload Phone Screen Recording (up to 150 MB)</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                        disabled={disabled}
                        onChange={e => {
                          void handleUploadNativeFile(e.target.files?.[0] || null);
                          e.target.value = "";
                        }}
                        style={{ display: "none" }}
                      />
                    </label>
                  )}
                  {hasVoice && requirement !== "screen_and_mic" && requirement !== "screen_only" && (
                    <button
                      type="button"
                      className="button subtle"
                      disabled={disabled}
                      onClick={() => {
                        setMode("voice_only");
                        void startLiveRecording();
                      }}
                    >
                      <Microphone size={15} aria-hidden="true" />
                      Record Voice Only
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        {confirmingRemove && recording && (
          <Confirm
            title="Delete recording?"
            body="Permanently delete this session recording so you can record a new one? This cannot be undone."
            confirmLabel="Delete recording"
            onClose={() => setConfirmingRemove(false)}
            onConfirm={handleRemoveRecording}
          />
        )}
      </section>
    );
  }
);
