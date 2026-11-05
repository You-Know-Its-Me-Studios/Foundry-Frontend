import { useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Trash } from "@phosphor-icons/react";
import type { MediaAttachment } from "../domain/models";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { UploadField } from "./ui";
import "./listing-images.css";

export const LISTING_IMAGE_LIMIT = 10;
export type ListingImage = { id: string; mediaId?: string; src?: string; alt?: string; media?: MediaAttachment };
export const listingImageIds = (record: { imageMediaIds?: string[]; thumbnailMediaId?: string; mediaIds?: string[] }) => record.imageMediaIds ?? (record.thumbnailMediaId ? [record.thumbnailMediaId] : record.mediaIds || []);

export function ListingImageCarousel({ images, title }: { images: ListingImage[]; title: string }) {
  const [selected, setSelected] = useState(0), region = useId();
  const current = Math.min(selected, Math.max(images.length - 1, 0)), image = images[current];
  if (!image) return null;
  return <section className="listing-carousel" aria-label={`${title} images`} aria-roledescription="carousel">
    <div className="listing-carousel-stage" id={region}>
      <ResponsiveMedia key={image.id} mediaId={image.mediaId} media={image.media} src={image.src} alt={image.alt || `${title} · Image ${current + 1}`} imageWidth={1280} sizes="(max-width: 760px) calc(100vw - 48px), 900px" />
      {images.length > 1 && <div className="listing-carousel-controls"><button type="button" className="icon-button" aria-label="Previous Image" aria-controls={region} onClick={() => setSelected((current - 1 + images.length) % images.length)}><ArrowLeft size={18} /></button><span aria-live="polite">{current + 1} / {images.length}</span><button type="button" className="icon-button" aria-label="Next Image" aria-controls={region} onClick={() => setSelected((current + 1) % images.length)}><ArrowRight size={18} /></button></div>}
    </div>
    {images.length > 1 && <div className="listing-carousel-thumbnails">{images.map((item, index) => <button key={`${item.id}:${index}`} type="button" aria-label={`Show Image ${index + 1}`} aria-pressed={current === index} aria-controls={region} onClick={() => setSelected(index)}><ResponsiveMedia mediaId={item.mediaId} media={item.media} src={item.src} alt="" imageWidth={256} sizes="72px" retryable={false} /></button>)}</div>}
  </section>;
}

export function ListingImageManager({ ids, onChange, destinationKey, error, thumbnail = false }: { ids: string[]; onChange: (ids: string[]) => void; destinationKey: string; error?: string; thumbnail?: boolean }) {
  const current = useRef(ids); current.current = ids;
  const change = useRef(onChange); change.current = onChange;
  const [message, setMessage] = useState(""), [uploadRevision, setUploadRevision] = useState(0);
  const move = (index: number, direction: number) => { const next = [...ids]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; onChange(next); };
  return <div className="listing-image-manager" data-field="imageMediaIds">
    <p className="hint">{ids.length} / {LISTING_IMAGE_LIMIT} images. Reorder images to set their display order.{thumbnail ? " The first image is the thumbnail." : ""}</p>
    <ol className="listing-image-list">{ids.map((mediaId, index) => <li key={mediaId}>
      <ResponsiveMedia mediaId={mediaId} alt={thumbnail && index === 0 ? "Resource thumbnail preview" : `Listing image ${index + 1}`} imageWidth={512} sizes="180px" />
      <div className="listing-image-actions"><span>{thumbnail && index === 0 ? "Thumbnail" : `Image ${index + 1}`}</span><button type="button" className="icon-button" aria-label={`Move Image ${index + 1} Earlier`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button><button type="button" className="icon-button" aria-label={`Move Image ${index + 1} Later`} disabled={index === ids.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button><button type="button" className="icon-button" aria-label={`Remove Image ${index + 1}`} onClick={() => { setMessage(""); setUploadRevision(value => value + 1); onChange(ids.filter((_, i) => i !== index)); }}><Trash size={16} /></button></div>
    </li>)}</ol>
    <fieldset className="listing-image-upload" disabled={ids.length >= LISTING_IMAGE_LIMIT}>
      <UploadField key={uploadRevision} destinationKey={destinationKey} imageOnly label={thumbnail && !ids.length ? "Thumbnail" : "Add Image"} name={thumbnail ? "thumbnailMediaId" : "imageMediaIds"} error={error} onStored={id => {
        if (current.current.includes(id)) return;
        if (current.current.length >= LISTING_IMAGE_LIMIT) { setMessage("This listing already has 10 images. Remove an image before adding another. Your upload remains in My Files."); return; }
        const next = [...current.current, id]; current.current = next; change.current(next); setMessage("");
      }} />
    </fieldset>
    {ids.length >= LISTING_IMAGE_LIMIT && <p role="status">10-image limit reached. Remove an image to add another.</p>}
    {message && <p className="field-error" role="alert">{message}</p>}
  </div>;
}
