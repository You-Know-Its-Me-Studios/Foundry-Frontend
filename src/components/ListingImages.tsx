import { useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, DotsSixVertical, Trash } from "@phosphor-icons/react";
import type { MediaAttachment } from "../domain/models";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { UploadField } from "./ui/upload-field";
import "./listing-images.css";

export const LISTING_IMAGE_LIMIT = 10;
export type ListingImage = {
  id: string;
  mediaId?: string;
  src?: string;
  alt?: string;
  media?: MediaAttachment;
};
export const listingImageIds = (record: {
  imageMediaIds?: string[];
  thumbnailMediaId?: string;
  mediaIds?: string[];
}) =>
  record.imageMediaIds ??
  (record.thumbnailMediaId ? [record.thumbnailMediaId] : record.mediaIds || []);

export function ListingImageCarousel({ images, title }: { images: ListingImage[]; title: string }) {
  const [selected, setSelected] = useState(0),
    region = useId();
  const current = Math.min(selected, Math.max(images.length - 1, 0)),
    image = images[current];
  if (!image) return null;
  return (
    <section
      className="listing-carousel"
      aria-label={`${title} images`}
      aria-roledescription="carousel"
    >
      <div className="listing-carousel-stage" id={region}>
        <ResponsiveMedia
          key={image.id}
          mediaId={image.mediaId}
          media={image.media}
          src={image.src}
          alt={image.alt || `${title} · Image ${current + 1}`}
          imageWidth={1280}
          sizes="(max-width: 760px) calc(100vw - 48px), 900px"
          loading="eager"
          fetchPriority="high"
        />
        {images.length > 1 && (
          <div className="listing-carousel-controls">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous Image"
              aria-controls={region}
              onClick={() => setSelected((current - 1 + images.length) % images.length)}
            >
              <ArrowLeft size={18} />
            </button>
            <span aria-live="polite">
              {current + 1} / {images.length}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label="Next Image"
              aria-controls={region}
              onClick={() => setSelected((current + 1) % images.length)}
            >
              <ArrowRight size={18} />
            </button>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div className="listing-carousel-thumbnails">
          {images.map((item, index) => (
            <button
              key={`${item.id}:${index}`}
              type="button"
              aria-label={`Show Image ${index + 1}`}
              aria-pressed={current === index}
              aria-controls={region}
              onClick={() => setSelected(index)}
            >
              <ResponsiveMedia
                mediaId={item.mediaId}
                media={item.media}
                src={item.src}
                alt=""
                imageWidth={256}
                sizes="72px"
                retryable={false}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

// Place a completed upload beside its batch peers without reordering edits the
// user already made. Slow or failed earlier files do not hold later files back.
export function uploadBatchPosition(ids: string[], batch: Map<number, string>, index: number) {
  const peers = [...batch].filter(([, id]) => ids.includes(id));
  const previous = peers.filter(([at]) => at < index).sort(([a], [b]) => b - a)[0];
  if (previous) return ids.indexOf(previous[1]) + 1;
  const following = peers.filter(([at]) => at > index).sort(([a], [b]) => a - b)[0];
  return following ? ids.indexOf(following[1]) : ids.length;
}

export function ListingImageManager({
  ids,
  onChange,
  destinationKey,
  error,
  thumbnail = false
}: {
  ids: string[];
  onChange: (ids: string[]) => void;
  destinationKey: string;
  error?: string;
  thumbnail?: boolean;
}) {
  const current = useRef(ids);
  current.current = ids;
  const change = useRef(onChange);
  change.current = onChange;
  const [message, setMessage] = useState("");
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const batches = useRef(new Map<string, Map<number, string>>());
  const commit = (next: string[]) => {
    current.current = next;
    change.current(next);
  };
  const reorder = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= current.current.length || to >= current.current.length)
      return;
    const next = [...current.current];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commit(next);
  };
  return (
    <div className="listing-image-manager" data-field="imageMediaIds">
      <p className="hint">
        {ids.length} / {LISTING_IMAGE_LIMIT} images. Drag images to reorder. The first large slot is
        the {thumbnail ? "thumbnail" : "main image"}.
      </p>
      {ids.length > 0 && (
        <ol className="preview-gallery-grid listing-image-list">
          {ids.map((mediaId, index) => {
            const isMain = index === 0;
            const isDragging = draggingIndex === index;
            const isDropTarget = dropTargetIndex === index && draggingIndex !== index;
            return (
              <li
                key={mediaId}
                className={`preview-gallery-tile${isMain ? " is-main" : ""}${isDragging ? " is-dragging" : ""}${isDropTarget ? " is-drop-target" : ""}`}
                draggable={ids.length > 1}
                onDragStart={event => {
                  setDraggingIndex(index);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(index));
                }}
                onDragOver={event => {
                  if (draggingIndex === null) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (dropTargetIndex !== index) setDropTargetIndex(index);
                }}
                onDragLeave={event => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDropTargetIndex(currentIndex => (currentIndex === index ? null : currentIndex));
                  }
                }}
                onDrop={event => {
                  if (draggingIndex === null) return;
                  event.preventDefault();
                  reorder(draggingIndex, index);
                  setDraggingIndex(null);
                  setDropTargetIndex(null);
                }}
                onDragEnd={() => {
                  setDraggingIndex(null);
                  setDropTargetIndex(null);
                }}
              >
                <div className="preview-gallery-media">
                  <ResponsiveMedia
                    mediaId={mediaId}
                    alt={
                      thumbnail && isMain
                        ? "Resource thumbnail preview"
                        : `Listing image ${index + 1}`
                    }
                    imageWidth={isMain ? 1024 : 512}
                    sizes={isMain ? "360px" : "180px"}
                  />
                  {isMain && (
                    <span className="preview-gallery-badge">
                      {thumbnail ? "Thumbnail" : "Main Cover"}
                    </span>
                  )}
                  {ids.length > 1 && (
                    <span className="preview-gallery-drag-hint" aria-hidden="true">
                      <DotsSixVertical size={15} />
                    </span>
                  )}
                </div>
                <div className="preview-gallery-controls">
                  <span className="preview-gallery-caption">
                    {thumbnail && isMain ? "Thumbnail" : `Image ${index + 1}`}
                  </span>
                  <div className="preview-gallery-buttons">
                    {ids.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Move Image ${index + 1} Earlier`}
                          disabled={index === 0}
                          onClick={() => reorder(index, index - 1)}
                        >
                          <ArrowLeft size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Move Image ${index + 1} Later`}
                          disabled={index === ids.length - 1}
                          onClick={() => reorder(index, index + 1)}
                        >
                          <ArrowRight size={14} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Remove Image ${index + 1}`}
                      onClick={() => {
                        setMessage("");
                        commit(current.current.filter(id => id !== mediaId));
                      }}
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <fieldset className="listing-image-upload" disabled={ids.length >= LISTING_IMAGE_LIMIT}>
        <UploadField
          destinationKey={destinationKey}
          multiple
          maxFiles={Math.max(0, LISTING_IMAGE_LIMIT - ids.length)}
          imageOnly
          label={thumbnail && !ids.length ? "Thumbnail" : "Add Image"}
          name={thumbnail ? "thumbnailMediaId" : "imageMediaIds"}
          error={error}
          onStored={(id, _name, selectionIndex = 0, batchId) => {
            const batchKey = batchId || crypto.randomUUID(),
              batch = batches.current.get(batchKey) || new Map<number, string>();
            if (batch.has(selectionIndex)) return;
            if (current.current.includes(id)) {
              batch.set(selectionIndex, id);
              batches.current.set(batchKey, batch);
              return;
            }
            if (current.current.length >= LISTING_IMAGE_LIMIT) {
              const reason =
                "This listing already has 10 images. Remove an image before adding another. Your upload remains in My Files.";
              setMessage(reason);
              throw new Error(reason);
            }
            const next = [...current.current];
            next.splice(uploadBatchPosition(next, batch, selectionIndex), 0, id);
            batch.set(selectionIndex, id);
            batches.current.set(batchKey, batch);
            commit(next);
            setMessage("");
          }}
        />
      </fieldset>
      {ids.length >= LISTING_IMAGE_LIMIT && (
        <p role="status">10-image limit reached. Remove an image to add another.</p>
      )}
      {message && (
        <p className="field-error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
