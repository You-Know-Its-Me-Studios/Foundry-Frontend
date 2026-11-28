import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject
} from "react";
import { Pause, Play } from "@/components/icons";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import type { Anchor, Annotation } from "./api";
import { diffLines, diffSummary, type DiffRow } from "./textDiff";
import styles from "./WorkbenchMedia.module.css";

export type CompareMode = "side" | "wipe" | "onion";
const compareModes: { id: CompareMode; label: string }[] = [
  { id: "side", label: "Side by Side" },
  { id: "wipe", label: "Wipe" },
  { id: "onion", label: "Onion Skin" }
];

export function CompareModePicker({
  mode,
  setMode
}: {
  mode: CompareMode;
  setMode: (mode: CompareMode) => void;
}) {
  return (
    <div className={styles.segmented} role="group" aria-label="Comparison View">
      {compareModes.map(item => (
        <button
          key={item.id}
          type="button"
          aria-pressed={mode === item.id}
          onClick={() => setMode(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

type ComparedImage = {
  src: string;
  srcSet?: string;
  label: string;
};

/** Two iterations of an image in one frame: a draggable wipe line, or the earlier one faded over the later. */
export function ImageOverlayCompare({
  mode,
  before,
  after,
  title,
  failed
}: {
  mode: "wipe" | "onion";
  before: ComparedImage;
  after: ComparedImage;
  title: string;
  failed: () => void;
}) {
  const [position, setPosition] = useState(50),
    [opacity, setOpacity] = useState(50),
    frame = useRef<HTMLDivElement>(null),
    dragging = useRef(false);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box?.width) return;
    setPosition(
      Math.round(Math.max(0, Math.min(100, ((event.clientX - box.left) / box.width) * 100)))
    );
  };
  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    if (event.key === "ArrowLeft") setPosition(value => Math.max(0, value - step));
    else if (event.key === "ArrowRight") setPosition(value => Math.min(100, value + step));
    else if (event.key === "Home") setPosition(0);
    else if (event.key === "End") setPosition(100);
    else return;
    event.preventDefault();
  };
  return (
    <div className={styles.overlayWrap}>
      <div
        ref={frame}
        className={`${styles.overlay}${mode === "wipe" ? ` ${styles.wipe}` : ""}`}
        onPointerDown={
          mode === "wipe"
            ? event => {
                dragging.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                move(event);
              }
            : undefined
        }
        onPointerMove={mode === "wipe" ? event => dragging.current && move(event) : undefined}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <img
          className={styles.overlayBase}
          src={after.src}
          srcSet={after.srcSet}
          sizes="(max-width: 768px) 100vw, 75vw"
          crossOrigin={mediaCrossOrigin(after.src)}
          alt={`${title} · ${after.label}`}
          draggable={false}
          onError={failed}
        />
        <img
          className={styles.overlayTop}
          src={before.src}
          srcSet={before.srcSet}
          sizes="(max-width: 768px) 100vw, 75vw"
          crossOrigin={mediaCrossOrigin(before.src)}
          alt={`${title} · ${before.label}`}
          draggable={false}
          style={
            mode === "wipe"
              ? { clipPath: `inset(0 ${100 - position}% 0 0)` }
              : { opacity: opacity / 100 }
          }
          onError={failed}
        />
        {mode === "wipe" && (
          <>
            <span className={`${styles.overlayTag} ${styles.tagBefore}`}>{before.label}</span>
            <span className={`${styles.overlayTag} ${styles.tagAfter}`}>{after.label}</span>
            <div
              className={styles.wipeHandle}
              role="slider"
              tabIndex={0}
              aria-label="Wipe Position"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={position}
              aria-valuetext={`${position}% ${before.label}, ${100 - position}% ${after.label}`}
              style={{ left: `${position}%` }}
              onKeyDown={nudge}
            >
              <span aria-hidden="true" />
            </div>
          </>
        )}
      </div>
      {mode === "onion" && (
        <label className={styles.onionControl}>
          <span>{after.label}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={opacity}
            aria-label={`${before.label} Opacity`}
            aria-valuetext={`${before.label} at ${opacity}%`}
            onChange={event => setOpacity(Number(event.target.value))}
          />
          <span>{before.label}</span>
        </label>
      )}
    </div>
  );
}

/** Peaks for a waveform, read from the audio file in the browser. */
export function useWaveform(url: string | undefined, bars = 96) {
  const [peaks, setPeaks] = useState<number[]>();
  useEffect(() => {
    setPeaks(undefined);
    if (!url || typeof AudioContext === "undefined") return;
    const controller = new AbortController();
    let context: AudioContext | undefined;
    void (async () => {
      try {
        const response = await fetch(url, {
          credentials: mediaCrossOrigin(url) ? "include" : "omit",
          signal: controller.signal
        });
        if (!response.ok) return;
        context = new AudioContext();
        const audio = await context.decodeAudioData(await response.arrayBuffer());
        if (controller.signal.aborted) return;
        const samples = audio.getChannelData(0),
          size = Math.max(1, Math.floor(samples.length / bars)),
          levels: number[] = [];
        for (let bar = 0; bar < bars; bar++) {
          let peak = 0;
          for (
            let index = bar * size;
            index < Math.min(samples.length, (bar + 1) * size);
            index += 16
          )
            peak = Math.max(peak, Math.abs(samples[index]));
          levels.push(peak);
        }
        const loudest = Math.max(...levels, 0.0001);
        setPeaks(levels.map(level => level / loudest));
      } catch {
        // The player still works without a drawn waveform.
      } finally {
        void context?.close().catch(() => undefined);
      }
    })();
    return () => controller.abort();
  }, [url, bars]);
  return peaks;
}

export function Waveform({
  peaks,
  progress,
  label,
  marks = [],
  seek
}: {
  peaks?: number[];
  /** Played share of the file, 0 to 1. */
  progress: number;
  label: string;
  marks?: number[];
  seek?: (share: number) => void;
}) {
  const bars = peaks || Array.from({ length: 96 }, () => 0.08),
    width = bars.length * 8;
  return (
    <svg
      className={`${styles.waveform}${peaks ? "" : ` ${styles.waveformPending}`}`}
      viewBox={`0 0 ${width} 80`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      onClick={
        seek
          ? event => {
              const box = event.currentTarget.getBoundingClientRect();
              if (box.width) seek(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)));
            }
          : undefined
      }
    >
      {bars.map((peak, index) => {
        const height = 4 + peak * 68;
        return (
          <rect
            key={index}
            className={(index + 0.5) / bars.length <= progress ? styles.played : undefined}
            x={index * 8 + 2}
            y={(80 - height) / 2}
            width="4"
            height={height}
            rx="2"
          />
        );
      })}
      {marks.map((mark, index) => (
        <line
          key={index}
          className={styles.waveformMark}
          x1={mark * width}
          x2={mark * width}
          y1="0"
          y2="80"
        />
      ))}
      <line
        className={styles.waveformPlayhead}
        x1={progress * width}
        x2={progress * width}
        y1="0"
        y2="80"
      />
    </svg>
  );
}

export function formatSeconds(value: number) {
  const seconds = Math.max(0, Math.floor(value || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

type ComparedAudio = { url: string; label: string };

/** Two mixes on one transport: the toggle swaps which is heard without moving the playhead. */
/** One audio iteration: its waveform with observation marks, the browser's own player, and a way to pin an observation. */
export function AudioReview({
  url,
  title,
  marks,
  player,
  failed,
  observe
}: {
  url: string;
  title: string;
  /** Observation times in seconds. */
  marks: number[];
  player: RefObject<(HTMLVideoElement & HTMLAudioElement) | null>;
  failed: (message: string) => void;
  observe?: (seconds: number) => void;
}) {
  const peaks = useWaveform(url),
    [time, setTime] = useState(0),
    [duration, setDuration] = useState(0);
  return (
    <div className={styles.audioCompare}>
      <Waveform
        peaks={peaks}
        progress={duration ? Math.min(1, time / duration) : 0}
        label={`Waveform of ${title}`}
        marks={duration ? marks.filter(mark => mark <= duration).map(mark => mark / duration) : []}
        seek={share => {
          if (player.current && duration) player.current.currentTime = share * duration;
        }}
      />
      <audio
        ref={player}
        src={url}
        controls
        preload="metadata"
        onLoadedMetadata={event =>
          setDuration(
            Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0
          )
        }
        onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
        onError={() =>
          failed("Your browser cannot preview this audio file. You can download the original.")
        }
      />
      {observe && (
        <button
          type="button"
          className="alloy-secondary"
          onClick={() => observe(player.current?.currentTime || 0)}
        >
          Add an Observation at Current Time
        </button>
      )}
    </div>
  );
}

export function AudioCompare({
  earlier,
  selected,
  failed,
  observe,
  request
}: {
  earlier: ComparedAudio;
  selected: ComparedAudio;
  failed: (message: string) => void;
  observe?: (seconds: number) => void;
  /** A time to move both playheads to, such as a selected observation. */
  request?: { seconds: number; at: number };
}) {
  const first = useRef<HTMLAudioElement>(null),
    second = useRef<HTMLAudioElement>(null);
  const [heard, setHeard] = useState<"earlier" | "selected">("selected"),
    [playing, setPlaying] = useState(false),
    [time, setTime] = useState(0),
    [durations, setDurations] = useState({ earlier: 0, selected: 0 });
  const earlierPeaks = useWaveform(earlier.url),
    selectedPeaks = useWaveform(selected.url);
  const length = Math.max(durations.earlier, durations.selected);
  const players = () => [first.current, second.current].filter(Boolean) as HTMLAudioElement[];
  useEffect(() => {
    if (first.current) first.current.muted = heard !== "earlier";
    if (second.current) second.current.muted = heard !== "selected";
  }, [heard]);
  useEffect(() => {
    setPlaying(false);
    setTime(0);
  }, [earlier.url, selected.url]);
  function seek(seconds: number) {
    const target = Math.max(0, Math.min(length || 0, seconds));
    for (const player of players())
      player.currentTime = Math.min(target, player.duration || target);
    setTime(target);
  }
  const requested = useRef(request?.at);
  useEffect(() => {
    if (!request || requested.current === request.at || !length) return;
    requested.current = request.at;
    const target = Math.max(0, Math.min(length, request.seconds));
    for (const player of [first.current, second.current])
      if (player) player.currentTime = Math.min(target, player.duration || target);
    setTime(target);
  }, [request, length]);
  async function toggle() {
    if (playing) {
      for (const player of players()) player.pause();
      setPlaying(false);
      return;
    }
    try {
      const start = time >= length ? 0 : time;
      for (const player of players())
        player.currentTime = Math.min(start, player.duration || start);
      await Promise.all(players().map(player => player.play()));
      setPlaying(true);
    } catch {
      for (const player of players()) player.pause();
      failed("Playback could not start. Press play again.");
    }
  }
  /** The heard mix leads; the silent one is pulled back onto its playhead if it drifts. */
  function follow(leader: HTMLAudioElement | null, other: HTMLAudioElement | null) {
    if (!leader) return;
    setTime(leader.currentTime);
    if (other && !other.ended && Math.abs(other.currentTime - leader.currentTime) > 0.08)
      other.currentTime = Math.min(leader.currentTime, other.duration || leader.currentTime);
  }
  const audio = (which: "earlier" | "selected", source: ComparedAudio) => (
    <audio
      ref={which === "earlier" ? first : second}
      src={source.url}
      preload="auto"
      onLoadedMetadata={event => {
        const duration = event.currentTarget.duration;
        setDurations(current => ({
          ...current,
          [which]: Number.isFinite(duration) ? duration : 0
        }));
      }}
      onTimeUpdate={() =>
        heard === which &&
        follow(
          which === "earlier" ? first.current : second.current,
          which === "earlier" ? second.current : first.current
        )
      }
      onEnded={() => {
        if (players().every(player => player.ended || player.paused)) setPlaying(false);
      }}
      onError={() =>
        failed(`${source.label} could not be played in this browser. Download it instead.`)
      }
    />
  );
  const row = (which: "earlier" | "selected", source: ComparedAudio, peaks?: number[]) => (
    <div className={`${styles.audioCompareRow}${heard === which ? ` ${styles.heard}` : ""}`}>
      <button type="button" aria-pressed={heard === which} onClick={() => setHeard(which)}>
        <strong>{which === "earlier" ? "A" : "B"}</strong>
        <span>{source.label}</span>
      </button>
      <Waveform
        peaks={peaks}
        progress={length ? Math.min(1, time / length) : 0}
        label={`${source.label} Waveform`}
        seek={share => {
          setHeard(which);
          seek(share * length);
        }}
      />
    </div>
  );
  return (
    <div className={styles.audioCompare}>
      {audio("earlier", earlier)}
      {audio("selected", selected)}
      <div className={styles.audioTransport}>
        <button
          type="button"
          className={styles.audioPlay}
          aria-label={playing ? "Pause Both Iterations" : "Play Both Iterations"}
          onClick={() => void toggle()}
        >
          {playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}
        </button>
        <input
          type="range"
          min={0}
          max={length || 0}
          step={0.01}
          value={Math.min(time, length || 0)}
          aria-label="Playback Position"
          aria-valuetext={`${formatSeconds(time)} of ${formatSeconds(length)}`}
          onChange={event => seek(Number(event.target.value))}
        />
        <span className={styles.audioTime}>
          {formatSeconds(time)} / {formatSeconds(length)}
        </span>
      </div>
      {row("earlier", earlier, earlierPeaks)}
      {row("selected", selected, selectedPeaks)}
      <p className="alloy-muted" role="status">
        Hearing {heard === "earlier" ? earlier.label : selected.label}. Switch A and B at any
        moment; the playhead stays where it is.
      </p>
      {observe && (
        <button type="button" className="alloy-secondary" onClick={() => observe(time)}>
          Add an Observation at {formatSeconds(time)}
        </button>
      )}
    </div>
  );
}

export type CarriedObservation = {
  annotation: Annotation;
  fromVersion: number;
  startLine: number;
  endLine: number;
};

const toneClass: Record<DiffRow["kind"] | "blank", string> = {
  same: "",
  changed: styles.lineChanged,
  removed: styles.lineRemoved,
  added: styles.lineAdded,
  blank: styles.lineBlank
};

function DiffLine({
  number,
  text,
  tone,
  marker,
  selected,
  select,
  carried
}: {
  number?: number;
  text?: string;
  tone: DiffRow["kind"] | "blank";
  marker: string;
  selected?: boolean;
  select?: () => void;
  carried?: number;
}) {
  return (
    <div
      className={`${styles.diffLine} ${toneClass[tone]}${selected ? ` ${styles.selected}` : ""}`}
    >
      {number && select ? (
        <button
          type="button"
          aria-label={`Add an observation on line ${number}`}
          aria-pressed={!!selected}
          onClick={select}
        >
          {number}
        </button>
      ) : (
        <span className={styles.diffNumber}>{number || ""}</span>
      )}
      <span className={styles.diffMarker} aria-hidden="true">
        {marker}
      </span>
      <code>{text === undefined ? "" : text || " "}</code>
      {!!carried && (
        <span
          className={styles.diffCarried}
          title="An earlier observation still applies to this line"
        >
          {carried}
        </span>
      )}
    </div>
  );
}

/** Earlier and selected text side by side, with added, removed and changed lines marked. */
export function TextDiffView({
  kind,
  before,
  after,
  beforeLabel,
  afterLabel,
  selected,
  select,
  carried = []
}: {
  kind: "text" | "code";
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
  selected?: Anchor;
  select?: (anchor: Anchor) => void;
  carried?: CarriedObservation[];
}) {
  const rows = useMemo(() => diffLines(before, after), [before, after]),
    summary = diffSummary(rows),
    [changesOnly, setChangesOnly] = useState(false),
    diffHost = useRef<HTMLDivElement>(null),
    [manualLayout, setManualLayout] = useState<"side" | "unified" | null>(null),
    [narrowDiff, setNarrowDiff] = useState(
      () => typeof window !== "undefined" && window.innerWidth < 1280
    );
  useEffect(() => {
    const node = diffHost.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => setNarrowDiff(node.clientWidth > 0 && node.clientWidth < 1000);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  /* Page 8: side-by-side diffs at >=1000px review-pane width, unified below 1000px (manual override honored). */
  const unified = manualLayout ? manualLayout === "unified" : narrowDiff;
  const carriedOn = (line?: number) =>
    line ? carried.filter(item => line >= item.startLine && line <= item.endLine).length : 0;
  const isSelected = (line?: number) =>
    !!line &&
    !!selected &&
    (selected.kind === "code" || selected.kind === "text") &&
    selected.startLine === line;
  // With only changes shown, three unchanged lines stay around each change for context.
  const visible = useMemo(() => {
    if (!changesOnly) return rows.map((row, index) => ({ row, index }));
    const keep = new Set<number>();
    rows.forEach((row, index) => {
      if (row.kind === "same") return;
      for (let near = Math.max(0, index - 3); near <= Math.min(rows.length - 1, index + 3); near++)
        keep.add(near);
    });
    return rows.map((row, index) => ({ row, index })).filter(item => keep.has(item.index));
  }, [rows, changesOnly]);
  return (
    <div ref={diffHost} className={`${styles.textDiff}${kind === "text" ? ` ${styles.prose}` : ""}`}>
      <div className={styles.diffSummary}>
        <p role="status">
          {summary.added || summary.removed ? (
            <>
              <span className={styles.added}>
                +{summary.added} {summary.added === 1 ? "line" : "lines"}
              </span>{" "}
              <span className={styles.removed}>
                −{summary.removed} {summary.removed === 1 ? "line" : "lines"}
              </span>
            </>
          ) : (
            "These iterations have the same text."
          )}
        </p>
        {(summary.added > 0 || summary.removed > 0) && (
          <label className={styles.diffToggle}>
            <input
              type="checkbox"
              checked={changesOnly}
              onChange={event => setChangesOnly(event.target.checked)}
            />
            Show Only Changes
          </label>
        )}
        <div className={styles.diffLayout} role="group" aria-label="Comparison Layout">
          <button type="button" aria-pressed={!unified} onClick={() => setManualLayout("side")}>
            Side-by-Side
          </button>
          <button type="button" aria-pressed={unified} onClick={() => setManualLayout("unified")}>
            Unified
          </button>
        </div>
      </div>
      <div
        className={`${styles.diffRows}${unified ? ` ${styles.unified}` : ""}`}
        role="table"
        aria-label={`${beforeLabel} compared with ${afterLabel}`}
      >
        {visible.map(({ row, index }, position) => (
          <div
            key={index}
            role="row"
            className={`${styles.diffRow}${position > 0 && visible[position - 1].index !== index - 1 ? ` ${styles.afterGap}` : ""}`}
          >
            {unified ? (
              // One column: the earlier line, then the line it became.
              <div role="cell">
                {row.before && row.kind !== "same" && (
                  <DiffLine number={row.before} text={row.beforeText} tone="removed" marker="−" />
                )}
                {row.after && (
                  <DiffLine
                    number={row.after}
                    text={row.afterText}
                    tone={row.kind === "same" ? "same" : "added"}
                    marker={row.kind === "same" ? "" : "+"}
                    selected={isSelected(row.after)}
                    select={
                      select
                        ? () => select({ kind, startLine: row.after!, endLine: row.after! })
                        : undefined
                    }
                    carried={carriedOn(row.after)}
                  />
                )}
              </div>
            ) : (
              <>
                <div role="cell">
                  <DiffLine
                    number={row.before}
                    text={row.beforeText}
                    tone={row.before ? (row.kind === "added" ? "blank" : row.kind) : "blank"}
                    marker={row.kind === "removed" || row.kind === "changed" ? "−" : ""}
                  />
                </div>
                <div role="cell">
                  <DiffLine
                    number={row.after}
                    text={row.afterText}
                    tone={row.after ? (row.kind === "removed" ? "blank" : row.kind) : "blank"}
                    marker={row.kind === "added" || row.kind === "changed" ? "+" : ""}
                    selected={isSelected(row.after)}
                    select={
                      select && row.after
                        ? () => select({ kind, startLine: row.after!, endLine: row.after! })
                        : undefined
                    }
                    carried={carriedOn(row.after)}
                  />
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
