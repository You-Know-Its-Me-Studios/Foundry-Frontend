import { useEffect, useRef, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Pause,
  Play
} from "@phosphor-icons/react";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import type { SpriteSheet } from "./api";
import styles from "./WorkbenchMedia.module.css";

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, Number.isFinite(value) ? value : low));

/** How many frames a sheet holds: the stated count, or every cell of the grid. */
export const frameCount = (sheet: SpriteSheet) =>
  clamp(sheet.frames || sheet.columns * sheet.rows, 1, sheet.columns * sheet.rows);

/** Where one frame sits in the image, reading left to right, then top to bottom. */
export function frameRect(sheet: SpriteSheet, frame: number, width: number, height: number) {
  const cellWidth = width / sheet.columns,
    cellHeight = height / sheet.rows;
  return {
    x: (frame % sheet.columns) * cellWidth,
    y: Math.floor(frame / sheet.columns) * cellHeight,
    width: cellWidth,
    height: cellHeight
  };
}

function GridField({
  label,
  value,
  min,
  max,
  change
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  change: (value: number) => void;
}) {
  return (
    <label className={styles.spriteField}>
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={event => change(clamp(Math.round(Number(event.target.value)), min, max))}
      />
    </label>
  );
}

/** Steps through a spritesheet in the browser. The grid starts from what the author set and can be adjusted here. */
export default function SpriteStepper({
  src,
  title,
  sheet: saved,
  failed
}: {
  src: string;
  title: string;
  sheet?: SpriteSheet;
  failed: () => void;
}) {
  const [sheet, setSheet] = useState<SpriteSheet>(saved || { columns: 4, rows: 1, fps: 12 }),
    [frame, setFrame] = useState(0),
    [playing, setPlaying] = useState(false),
    [image, setImage] = useState<HTMLImageElement>(),
    // Pixel art can be enlarged past the default 480px; nearest-neighbour scaling keeps it sharp.
    [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLCanvasElement>(null),
    reportFailure = useRef(failed);
  reportFailure.current = failed;
  const total = frameCount(sheet);
  useEffect(() => {
    setImage(undefined);
    const element = new Image(),
      origin = mediaCrossOrigin(src);
    if (origin) element.crossOrigin = origin;
    element.onload = () => setImage(element);
    element.onerror = () => reportFailure.current();
    element.src = src;
    return () => {
      element.onload = null;
      element.onerror = null;
    };
  }, [src]);
  useEffect(() => {
    if (frame >= total) setFrame(0);
  }, [frame, total]);
  useEffect(() => {
    const target = canvas.current,
      context = target?.getContext("2d");
    if (!target || !context || !image) return;
    const rect = frameRect(
      sheet,
      Math.min(frame, total - 1),
      image.naturalWidth,
      image.naturalHeight
    );
    target.width = Math.max(1, Math.round(rect.width));
    target.height = Math.max(1, Math.round(rect.height));
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, target.width, target.height);
    context.drawImage(
      image,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      target.width,
      target.height
    );
  }, [image, sheet, frame, total]);
  useEffect(() => {
    if (!playing || total < 2) return;
    let handle = 0,
      last = performance.now();
    const interval = 1000 / sheet.fps;
    const tick = (now: number) => {
      if (now - last >= interval) {
        const steps = Math.floor((now - last) / interval);
        last += steps * interval;
        setFrame(current => (current + steps) % total);
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing, sheet.fps, total]);
  const step = (change: number) => {
    setPlaying(false);
    setFrame(current => (current + change + total) % total);
  };
  return (
    <div className={styles.spriteStepper}>
      <div className={styles.spriteStage}>
        {image ? (
          <canvas
            ref={canvas}
            style={{
              width: `min(100%, ${480 * zoom}px)`,
              maxHeight: zoom > 1 ? "none" : undefined
            }}
            role="img"
            aria-label={`${title} · Frame ${frame + 1} of ${total}`}
          />
        ) : (
          <p className="alloy-muted">Loading Spritesheet…</p>
        )}
      </div>
      <div className={styles.spriteTransport}>
        <button
          type="button"
          className="alloy-icon"
          aria-label="Previous Frame"
          disabled={total < 2}
          onClick={() => step(-1)}
        >
          <CaretLeft size={18} />
        </button>
        <button
          type="button"
          className={styles.audioPlay}
          aria-label={playing ? "Pause Animation" : "Play Animation"}
          disabled={total < 2}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}
        </button>
        <button
          type="button"
          className="alloy-icon"
          aria-label="Next Frame"
          disabled={total < 2}
          onClick={() => step(1)}
        >
          <CaretRight size={18} />
        </button>
        <input
          type="range"
          min={0}
          max={total - 1}
          value={Math.min(frame, total - 1)}
          disabled={total < 2}
          aria-label="Frame"
          aria-valuetext={`Frame ${frame + 1} of ${total}`}
          onChange={event => {
            setPlaying(false);
            setFrame(Number(event.target.value));
          }}
        />
        <span className={styles.audioTime} role="status">
          Frame {Math.min(frame, total - 1) + 1} of {total}
        </span>
        <span className={styles.spriteZoom}>
          <button
            type="button"
            className="alloy-icon"
            aria-label="Zoom Out"
            disabled={zoom <= 1}
            onClick={() => setZoom(Math.max(1, zoom - 1))}
          >
            <MagnifyingGlassMinus size={18} />
          </button>
          <button
            type="button"
            className="alloy-icon"
            aria-label="Zoom In"
            disabled={zoom >= 4}
            onClick={() => setZoom(Math.min(4, zoom + 1))}
          >
            <MagnifyingGlassPlus size={18} />
          </button>
        </span>
      </div>
      {/* A saved grid needs no setup, so its settings stay folded behind a summary. */}
      <details className={styles.spriteSettings} open={!saved}>
        <summary>
          Grid: {sheet.columns}×{sheet.rows} · {sheet.fps} fps
        </summary>
        <div className={styles.spriteGrid}>
          <GridField
            label="Columns"
            value={sheet.columns}
            min={1}
            max={64}
            change={columns => setSheet({ ...sheet, columns, frames: undefined })}
          />
          <GridField
            label="Rows"
            value={sheet.rows}
            min={1}
            max={64}
            change={rows => setSheet({ ...sheet, rows, frames: undefined })}
          />
          <GridField
            label="Frames"
            value={total}
            min={1}
            max={sheet.columns * sheet.rows}
            change={frames => setSheet({ ...sheet, frames })}
          />
          <GridField
            label="Frames per Second"
            value={sheet.fps}
            min={1}
            max={60}
            change={fps => setSheet({ ...sheet, fps })}
          />
        </div>
      </details>
      {image && (
        <p className="alloy-muted">
          Each frame is {Math.round(image.naturalWidth / sheet.columns)} ×{" "}
          {Math.round(image.naturalHeight / sheet.rows)} px. Changes here are only for your view.
        </p>
      )}
    </div>
  );
}
