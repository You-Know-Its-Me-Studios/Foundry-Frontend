import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent
} from "react";
import { Minus, Plus } from "@phosphor-icons/react";
import { Modal } from "./ui";
import { InlineLoader } from "./loading/Loaders";
import "./profile-photo.css";

export const PROFILE_PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const PROFILE_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
/** Square edge of the saved crop. Avatars render it inside their own circle. */
const OUTPUT_SIZE = 512,
  MIN_ZOOM = 1,
  MAX_ZOOM = 4,
  ZOOM_STEP = 0.25;
/** The circular guide's diameter as a share of the square crop stage. */
const GUIDE_RATIO = 0.8;

export function profilePhotoProblem(file: File) {
  if (!PROFILE_PHOTO_TYPES.includes(file.type.toLowerCase()))
    return "Choose a PNG, JPEG, WebP, or GIF image.";
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return "Choose an image that is 10 MB or smaller.";
  return undefined;
}

type Source = { file: File; url: string; image: HTMLImageElement; width: number; height: number };
/** `x` and `y` are the crop center in source pixels; the crop edge is `min(width, height) / zoom`. */
type Crop = { zoom: number; x: number; y: number };

/** Keep the circle fully covered: zoom never drops below a cover fit and the crop never leaves the image. */
function clampCrop(crop: Crop, width: number, height: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, crop.zoom)),
    half = Math.min(width, height) / zoom / 2;
  return {
    zoom,
    x: Math.min(width - half, Math.max(half, crop.x)),
    y: Math.min(height - half, Math.max(half, crop.y))
  };
}

async function renderCrop(source: Source, crop: Crop) {
  const side = Math.min(source.width, source.height) / crop.zoom,
    canvas = document.createElement("canvas");
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  const context = canvas.getContext("2d");
  if (!context)
    throw new Error("Your browser could not prepare this photo. Try a different browser.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    source.image,
    crop.x - side / 2,
    crop.y - side / 2,
    side,
    side,
    0,
    0,
    OUTPUT_SIZE,
    OUTPUT_SIZE
  );
  // JPEG sources have no transparency to keep; other formats save as PNG so transparent areas survive.
  const jpeg = source.file.type.toLowerCase() === "image/jpeg",
    type = jpeg ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error("Your photo could not be prepared. Try again.");
  return new File([blob], `profile-photo.${jpeg ? "jpg" : "png"}`, { type });
}

