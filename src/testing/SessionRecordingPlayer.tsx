import { useMemo, useRef, useState } from "react";
import {
  DownloadSimple,
  LockSimple,
  MagnifyingGlass,
  Microphone,
  MonitorPlay,
  Play,
  Warning
} from "@/components/icons";
import {
  RECORDING_MODE_LABELS,
  testingApi,
  type PublicTestRecording
} from "../services/testing";
import { formatBytes } from "./shared";

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatRetentionCountdown(expiresAt: string): string {
  const ms = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "Expires today";
  const days = Math.max(1, Math.ceil(ms / 86_400_000));
  const dateLabel = new Date(expiresAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
  return `Auto-deletes ${dateLabel} (${days}d left)`;
}

export interface SessionRecordingPlayerProps {
  recording: PublicTestRecording;
  bountyLabel?: string;
  compact?: boolean;
}

export function SessionRecordingPlayer({
  recording,
  bountyLabel,
  compact = false
}: SessionRecordingPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [transcriptQuery, setTranscriptQuery] = useState("");

  const transcript = useMemo(() => recording.transcript || [], [recording.transcript]);
  const filteredTranscript = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return transcript;
    return transcript.filter(cue => cue.text.toLowerCase().includes(q));
  }, [transcript, transcriptQuery]);

  const speechPct =
    typeof recording.speechActivityRatio === "number"
      ? Math.round(recording.speechActivityRatio * 100)
      : null;

  function jumpTo(timeSec: number) {
    const el = recording.hasVideo ? videoRef.current : audioRef.current;
    if (!el) return;
    try {
      el.currentTime = Math.max(0, timeSec);
      void el.play().catch(() => {});
    } catch {
      // Ignore seek errors before metadata finishes loading.
    }
  }

  if (recording.status === "expired") {
    return (
      <div className="testing-subpanel" role="status">
        <div className="testing-row-between">
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Warning size={15} aria-hidden="true" />
            Session Recording Expired (30-Day Retention)
          </strong>
          <span className="testing-chip">{RECORDING_MODE_LABELS[recording.mode]}</span>
        </div>
        <p className="testing-muted">
          This raw session recording ({formatClock(recording.durationSec)}, {formatBytes(recording.sizeBytes)}) was automatically deleted after 30 days.
        </p>
      </div>
    );
  }

  if (recording.locked) {
    return (
      <div className="testing-locked-card" aria-label="Locked full session recording">
        <div className="testing-row-between">
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <LockSimple size={15} aria-hidden="true" />
            Full Session Recording Locked Until Payment
          </strong>
          <span className="testing-chip is-warning">Full Video Unlocks on Payment</span>
        </div>

        <div className="testing-row">
          <span className="testing-chip is-info">
            {recording.hasVideo ? (
              <MonitorPlay size={13} aria-hidden="true" />
            ) : (
              <Microphone size={13} aria-hidden="true" />
            )}
            {RECORDING_MODE_LABELS[recording.mode]}
          </span>
          <span className="testing-chip testing-num">Length: {formatClock(recording.durationSec)}</span>
          <span className="testing-chip testing-num">{formatBytes(recording.sizeBytes)}</span>
          {recording.hasMicAudio && <span className="testing-chip is-success">Mic Audio Verified</span>}
          {speechPct !== null && (
            <span className={`testing-chip testing-num ${speechPct < 5 ? "is-warning" : "is-info"}`}>
              Speech Activity: {speechPct}%
            </span>
          )}
          {recording.hasSystemAudio && <span className="testing-chip">Tab / Game Audio</span>}
          <span className="testing-chip">{formatRetentionCountdown(recording.expiresAt)}</span>
        </div>

        <p className="testing-muted">
          {bountyLabel
            ? `Approve and pay ${bountyLabel} to unlock 100% playback and download of this session recording.`
            : "Approve and pay this report to unlock 100% playback and download of this session recording."}
        </p>

        {recording.chapters.length > 0 && (
          <div className="testing-stack-sm">
            <span className="testing-stat-label">Recorded Chapter Timeline ({recording.chapters.length})</span>
            <div className="testing-chapter-list">
              {recording.chapters.map(ch => (
                <span key={ch.id} className="testing-chip testing-num">
                  {formatClock(ch.timeSec)} · {ch.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const streamUrl = testingApi.recordingContentUrl(recording.id, false);
  const downloadUrl = testingApi.recordingContentUrl(recording.id, true);

  return (
    <div className="testing-subpanel testing-recording-player">
      <div className="testing-row-between">
        <div className="testing-row">
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {recording.hasVideo ? (
              <MonitorPlay size={16} aria-hidden="true" />
            ) : (
              <Microphone size={16} aria-hidden="true" />
            )}
            Full Session Recording
          </strong>
          <span className="testing-chip is-info">{RECORDING_MODE_LABELS[recording.mode]}</span>
          <span className="testing-chip testing-num">{formatClock(recording.durationSec)}</span>
          <span className="testing-chip testing-num">{formatBytes(recording.sizeBytes)}</span>
          {recording.hasMicAudio && <span className="testing-chip is-success">Mic Audio</span>}
          {speechPct !== null && (
            <span className={`testing-chip testing-num ${speechPct < 5 ? "is-warning" : "is-info"}`}>
              Speech: {speechPct}%
            </span>
          )}
          {recording.hasSystemAudio && <span className="testing-chip">Tab Audio</span>}
        </div>
        <a className="button subtle small" href={downloadUrl} rel="noopener noreferrer">
          <DownloadSimple size={14} aria-hidden="true" />
          Download
        </a>
      </div>

      {recording.hasVideo ? (
        <video
          ref={videoRef}
          className={compact ? "testing-session-video is-compact" : "testing-session-video"}
          controls
          playsInline
          preload="metadata"
          src={streamUrl}
          aria-label={`Session video recording ${recording.filename}`}
        />
      ) : (
        <audio
          ref={audioRef}
          className="testing-session-audio"
          controls
          preload="metadata"
          src={streamUrl}
          aria-label={`Session voice recording ${recording.filename}`}
        />
      )}

      {recording.chapters.length > 0 && (
        <div className="testing-stack-sm">
          <span className="testing-stat-label">Jump to Chapter</span>
          <div className="testing-chapter-list">
            {recording.chapters.map(ch => (
              <button
                key={ch.id}
                type="button"
                className="testing-chapter-btn"
                onClick={() => jumpTo(ch.timeSec)}
              >
                <Play size={11} weight="fill" aria-hidden="true" />
                <span className="testing-num">{formatClock(ch.timeSec)}</span>
                <span>{ch.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {transcript.length > 0 && (
        <div className="testing-stack-sm testing-transcript-box">
          <div className="testing-row-between">
            <span className="testing-stat-label">
              Searchable Transcript ({filteredTranscript.length}/{transcript.length})
            </span>
            <label className="testing-transcript-search">
              <MagnifyingGlass size={13} aria-hidden="true" />
              <input
                type="search"
                value={transcriptQuery}
                onChange={e => setTranscriptQuery(e.target.value)}
                placeholder="Search spoken words..."
                aria-label="Search recording transcript"
              />
            </label>
          </div>
          {filteredTranscript.length === 0 ? (
            <p className="testing-muted" style={{ fontSize: 12 }}>
              No transcript lines match &ldquo;{transcriptQuery}&rdquo;.
            </p>
          ) : (
            <div className="testing-transcript-list">
              {filteredTranscript.map((cue, idx) => (
                <button
                  key={`${cue.timeSec}-${idx}`}
                  type="button"
                  className="testing-transcript-cue"
                  onClick={() => jumpTo(cue.timeSec)}
                >
                  <span className="testing-chip testing-num">{formatClock(cue.timeSec)}</span>
                  <span>{cue.text}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="testing-muted" style={{ fontSize: 12 }}>
        {formatRetentionCountdown(recording.expiresAt)} · Download a copy if you need to keep it permanently.
      </p>
    </div>
  );
}
