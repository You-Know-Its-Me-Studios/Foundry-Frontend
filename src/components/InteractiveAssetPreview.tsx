import { lazy, Suspense, useContext, useEffect, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  Cube,
  GridFour,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Pause,
  Play,
  Waveform
} from "@/components/icons";
import { usePublicApiBase } from "../app/publicPresentation";
import { AppContext } from "../app/state";
import type { MarketInteractivePreview } from "../domain/marketplace";
import { API_BASE } from "../services/api";
import { currentApplication } from "../services/application";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { InlineLoader } from "./loading/Loaders";
import "./InteractiveAssetPreview.css";

const InteractiveModelCanvas = lazy(() => import("./InteractiveModelCanvas"));

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5] as const;
const TILE_GRIDS = [1, 2, 3, 4] as const;

export function interactiveMediaUrl(apiBase: string, application: string, mediaId: string) {
  return `${apiBase}/media/${encodeURIComponent(mediaId)}/content?app=${encodeURIComponent(application)}`;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Downsamples PCM samples into normalized peak buckets (0..1) for waveform canvas rendering. */
export function computeWaveformPeaks(samples: Float32Array, buckets = 96): number[] {
  if (!samples.length || buckets <= 0) return [];
  const count = Math.min(buckets, samples.length);
  const stride = samples.length / count;
  const raw = new Array<number>(count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    const start = Math.floor(i * stride);
    const end = Math.max(start + 1, Math.floor((i + 1) * stride));
    let maxAmp = 0;
    for (let j = start; j < end && j < samples.length; j++) {
      const amp = Math.abs(samples[j]);
      if (amp > maxAmp) maxAmp = amp;
    }
    raw[i] = maxAmp;
    if (maxAmp > peak) peak = maxAmp;
  }
  if (peak <= 0) return raw.map(() => 0.08);
  return raw.map(value => Math.max(0.08, Math.min(1, value / peak)));
}

function clampInt(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(Number.isFinite(value) ? value : min)));
}

