import { useContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowSquareOut, X } from "@/components/icons";
import { AppContext } from "../app/state";
import type { MediaAttachment } from "../domain/models";
import { ResponsiveMedia } from "./ResponsiveMedia";
import "./image-lightbox.css";

/** One image to show large: a stored media item, a plain URL, or both. `href` adds an
 * "Open full size" link (an original file or a download). */
export type LightboxItem = {
  mediaId?: string;
  media?: MediaAttachment;
  src?: string;
  alt: string;
  caption?: string;
  href?: string;
  hrefLabel?: string;
};

const SIZES = "(max-width: 1500px) 94vw, 1400px";
const SWIPE_PX = 50;

/** A native modal image viewer: Escape, the backdrop or the close button closes it and focus
 * returns to the opener. A gallery adds Previous/Next buttons, the arrow keys, swiping and a
 * position counter. It never changes how the opening image is laid out. */
export function ImageLightbox({
  items,
  initialIndex = 0,
  onClose,
  imageStyle
}: {
  items: LightboxItem[];
  initialIndex?: number;
  onClose: () => void;
  /** Applied to the large image, for a shared-element view transition. */
  imageStyle?: CSSProperties;
}) {
  const application = useContext(AppContext)?.application || "foundry";
  const dialog = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLElement | null>(null),
    swipe = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), Math.max(items.length - 1, 0)));
  const titleId = useId();
  const count = items.length,
    item = items[Math.min(index, count - 1)];
  const step = (by: number) => count > 1 && setIndex(value => (value + by + count) % count);
  useEffect(() => {
    const element = dialog.current;
    opener.current = document.activeElement as HTMLElement | null;
    if (element && !element.open) element.showModal?.();
    return () => {
      if (element?.open) element.close();
      const previous = opener.current;
      queueMicrotask(() => previous?.isConnected && previous.focus());
    };
  }, []);
  if (!item) return null;
  // In document.body, so a click inside never reaches a link or card around the opening image.
  return createPortal(
    <dialog
      ref={dialog}
      role="dialog"
      aria-modal="true"
      className="image-lightbox"
      data-application={application}
      aria-labelledby={titleId}
      onCancel={event => {
        // The owner removes the viewer, so its closing (and any exit transition) stays in one place.
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={event => {
        if (event.target === dialog.current || (event.target as HTMLElement).classList?.contains("image-lightbox-stage")) onClose();
      }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          step(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          step(1);
        }
      }}
    >
      <header className="image-lightbox-head">
        <h2 id={titleId} className="image-lightbox-title">
          {item.caption || item.alt}
        </h2>
        {count > 1 && (
          <span className="image-lightbox-counter" aria-live="polite">
            {index + 1} / {count}
          </span>
        )}
        {item.href && (
          <a className="image-lightbox-link" href={item.href} target="_blank" rel="noopener noreferrer">
            {item.hrefLabel || "Open full size"} <ArrowSquareOut size={16} aria-hidden="true" />
          </a>
        )}
        <button type="button" className="image-lightbox-close" aria-label="Close image viewer" onClick={onClose}>
          <X size={22} aria-hidden="true" />
        </button>
      </header>
      <div
        className="image-lightbox-stage"
        onTouchStart={event => {
          const touch = event.touches[0];
          swipe.current = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={event => {
          const start = swipe.current,
            touch = event.changedTouches[0];
          swipe.current = null;
          if (!start || !touch) return;
          const dx = touch.clientX - start.x,
            dy = touch.clientY - start.y;
          if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
        }}
      >
        <ResponsiveMedia
          key={`${item.mediaId || item.src}:${index}`}
          mediaId={item.mediaId}
          media={item.media}
          src={item.src}
          alt={item.alt}
          imageWidth={1920}
          sizes={SIZES}
          loading="eager"
          className="image-lightbox-image"
          style={imageStyle}
        />
      </div>
      {/* Thumbnails under the image jump to any one; swiping and the arrow keys also step. */}
      {count > 1 && (
        <div className="image-lightbox-thumbnails" role="group" aria-label="Images">
          {items.map((thumbnail, position) => (
            <button
              key={`${thumbnail.mediaId || thumbnail.src}:${position}`}
              type="button"
              className="image-lightbox-thumbnail"
              aria-label={`Show image ${position + 1}`}
              aria-pressed={position === index}
              onClick={() => setIndex(position)}
            >
              <ResponsiveMedia
                mediaId={thumbnail.mediaId}
                media={thumbnail.media}
                src={thumbnail.src}
                alt=""
                imageWidth={256}
                sizes="56px"
                retryable={false}
              />
            </button>
          ))}
        </div>
      )}
      {item.caption && item.caption !== item.alt && <p className="image-lightbox-caption">{item.alt}</p>}
    </dialog>,
    document.body
  );
}

/** Wraps an inline image so a tap or click opens it in the viewer, without changing the
 * image's own layout. A failed image is shown unwrapped, so its retry control stays usable. */
export function LightboxImage({
  items,
  index = 0,
  label,
  className,
  children
}: {
  items: LightboxItem[];
  index?: number;
  label?: string;
  className?: string;
  /** Renders the inline image; it must call `failed` when the image cannot load. */
  children: (failed: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false),
    [broken, setBroken] = useState(false);
  const item = items[index];
  if (!item || broken) return <>{children(() => setBroken(true))}</>;
  return (
    <>
      <button
        type="button"
        className={`image-lightbox-trigger${className ? ` ${className}` : ""}`}
        aria-label={label || `View ${item.alt} larger`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {children(() => setBroken(true))}
      </button>
      {open && <ImageLightbox items={items} initialIndex={index} onClose={() => setOpen(false)} />}
    </>
  );
}