export function ProfilePhotoEditor({
  onSave,
  onClose
}: {
  onSave: (file: File) => Promise<unknown>;
  onClose: () => void;
}) {
  const [source, setSource] = useState<Source>(),
    [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const [problem, setProblem] = useState<string>(),
    [saving, setSaving] = useState(false),
    [stageSize, setStageSize] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    stage = useRef<HTMLDivElement>(null),
    loads = useRef(0),
    alive = useRef(true);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const id = useId(),
    hintId = `${id}-hint`,
    zoomId = `${id}-zoom`,
    problemId = `${id}-problem`;
  const guide = stageSize * GUIDE_RATIO;

  useEffect(() => {
    alive.current = true;
    const pendingLoads = loads;
    return () => {
      alive.current = false;
      pendingLoads.current++;
    };
  }, []);
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source.url);
    },
    [source]
  );
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    setStageSize(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setStageSize(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [source]);

  const update = (change: (current: Crop) => Crop) => {
    if (source) setCrop(current => clampCrop(change(current), source.width, source.height));
  };
  /** Move the image by screen pixels; the crop center moves the opposite way in source pixels. */
  const pan = (dx: number, dy: number) => {
    if (!source || !guide) return;
    const fit = Math.min(source.width, source.height);
    update(current => {
      const scale = (guide * current.zoom) / fit;
      return { ...current, x: current.x - dx / scale, y: current.y - dy / scale };
    });
  };
  const zoomTo = (zoom: number) => update(current => ({ ...current, zoom }));

  // Wheel zoom needs a non-passive listener so the page does not scroll underneath the editor.
  useEffect(() => {
    const element = stage.current;
    if (!element || !source) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (!saving)
        setCrop(current =>
          clampCrop(
            { ...current, zoom: current.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08) },
            source.width,
            source.height
          )
        );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [source, saving]);

  const choose = (file?: File) => {
    if (!file) return;
    const issue = profilePhotoProblem(file);
    if (issue) {
      setProblem(issue);
      return;
    }
    setProblem(undefined);
    const load = ++loads.current,
      url = URL.createObjectURL(file),
      image = new Image();
    image.onload = () => {
      if (load !== loads.current) {
        URL.revokeObjectURL(url);
        return;
      }
      const width = image.naturalWidth,
        height = image.naturalHeight;
      if (!width || !height) {
        URL.revokeObjectURL(url);
        setProblem("This image could not be opened. Choose a different file.");
        return;
      }
      setSource({ file, url, image, width, height });
      setCrop({ zoom: 1, x: width / 2, y: height / 2 });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (load === loads.current)
        setProblem("This image could not be opened. Choose a different file.");
    };
    image.src = url;
  };

  const save = async () => {
    if (!source || saving) return;
    setSaving(true);
    setProblem(undefined);
    try {
      await onSave(await renderCrop(source, crop));
    } catch (cause) {
      if (alive.current)
        setProblem(
          cause instanceof Error && cause.message
            ? cause.message
            : "Your photo could not be saved. Try again."
        );
    } finally {
      if (alive.current) setSaving(false);
    }
  };

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!source || saving || drag.current || (event.pointerType === "mouse" && event.button !== 0))
      return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    pan(event.clientX - active.x, event.clientY - active.y);
    drag.current = { ...active, x: event.clientX, y: event.clientY };
  };
  const pointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!source || saving) return;
    const step = event.shiftKey ? 40 : 10;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step]
    };
    if (moves[event.key]) pan(...moves[event.key]);
    else if (event.key === "+" || event.key === "=") zoomTo(crop.zoom + ZOOM_STEP);
    else if (event.key === "-" || event.key === "_") zoomTo(crop.zoom - ZOOM_STEP);
    else return;
    event.preventDefault();
  };

  const fit = source ? Math.min(source.width, source.height) : 1,
    scale = (guide * crop.zoom) / fit;
  const percent = Math.round(crop.zoom * 100);
  return (
    <Modal
      title="Profile Photo"
      onClose={onClose}
      dismissible={!saving}
      className="profile-photo-dialog"
      portal
    >
      <div className="profile-photo-editor">
        <input
          ref={input}
          type="file"
          hidden
          accept={PROFILE_PHOTO_TYPES.join(",")}
          disabled={saving}
          onChange={event => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {source ? (
          <>
            <div
              ref={stage}
              className={`profile-photo-stage${saving ? " is-saving" : ""}`}
              tabIndex={0}
              role="group"
              aria-roledescription="Photo crop area"
              aria-label="Photo Position"
              aria-describedby={hintId}
              onPointerDown={pointerDown}
              onPointerMove={pointerMove}
              onPointerUp={pointerEnd}
              onPointerCancel={pointerEnd}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
              onKeyDown={keyDown}
            >
              {stageSize > 0 && (
                <img
                  className="profile-photo-source"
                  src={source.url}
                  alt=""
                  draggable={false}
                  style={{
                    width: source.width * scale,
                    height: source.height * scale,
                    transform: `translate(${stageSize / 2 - crop.x * scale}px, ${stageSize / 2 - crop.y * scale}px)`
                  }}
                />
              )}
              <div className="profile-photo-guide" aria-hidden="true" />
            </div>
            <p id={hintId} className="profile-photo-hint">
              Drag the photo or use the arrow keys to position it inside the circle.
            </p>
            <div className="profile-photo-zoom">
              <label htmlFor={zoomId}>Zoom</label>
              <button
                type="button"
                className="icon-button"
                aria-label="Zoom Out"
                disabled={saving || crop.zoom <= MIN_ZOOM}
                onClick={() => zoomTo(crop.zoom - ZOOM_STEP)}
              >
                <Minus size={18} />
              </button>
              <input
                id={zoomId}
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={crop.zoom}
                disabled={saving}
                aria-valuetext={`${percent}%`}
                onChange={event => zoomTo(Number(event.target.value))}
              />
              <button
                type="button"
                className="icon-button"
                aria-label="Zoom In"
                disabled={saving || crop.zoom >= MAX_ZOOM}
                onClick={() => zoomTo(crop.zoom + ZOOM_STEP)}
              >
                <Plus size={18} />
              </button>
            </div>
            <button
              type="button"
              className="text-link profile-photo-replace"
              disabled={saving}
              onClick={() => input.current?.click()}
            >
              Choose a Different Image
            </button>
          </>
        ) : (
          <div className="profile-photo-empty">
            <div className="profile-photo-empty-guide" aria-hidden="true" />
            <button
              type="button"
              className="button"
              aria-describedby={problem ? problemId : undefined}
              onClick={() => input.current?.click()}
            >
              Choose Image
            </button>
          </div>
        )}
        {problem && (
          <p id={problemId} className="field-error" role="alert">
            {problem}
          </p>
        )}
        <div className="actions end">
          <button type="button" className="button subtle" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="button"
            disabled={!source || saving || !stageSize}
            onClick={() => {
              void save();
            }}
          >
            {saving ? <InlineLoader label="Saving…" /> : "Save Photo"}
          </button>
        </div>
        {saving && (
          <p className="sr-only" role="status">
            Saving your profile photo…
          </p>
        )}
      </div>
    </Modal>
  );
}