function AudioPreviewPlayer({
  url,
  item
}: {
  url: string;
  item: MarketInteractivePreview;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(Boolean(item.loop));
  const [rate, setRate] = useState<number>(1);
  const [volume, setVolume] = useState<number>(0.85);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setPlaying(false);
    setLoop(Boolean(item.loop));
    setRate(1);
    setCurrentTime(0);
    setDuration(0);
    setPeaks([]);
    setError("");
  }, [url, item.id, item.loop]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.loop = loop;
    el.playbackRate = rate;
    el.volume = volume;
  }, [loop, rate, volume]);

  // Decode waveform peaks only for clips up to 10 minutes to prevent compressed-audio PCM OOM.
  useEffect(() => {
    if (!(duration > 0 && duration <= 600)) return;
    const AudioCtx =
      typeof window !== "undefined"
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) return;
    const abort = new AbortController();
    let ctx: AudioContext | undefined;
    void (async () => {
      try {
        const res = await fetch(url, {
          credentials: mediaCrossOrigin(url) ? "include" : "omit",
          signal: abort.signal
        });
        if (!res.ok) return;
        const bytes = await res.arrayBuffer();
        if (abort.signal.aborted) return;
        ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(bytes);
        if (abort.signal.aborted) return;
        setPeaks(computeWaveformPeaks(decoded.getChannelData(0), 104));
      } catch {
        // Fallback scrubber remains fully usable if Web Audio decode is unsupported.
      } finally {
        if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
      }
    })();
    return () => {
      abort.abort();
      if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
    };
  }, [url, duration]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !peaks.length) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const width = canvas.width;
    const height = canvas.height;
    context.clearRect(0, 0, width, height);
    const ratio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barGap = 2;
    const barWidth = Math.max(2, width / peaks.length - barGap);
    const styles = getComputedStyle(canvas);
    const activeColor = styles.getPropertyValue("--accent").trim() || "#6366f1";
    const idleColor = styles.getPropertyValue("--border").trim() || "#94a3b8";

    peaks.forEach((amp, index) => {
      const barHeight = Math.max(6, amp * (height - 14));
      const x = index * (barWidth + barGap);
      const y = (height - barHeight) / 2;
      context.fillStyle = index / peaks.length <= ratio ? activeColor : idleColor;
      context.fillRect(x, y, barWidth, barHeight);
    });
  }, [peaks, currentTime, duration]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    setError("");
    if (el.paused) {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setError("This audio clip could not start playing in your browser.");
      }
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const seekTo = (nextSeconds: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(nextSeconds)) return;
    el.currentTime = Math.max(0, Math.min(duration || 0, nextSeconds));
    setCurrentTime(el.currentTime);
  };

  return (
    <div className="interactive-audio-panel">
      <audio
        ref={audioRef}
        src={url}
        crossOrigin={mediaCrossOrigin(url)}
        preload="metadata"
        onLoadedMetadata={event => setDuration(event.currentTarget.duration || 0)}
        onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime || 0)}
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onError={() => setError("This browser cannot decode this audio preview format.")}
      />

      {peaks.length > 0 && (
        <canvas
          ref={canvasRef}
          className="interactive-audio-wave"
          width={640}
          height={92}
          role="img"
          aria-label={`Audio waveform for ${item.title}. Click anywhere to seek.`}
          onClick={event => {
            if (!duration) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
            seekTo(ratio * duration);
          }}
        />
      )}

      <div className="interactive-audio-scrubber">
        <button
          type="button"
          className="button small"
          aria-label={playing ? `Pause ${item.title}` : `Play ${item.title}`}
          onClick={() => void togglePlay()}
        >
          {playing ? <Pause size={16} weight="fill" /> : <Play size={16} weight="fill" />}
          {playing ? "Pause" : "Play"}
        </button>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.05}
          value={Math.min(currentTime, duration || 1)}
          aria-label={`Seek ${item.title}`}
          disabled={!duration}
          onChange={event => seekTo(Number(event.target.value))}
        />
        <span className="interactive-audio-time" role="status">
          {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
        </span>
      </div>

      <div className="interactive-preview-toolbar">
        <button
          type="button"
          className="button subtle small"
          aria-pressed={loop}
          onClick={() => setLoop(value => !value)}
        >
          <ArrowsClockwise size={15} />
          {loop ? "Loop: On" : "Loop: Off"}
        </button>
        <div className="interactive-preview-pill-group" role="group" aria-label="Playback Speed">
          {PLAYBACK_RATES.map(speed => (
            <button
              key={speed}
              type="button"
              aria-pressed={rate === speed}
              onClick={() => setRate(speed)}
            >
              {speed}x
            </button>
          ))}
        </div>
        <label className="interactive-audio-volume">
          <span>Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-label="Audio Volume"
            onChange={event => setVolume(Number(event.target.value))}
          />
        </label>
      </div>

      {error && (
        <p className="interactive-preview-meta" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function TexturePreviewInspector({
  url,
  item
}: {
  url: string;
  item: MarketInteractivePreview;
}) {
  const [mode, setMode] = useState<"tile" | "sprite">(item.tileMode || "tile");
  const [grid, setGrid] = useState<(typeof TILE_GRIDS)[number]>(2);
  const [pixelated, setPixelated] = useState(Boolean(item.pixelated));
  const [backdrop, setBackdrop] = useState<"checker" | "dark" | "light">("checker");
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  // Sprite sheet playback state
  const [cols, setCols] = useState(clampInt(item.spriteCols ?? 4, 1, 64));
  const [rows, setRows] = useState(clampInt(item.spriteRows ?? 1, 1, 64));
  const [fps, setFps] = useState(clampInt(item.spriteFps ?? 10, 1, 60));
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(2);
  const [image, setImage] = useState<HTMLImageElement>();
  const [error, setError] = useState("");
  const [viewportTick, setViewportTick] = useState(0);
  const spriteCanvasRef = useRef<HTMLCanvasElement>(null);
  const tileCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setViewportTick(v => v + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setMode(item.tileMode || "tile");
    setPixelated(Boolean(item.pixelated));
    setCols(clampInt(item.spriteCols ?? 4, 1, 64));
    setRows(clampInt(item.spriteRows ?? 1, 1, 64));
    setFps(clampInt(item.spriteFps ?? 10, 1, 60));
    setOffset({ x: 0, y: 0 });
    setFrame(0);
    setPlaying(false);
    setError("");
    setImage(undefined);

    const img = new Image();
    const origin = mediaCrossOrigin(url);
    if (origin) img.crossOrigin = origin;
    img.onload = () => setImage(img);
    img.onerror = () => setError("This texture image could not be loaded.");
    img.src = url;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [url, item.id, item.tileMode, item.pixelated, item.spriteCols, item.spriteRows, item.spriteFps]);

  const totalFrames = Math.max(1, cols * rows);
  useEffect(() => {
    if (frame >= totalFrames) setFrame(0);
  }, [frame, totalFrames]);

  useEffect(() => {
    if (mode !== "sprite" || !playing || totalFrames < 2) return;
    let handle = 0;
    let last = performance.now();
    const interval = 1000 / fps;
    const tick = (now: number) => {
      if (now - last >= interval) {
        const steps = Math.floor((now - last) / interval);
        last += steps * interval;
        setFrame(current => (current + steps) % totalFrames);
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [mode, playing, fps, totalFrames]);

  useEffect(() => {
    if (
      mode !== "tile" ||
      !image ||
      !(image.naturalWidth > 0 && image.naturalHeight > 0) ||
      !tileCanvasRef.current
    )
      return;
    const canvas = tileCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 360;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.imageSmoothingEnabled = !pixelated;
    ctx.clearRect(0, 0, width, height);
    // Preserve natural texture aspect ratio while repeating at `grid` tiles vertically.
    const tileH = Math.max(1, height / grid);
    const tileW = Math.max(1, tileH * (image.naturalWidth / image.naturalHeight));
    const shiftX = ((offset.x % tileW) + tileW) % tileW;
    const shiftY = ((offset.y % tileH) + tileH) % tileH;
    for (let x = shiftX - tileW; x < width + tileW; x += tileW) {
      for (let y = shiftY - tileH; y < height + tileH; y += tileH) {
        ctx.drawImage(image, x, y, tileW, tileH);
      }
    }
  }, [mode, image, grid, offset, pixelated, viewportTick]);

  useEffect(() => {
    if (
      mode !== "sprite" ||
      !image ||
      !(image.naturalWidth > 0 && image.naturalHeight > 0) ||
      !spriteCanvasRef.current
    )
      return;
    const canvas = spriteCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cellW = image.naturalWidth / cols;
    const cellH = image.naturalHeight / rows;
    const active = Math.min(frame, totalFrames - 1);
    const sx = (active % cols) * cellW;
    const sy = Math.floor(active / cols) * cellH;
    canvas.width = Math.max(1, Math.round(cellW));
    canvas.height = Math.max(1, Math.round(cellH));
    ctx.imageSmoothingEnabled = !pixelated;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, sx, sy, cellW, cellH, 0, 0, canvas.width, canvas.height);
  }, [mode, image, cols, rows, frame, totalFrames, pixelated]);

  const stepFrame = (delta: number) => {
    setPlaying(false);
    setFrame(current => (current + delta + totalFrames) % totalFrames);
  };

  if (error) {
    return (
      <div className="interactive-audio-panel" role="alert">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <>
      <div className="interactive-preview-toolbar">
        <div className="interactive-preview-pill-group" role="group" aria-label="Inspector Mode">
          <button
            type="button"
            aria-pressed={mode === "tile"}
            onClick={() => setMode("tile")}
          >
            Seamless Tiling
          </button>
          <button
            type="button"
            aria-pressed={mode === "sprite"}
            onClick={() => setMode("sprite")}
          >
            Sprite Sheet
          </button>
        </div>

        {mode === "tile" && (
          <>
            <div className="interactive-preview-pill-group" role="group" aria-label="Tile Grid">
              {TILE_GRIDS.map(size => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={grid === size}
                  onClick={() => setGrid(size)}
                >
                  {size}×{size}
                </button>
              ))}
            </div>
            {(offset.x !== 0 || offset.y !== 0) && (
              <button
                type="button"
                className="button subtle small"
                onClick={() => setOffset({ x: 0, y: 0 })}
              >
                <ArrowCounterClockwise size={15} />
                Reset Seam Offset
              </button>
            )}
          </>
        )}

        <button
          type="button"
          className="button subtle small"
          aria-pressed={pixelated}
          onClick={() => setPixelated(value => !value)}
        >
          {pixelated ? "Pixel Art: Crisp" : "Filtering: Smooth"}
        </button>

        <div className="interactive-preview-pill-group" role="group" aria-label="Backdrop">
          {(["checker", "dark", "light"] as const).map(bg => (
            <button
              key={bg}
              type="button"
              aria-pressed={backdrop === bg}
              onClick={() => setBackdrop(bg)}
            >
              {bg === "checker" ? "Alpha" : bg === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`interactive-texture-viewport is-bg-${backdrop}${mode === "tile" ? " is-draggable" : " is-sprite-stage"}`}
        onPointerDown={event => {
          if (mode !== "tile") return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = {
            startX: event.clientX,
            startY: event.clientY,
            origX: offset.x,
            origY: offset.y
          };
        }}
        onPointerMove={event => {
          if (!dragRef.current || mode !== "tile") return;
          setOffset({
            x: dragRef.current.origX + (event.clientX - dragRef.current.startX),
            y: dragRef.current.origY + (event.clientY - dragRef.current.startY)
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        {mode === "tile" ? (
          image ? (
            <canvas
              ref={tileCanvasRef}
              className={`interactive-texture-tile-surface${pixelated ? " is-pixelated" : ""}`}
              role="img"
              aria-label={`${item.title} tiled ${grid} by ${grid}. Drag to pan seam alignment.`}
            />
          ) : (
            <InlineLoader status label="Loading texture…" />
          )
        ) : image ? (
          <canvas
            ref={spriteCanvasRef}
            className={`interactive-sprite-canvas${pixelated ? " is-pixelated" : ""}`}
            style={{
              width: `${140 * zoom}px`,
              maxWidth: zoom > 1 ? "none" : "100%",
              maxHeight: zoom > 1 ? "none" : "100%",
              height: "auto"
            }}
            role="img"
            aria-label={`${item.title} sprite frame ${frame + 1} of ${totalFrames}`}
          />
        ) : (
          <InlineLoader status label="Loading texture…" />
        )}
      </div>

      {mode === "sprite" && (
        <div className="interactive-preview-toolbar">
          <button
            type="button"
            className="button subtle small"
            aria-label="Previous Frame"
            disabled={totalFrames < 2}
            onClick={() => stepFrame(-1)}
          >
            <CaretLeft size={16} />
          </button>
          <button
            type="button"
            className="button small"
            disabled={totalFrames < 2}
            onClick={() => setPlaying(value => !value)}
          >
            {playing ? <Pause size={15} weight="fill" /> : <Play size={15} weight="fill" />}
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className="button subtle small"
            aria-label="Next Frame"
            disabled={totalFrames < 2}
            onClick={() => stepFrame(1)}
          >
            <CaretRight size={16} />
          </button>
          <button
            type="button"
            className="button subtle small"
            aria-label="Zoom Out"
            disabled={zoom <= 1}
            onClick={() => setZoom(z => Math.max(1, z - 1))}
          >
            <MagnifyingGlassMinus size={15} />
          </button>
          <button
            type="button"
            className="button subtle small"
            aria-label="Zoom In"
            disabled={zoom >= 4}
            onClick={() => setZoom(z => Math.min(4, z + 1))}
          >
            <MagnifyingGlassPlus size={15} />
          </button>
          <div className="interactive-sprite-fields">
            <label className="interactive-sprite-field">
              <span>Cols</span>
              <input
                type="number"
                min={1}
                max={64}
                value={cols}
                onChange={e => setCols(clampInt(Number(e.target.value), 1, 64))}
              />
            </label>
            <label className="interactive-sprite-field">
              <span>Rows</span>
              <input
                type="number"
                min={1}
                max={64}
                value={rows}
                onChange={e => setRows(clampInt(Number(e.target.value), 1, 64))}
              />
            </label>
            <label className="interactive-sprite-field">
              <span>FPS</span>
              <input
                type="number"
                min={1}
                max={60}
                value={fps}
                onChange={e => setFps(clampInt(Number(e.target.value), 1, 60))}
              />
            </label>
          </div>
        </div>
      )}

      <p className="interactive-preview-meta" role="status">
        {image
          ? mode === "tile"
            ? `${image.naturalWidth} × ${image.naturalHeight} px · Drag inside the preview to check seamless edges`
            : `Frame ${Math.min(frame, totalFrames - 1) + 1} of ${totalFrames} · ${Math.round(image.naturalWidth / cols)} × ${Math.round(image.naturalHeight / rows)} px per frame`
          : "Loading texture dimensions…"}
      </p>
    </>
  );
}

function kindIcon(kind: MarketInteractivePreview["kind"]) {
  if (kind === "model") return <Cube size={16} aria-hidden="true" />;
  if (kind === "audio") return <Waveform size={16} aria-hidden="true" />;
  return <GridFour size={16} aria-hidden="true" />;
}

function kindName(kind: MarketInteractivePreview["kind"]) {
  if (kind === "model") return "3D Model";
  if (kind === "audio") return "Audio";
  return "Texture / Sprite";
}

export function InteractiveAssetPreview({
  items
}: {
  items: MarketInteractivePreview[];
}) {
  const app = useContext(AppContext);
  const apiBase = usePublicApiBase() || API_BASE;
  const application = app?.application || currentApplication();
  const [selectedId, setSelectedId] = useState(items[0]?.id || "");

  const active = items.find(item => item.id === selectedId) || items[0];
  if (!active) return null;

  const url = interactiveMediaUrl(apiBase, application, active.mediaId);

  return (
    <section
      className="interactive-preview-shell"
      aria-labelledby="try-in-browser-heading"
    >
      <div className="interactive-preview-header">
        <h2 id="try-in-browser-heading" className="interactive-preview-title">
          {kindIcon(active.kind)}
          Try in Browser · {active.title}
        </h2>
        <span className="interactive-preview-meta">
          {kindName(active.kind)} · Inspected preview
        </span>
      </div>

      {items.length > 1 && (
        <div
          className="interactive-preview-tabs"
          role="tablist"
          aria-label="Interactive Asset Previews"
        >
          {items.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className="interactive-preview-tab"
              aria-selected={item.id === active.id}
              onClick={() => setSelectedId(item.id)}
            >
              {kindIcon(item.kind)}
              <span>{item.title}</span>
            </button>
          ))}
        </div>
      )}

      {active.kind === "model" && (
        <Suspense fallback={<InlineLoader status label="Loading 3D Viewer…" />}>
          <InteractiveModelCanvas key={active.id} url={url} title={active.title} />
        </Suspense>
      )}
      {active.kind === "audio" && <AudioPreviewPlayer key={active.id} url={url} item={active} />}
      {active.kind === "texture" && (
        <TexturePreviewInspector key={active.id} url={url} item={active} />
      )}
    </section>
  );
}
