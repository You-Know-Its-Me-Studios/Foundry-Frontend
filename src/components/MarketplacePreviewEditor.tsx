import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  DotsSixVertical,
  PencilSimple,
  Trash
} from "@phosphor-icons/react";
import type { MarketProductInput } from "../domain/marketplace";
import { Field } from "./ui";
import { UploadField } from "./ui/upload-field";
import { uploadBatchPosition } from "./ListingImages";
import { ResponsiveMedia } from "./ResponsiveMedia";
import "./listing-images.css";

type Previews = MarketProductInput["previews"];

/** Turns an uploaded filename into readable default alt text so sellers do not have to type it. */
export function altFromFilename(name: string, index: number) {
  const stem = name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!stem) return `Product preview ${index}`;
  const titled = stem.charAt(0).toUpperCase() + stem.slice(1);
  return titled.slice(0, 250);
}

export function MarketplacePreviewEditor({
  value,
  onChange,
  destinationKey
}: {
  value: Previews;
  onChange: (value: Previews) => void;
  destinationKey: string;
}) {
  const latest = useRef(value);
  latest.current = value;
  const [message, setMessage] = useState("");
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [editingAltIndex, setEditingAltIndex] = useState<number | null>(null);
  const batches = useRef(new Map<string, Map<number, string>>());
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const commit = (next: Previews) => {
    latest.current = next;
    changeRef.current(next);
  };

  const indexed = value.map((item, index) => ({ item, index }));
  const imageEntries = indexed.filter(({ item }) => item.kind === "image");
  const videoEntries = indexed.filter(({ item }) => item.kind === "video");
  const count = imageEntries.length;

  const change = (index: number, patch: Partial<Previews[number]>) =>
    commit(latest.current.map((item, at) => (at === index ? { ...item, ...patch } : item)));

  const reorderImages = (fromImagePos: number, toImagePos: number) => {
    if (
      fromImagePos === toImagePos ||
      fromImagePos < 0 ||
      toImagePos < 0 ||
      fromImagePos >= imageEntries.length ||
      toImagePos >= imageEntries.length
    )
      return;
    const reorderedImages = imageEntries.map(entry => entry.item);
    const [moved] = reorderedImages.splice(fromImagePos, 1);
    reorderedImages.splice(toImagePos, 0, moved);
    let cursor = 0;
    const next = latest.current.map(item =>
      item.kind === "image" ? reorderedImages[cursor++] : item
    );
    commit(next);
    setEditingAltIndex(null);
  };

  const removeAt = (index: number) => {
    setMessage("");
    setEditingAltIndex(current =>
      current === null ? null : current === index ? null : current > index ? current - 1 : current
    );
    commit(latest.current.filter((_, at) => at !== index));
  };

  const editingEntry =
    editingAltIndex !== null ? imageEntries.find(entry => entry.index === editingAltIndex) : null;

  return (
    <section aria-label="Listing Images and Video Previews">
      <p className="hint">
        {count} / 10 images. Drag images to reorder. The first large slot is your main cover, and
        alt text is generated automatically from filenames.
      </p>
      {imageEntries.length > 0 && (
        <ol className="preview-gallery-grid" aria-label="Product Images">
          {imageEntries.map(({ item, index }, imagePos) => {
            const isMain = imagePos === 0;
            const isDragging = draggingIndex === imagePos;
            const isDropTarget = dropTargetIndex === imagePos && draggingIndex !== imagePos;
            return (
              <li
                key={item.mediaId || `image:${index}`}
                className={`preview-gallery-tile${isMain ? " is-main" : ""}${isDragging ? " is-dragging" : ""}${isDropTarget ? " is-drop-target" : ""}`}
                draggable={imageEntries.length > 1}
                onDragStart={event => {
                  setDraggingIndex(imagePos);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(imagePos));
                }}
                onDragOver={event => {
                  if (draggingIndex === null) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (dropTargetIndex !== imagePos) setDropTargetIndex(imagePos);
                }}
                onDragLeave={event => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDropTargetIndex(current => (current === imagePos ? null : current));
                  }
                }}
                onDrop={event => {
                  if (draggingIndex === null) return;
                  event.preventDefault();
                  reorderImages(draggingIndex, imagePos);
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
                    mediaId={item.mediaId}
                    media={item.media}
                    src={item.url}
                    alt={item.alt || `Image ${imagePos + 1}`}
                    imageWidth={isMain ? 1024 : 512}
                  />
                  {isMain && <span className="preview-gallery-badge">Main Cover</span>}
                  {imageEntries.length > 1 && (
                    <span className="preview-gallery-drag-hint" aria-hidden="true">
                      <DotsSixVertical size={15} />
                    </span>
                  )}
                </div>
                <div className="preview-gallery-controls">
                  <span className="preview-gallery-caption" title={item.alt || `Image ${imagePos + 1}`}>
                    {item.alt || `Image ${imagePos + 1}`}
                  </span>
                  <div className="preview-gallery-buttons">
                    {imageEntries.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Move Image ${imagePos + 1} Earlier`}
                          disabled={imagePos === 0}
                          onClick={() => reorderImages(imagePos, imagePos - 1)}
                        >
                          <ArrowLeft size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Move Image ${imagePos + 1} Later`}
                          disabled={imagePos === imageEntries.length - 1}
                          onClick={() => reorderImages(imagePos, imagePos + 1)}
                        >
                          <ArrowRight size={14} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Edit Alt Text for Image ${imagePos + 1}`}
                      aria-pressed={editingAltIndex === index}
                      onClick={() =>
                        setEditingAltIndex(current => (current === index ? null : index))
                      }
                    >
                      <PencilSimple size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Remove Preview ${imagePos + 1}`}
                      onClick={() => removeAt(index)}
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
      {editingEntry && (
        <div className="preview-alt-editor">
          {!editingEntry.item.mediaId && (
            <Field label="Image URL">
              <input
                type="url"
                value={editingEntry.item.url}
                onChange={event => change(editingEntry.index, { url: event.target.value })}
              />
            </Field>
          )}
          <Field label="Alt Text (Optional Edit)">
            <input
              value={editingEntry.item.alt}
              maxLength={250}
              onChange={event => change(editingEntry.index, { alt: event.target.value })}
            />
          </Field>
          <button
            type="button"
            className="text-link"
            onClick={() => setEditingAltIndex(null)}
          >
            Done
          </button>
        </div>
      )}
      {videoEntries.map(({ item, index }, videoPos) => (
        <div className="market-editor-row" key={`video:${index}`}>
          <Field label="Video Preview URL">
            <input
              type="url"
              value={item.url}
              onChange={event => change(index, { url: event.target.value })}
            />
          </Field>
          <Field label="Description / Alt Text">
            <input
              value={item.alt}
              maxLength={250}
              placeholder={`Video preview ${videoPos + 1}`}
              onChange={event => change(index, { alt: event.target.value })}
            />
          </Field>
          <div className="actions">
            <button
              type="button"
              className="button subtle"
              onClick={() => removeAt(index)}
            >
              <Trash size={16} />
              Remove Video {videoPos + 1}
            </button>
          </div>
        </div>
      ))}
      <fieldset className="listing-image-upload" disabled={count >= 10 || value.length >= 12}>
        <UploadField
          label="Add Image"
          imageOnly
          multiple
          maxFiles={Math.max(0, Math.min(10 - count, 12 - value.length))}
          destinationKey={destinationKey}
          onStored={(mediaId, name, selectionIndex = 0, batchId) => {
            const batchKey = batchId || crypto.randomUUID(),
              batch = batches.current.get(batchKey) || new Map<number, string>();
            if (batch.has(selectionIndex)) return;
            if (latest.current.some(item => item.mediaId === mediaId)) {
              batch.set(selectionIndex, mediaId);
              batches.current.set(batchKey, batch);
              return;
            }
            if (
              latest.current.filter(item => item.kind === "image").length >= 10 ||
              latest.current.length >= 12
            ) {
              const reason =
                "Remove a preview before adding another. Your upload remains in My Files.";
              setMessage(reason);
              throw new Error(reason);
            }
            const next = [...latest.current];
            next.splice(
              uploadBatchPosition(
                next.map(item => item.mediaId || ""),
                batch,
                selectionIndex
              ),
              0,
              {
                kind: "image",
                mediaId,
                url: "",
                alt: altFromFilename(name, next.filter(item => item.kind === "image").length + 1)
              }
            );
            batch.set(selectionIndex, mediaId);
            batches.current.set(batchKey, batch);
            commit(next);
            setMessage("");
          }}
        />
      </fieldset>
      <button
        type="button"
        className="button subtle market-add-video"
        disabled={value.length >= 12}
        onClick={() =>
          commit([
            ...latest.current,
            {
              kind: "video",
              url: "",
              alt: `Video preview ${videoEntries.length + 1}`
            }
          ])
        }
      >
        Add Video Link
      </button>
      {count >= 10 && <p role="status">10-image limit reached. Remove an image to add another.</p>}
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
