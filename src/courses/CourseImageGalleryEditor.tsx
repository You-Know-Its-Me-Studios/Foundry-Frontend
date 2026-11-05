import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash } from "@phosphor-icons/react";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { courseFileUrl } from "../services/courses";
import { CourseFileChoice, type CourseUploadContext } from "./CourseFiles";
import type { CourseFile } from "../domain/courses";
import { Field, ErrorBox } from "../components/ui";
import { LISTING_IMAGE_LIMIT, uploadBatchPosition } from "../components/ListingImages";
import { useUploadDestination, useUploadPicker, uploadFiles } from "../uploads/hooks";
import { useCourseUpload } from "./useCourseUpload";
import "../components/listing-images.css";
export function CourseImageGalleryEditor({ ids, onChange, files, error, ...upload }: CourseUploadContext & { ids: string[]; onChange: (ids: string[]) => void; files: CourseFile[]; error?: string }) {
 const current = useRef(ids); current.current = ids;
 const change = useRef(onChange); change.current = onChange;
 const batches = useRef(new Map<string, Map<number, string>>()), openPicker = useUploadPicker(), filesUpload = useCourseUpload(upload.courseId, upload.refresh, "imageIds");
 const outstanding = useRef(filesUpload.outstanding); outstanding.current = filesUpload.outstanding;
 const [message, setMessage] = useState("");
 const commit = (next: string[]) => { current.current = next; change.current(next); };
 const add = (id?: string, selectionIndex = 0, batchId: string = crypto.randomUUID()) => {
  if (!id) return;
  const batch = batches.current.get(batchId) || new Map<number, string>();
  if (batch.has(selectionIndex)) return;
  if (current.current.includes(id)) { batch.set(selectionIndex, id); batches.current.set(batchId, batch); return; }
  if (current.current.length >= LISTING_IMAGE_LIMIT) { const reason = "This course already has 10 images. Remove an image before adding another. Your upload remains available in Course Uploads."; setMessage(reason); throw new Error(reason); }
  const next = [...current.current]; next.splice(uploadBatchPosition(next, batch, selectionIndex), 0, id);
  batch.set(selectionIndex, id); batches.current.set(batchId, batch); commit(next); setMessage("");
 };
 useUploadDestination<CourseFile>(`course:${upload.courseId}:imageIds`, (file, _original, _id, entry) => {
  if (!file.mime.startsWith("image/")) throw new Error("Choose a supported listing image.");
  add(file.id, entry.destination.selectionIndex, entry.destination.batchId);
 });
 useEffect(() => { upload.setBusy("imageIds", filesUpload.pending); return () => upload.setBusy("imageIds", false); }, [upload.setBusy, filesUpload.pending]);
 const choose = async (selected: File[]) => {
  const remaining = Math.max(0, LISTING_IMAGE_LIMIT - current.current.length - outstanding.current);
  if (selected.length > remaining) { const reason = `Choose at most ${remaining} more images for this course. Wait for pending images to finish or remove an image.`; setMessage(reason); throw new Error(reason); }
  const batchId = crypto.randomUUID(); setMessage("");
  await uploadFiles(selected, (file, index) => filesUpload.upload(file, "imageIds", { id: batchId, index }));
 };
 const move = (index: number, direction: number) => { const next = [...current.current]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; commit(next); };
 return <section data-course-path="imageIds" className="listing-image-manager"><h3>Thumbnail &amp; Listing Images <span aria-hidden="true">*</span></h3><p className="hint">{ids.length} / 10 images. The first image is the course thumbnail, required to publish.</p><ol className="listing-image-list">{ids.map((id, index) => <li key={id}><ResponsiveMedia className="course-gallery-image" src={courseFileUrl(upload.courseId, id, undefined, true)} alt={index ? `Listing Image ${index + 1}` : "Course Thumbnail Preview"} /><div className="listing-image-actions"><span>{index ? `Image ${index + 1}` : "Thumbnail"}</span><button type="button" className="icon-button" aria-label={`Move Image ${index + 1} Earlier`} disabled={!index} onClick={() => move(index, -1)}><ArrowUp size={16} /></button><button type="button" className="icon-button" aria-label={`Move Image ${index + 1} Later`} disabled={index === ids.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button><button type="button" className="icon-button" aria-label={`Remove Image ${index + 1}`} onClick={() => commit(current.current.filter(value => value !== id))}><Trash size={16} /></button></div></li>)}</ol><fieldset className="listing-image-upload" disabled={ids.length >= LISTING_IMAGE_LIMIT || filesUpload.pending}><Field label="Add Listing Images" error={error}><button type="button" className="button subtle" onClick={() => openPicker({ destination: "Course Listing Images", accept: ".png,.jpg,.jpeg,.webp,.gif", hint: `Select up to ${LISTING_IMAGE_LIMIT - ids.length} images. Each image is added to the gallery; the first is the thumbnail.`, choose })}>Upload File(s)</button></Field><CourseFileChoice label="Choose Existing Image" path="imageIds" value={[]} accept="image" files={files.filter(file => !ids.includes(file.id))} change={value => add(value[0])} /></fieldset>{filesUpload.pending && <div className="actions"><span role="status">Uploading and inspecting images…</span><button type="button" className="text-link" onClick={() => void filesUpload.cancel()}>Cancel Uploads</button></div>}<ErrorBox error={filesUpload.error} />{ids.length >= LISTING_IMAGE_LIMIT && <p role="status">10-image limit reached.</p>}{message && <p role="alert">{message}</p>}</section>;
}
