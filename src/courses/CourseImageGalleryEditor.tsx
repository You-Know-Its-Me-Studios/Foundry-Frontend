import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { courseFileUrl } from "../services/courses";
import { CourseFileChoice, type CourseUploadContext } from "./CourseFiles";
import type { CourseFile } from "../domain/courses";
import { fileReady } from "../domain/file-inspection";
import { Field, ErrorBox } from "../components/ui";
import { LISTING_IMAGE_LIMIT, uploadBatchPosition } from "../components/ListingImages";
import { useUploadPicker, useUploads, uploadFiles } from "../uploads/hooks";
import { uploadManager, type UploadEntry } from "../uploads/manager";
import { useCourseUpload } from "./useCourseUpload";
import "../components/listing-images.css";
export function CourseImageGalleryEditor({ ids, onChange, persist, files, error, ...upload }: CourseUploadContext & { ids: string[]; onChange: (ids: string[]) => void; persist: (ids: string[]) => Promise<void>; files: CourseFile[]; error?: string }) {
 const { application, data } = useApp(), destination = `course:${upload.courseId}:imageIds`, identity = `${application}:${data.session.profileId}:${destination}`;
 const current = useRef(ids); current.current = ids;
 const change = useRef(onChange), save = useRef(persist); change.current = onChange; save.current = persist;
 const batches = useRef(new Map<string, Map<number, string>>()), openPicker = useUploadPicker(), filesUpload = useCourseUpload(upload.courseId, upload.refresh, "imageIds");
 useUploads();
 const jobs = uploadManager.forDestination(application, data.session.profileId, destination);
 const attempted = useRef(new Set<string>()), queue = useRef(Promise.resolve()), alive = useRef(true), scope = useRef(identity); scope.current = identity;
 const [failedExisting,setFailedExisting] = useState<string>(), [message, setMessage] = useState(""), [states, setStates] = useState<Record<string,{pending?:boolean;error?:string}>>({}), [selecting,setSelecting] = useState(false);
 useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
 useEffect(() => { attempted.current.clear(); batches.current.clear(); setStates({}); setMessage(""); setFailedExisting(undefined); }, [identity]);
 const commit = (next: string[]) => { current.current = next; change.current(next); };
 const add = (id: string, index = 0, batchId: string = crypto.randomUUID()) => {
  if (current.current.includes(id)) return current.current;
  if (current.current.length >= LISTING_IMAGE_LIMIT) throw new Error("This course already has 10 images. Remove an image, then retry the attachment. The upload is kept.");
  const batch = batches.current.get(batchId) || new Map<number,string>(); batch.set(index,id); batches.current.set(batchId,batch);
  const next = [...current.current]; next.splice(uploadBatchPosition(next,batch,index),0,id); commit(next); return next;
 };
 const attach = (job: UploadEntry) => {
  const file = job.result as CourseFile | undefined;
  if (!file || !fileReady(file) || attempted.current.has(job.id)) return;
  attempted.current.add(job.id); const expected = identity;
  setStates(previous => ({...previous,[job.id]:{pending:true}}));
  queue.current = queue.current.catch(() => undefined).then(async () => {
   if (!alive.current || scope.current !== expected) return;
   try {
    if (!file.mime.startsWith("image/")) throw new Error("Choose a supported listing image.");
    const next = add(file.id,job.destination.selectionIndex,job.destination.batchId);
    await save.current(next);
    if (!alive.current || scope.current !== expected) return;
    uploadManager.acknowledge(job.id); setStates(previous => ({...previous,[job.id]:{}}));
   } catch (cause) { if (alive.current && scope.current === expected) setStates(previous => ({...previous,[job.id]:{error:cause instanceof Error ? cause.message : "The image could not be attached. Retry without uploading it again."}})); }
  });
 };
 useEffect(() => { jobs.filter(job => job.status === "Uploaded" && !job.consumed).sort((a,b)=>a.sequence-b.sequence).forEach(attach); }, [jobs.map(job=>`${job.id}:${job.status}:${job.consumed}`).join("|"), identity]);
 const attaching = Object.values(states).some(state=>state.pending), busy = filesUpload.pending || attaching || selecting;
 useEffect(() => { upload.setBusy("imageIds",busy); return () => upload.setBusy("imageIds",false); }, [upload.setBusy,busy]);
 const statusJobs = jobs.filter(job => !job.consumed);
 const outstanding = jobs.filter(job => !job.consumed && ["Queued","Uploading","Processing","Uploaded"].includes(job.status) && !current.current.includes((job.result as CourseFile | undefined)?.id || "")).length;
 const capacity = useRef(0); capacity.current = Math.max(0,LISTING_IMAGE_LIMIT-ids.length-outstanding);
 const choose = (selected: File[]) => {
  if (selected.length > capacity.current) { const reason = `Choose at most ${capacity.current} more images. Wait for pending images to finish or remove an image.`; setMessage(reason); throw new Error(reason); }
  const batchId = crypto.randomUUID(); setMessage(""); return uploadFiles(selected,(file,index)=>filesUpload.upload(file,"imageIds",{id:batchId,index}));
 };
 const existing = async (id?: string) => { if (!id || busy) return; setSelecting(true); setMessage(""); try { const next = add(id); await persist(next); setFailedExisting(undefined); } catch (cause) { setFailedExisting(id); setMessage(cause instanceof Error ? cause.message : "The image could not be attached. Retry without uploading it again."); } finally { setSelecting(false); } };
 const move = (index:number,direction:number) => { const next=[...current.current]; [next[index],next[index+direction]]=[next[index+direction],next[index]]; commit(next); };
 return <section data-course-path="imageIds" className="listing-image-manager"><h3>Thumbnail &amp; Listing Images <span aria-hidden="true">*</span></h3><p className="hint">{ids.length} / 10 images. The first image is the thumbnail. Listing artwork is separate from Course Files; removing an image keeps its upload.</p><ol className="listing-image-list">{ids.map((id,index)=><li key={id}><ResponsiveMedia className="course-gallery-image" src={courseFileUrl(upload.courseId,id,undefined,true)} alt={index ? `Listing Image ${index+1}` : "Course Thumbnail Preview"} /><div className="listing-image-actions"><span>{index ? `Image ${index+1}` : "Thumbnail"}</span>{index>0 && <button type="button" className="text-link" disabled={busy} onClick={()=>commit([id,...current.current.filter(value=>value!==id)])}>Make Thumbnail</button>}<button type="button" className="icon-button" aria-label={`Move Image ${index+1} Earlier`} disabled={busy || !index} onClick={()=>move(index,-1)}><ArrowUp size={16}/></button><button type="button" className="icon-button" aria-label={`Move Image ${index+1} Later`} disabled={busy || index===ids.length-1} onClick={()=>move(index,1)}><ArrowDown size={16}/></button><button type="button" className="icon-button" aria-label={`Remove Image ${index+1} From Listing`} disabled={busy} onClick={()=>commit(current.current.filter(value=>value!==id))}><Trash size={16}/></button></div></li>)}</ol>
 <fieldset className="listing-image-upload" disabled={!capacity.current || busy}><Field label="Add Listing Images" error={error}><button type="button" className="button subtle" onClick={()=>openPicker({destination:"Course Listing Images",accept:".png,.jpg,.jpeg,.webp,.gif",hint:`Select up to ${capacity.current} images. Each image is inspected and saved to this listing.`,choose})}>Upload File(s)</button></Field><CourseFileChoice label="Choose Existing Image" path="imageIds.existing" value={[]} accept="image" files={files.filter(file=>!ids.includes(file.id))} change={value=>void existing(value[0])}/></fieldset>
 {statusJobs.length>0 && <ul className="course-file-status">{statusJobs.map(job=><li key={job.id}><strong>{job.name}</strong><span role="status">{states[job.id]?.pending ? "Attaching" : states[job.id]?.error ? "Attachment Failed" : job.status==="Processing" ? "Inspecting" : job.status==="Uploaded" ? "Attaching" : job.status}</span>{states[job.id]?.error && <><span role="alert">{states[job.id].error}</span><button type="button" className="text-link" onClick={()=>{attempted.current.delete(job.id);attach(job);}}>Retry Attachment</button></>}{job.error && <span role="alert">{job.error}</span>}{["Failed","Inspection Failed","Cancelled"].includes(job.status) && <button type="button" className="text-link" onClick={()=>uploadManager.retry(job.id)}>Retry {job.result ? "Inspection" : "Upload"}</button>}</li>)}</ul>}
 {filesUpload.pending && <button type="button" className="text-link" onClick={()=>void filesUpload.cancel()}>Cancel Uploads</button>}<ErrorBox error={filesUpload.error}/>{ids.length>=LISTING_IMAGE_LIMIT && <p role="status">10-image limit reached.</p>}{message && <p role="alert">{message}</p>}{failedExisting && <button type="button" className="text-link" disabled={busy} onClick={()=>void existing(failedExisting)}>Retry Attachment</button>}</section>;
}
