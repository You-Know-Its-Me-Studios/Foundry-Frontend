import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { Link } from "react-router-dom";
import { fileReady, inspectionPending, inspectionBlocked, inspectionFailed, inspectionNeedsReview, fileInspectionLabel, fileInspectionMessage } from "../domain/file-inspection";
import { useApp, useTask } from "../app/state";
import { useEffect, useRef, useState } from "react";
import { courseFileUrl, courseServices } from "../services/courses";
import { ErrorBox, Field } from "../components/ui";
import type { CourseFile } from "../domain/courses";
import { useUploadPicker, useUploadDestination, useUploads, uploadFiles } from "../uploads/hooks";
import { uploadBatchPosition } from "../components/ListingImages";
import { useCourseUpload } from "./useCourseUpload";

export type CourseUploadContext = { courseId: string; refresh: () => Promise<void>; setBusy: (key: string, value: boolean) => void };
export function CourseFiles({ courseId, ids, onChange, files, refresh, onBusy, error }: { courseId: string; ids: string[]; onChange: (update: (ids: string[]) => string[]) => void; files: CourseFile[]; refresh: () => Promise<void>; onBusy: (value: boolean) => void; error?: string }) {
  const { application, data } = useApp(), key = `course:${courseId}:downloadIds`;
  const jobs = useUploads().filter(job => job.application === application && job.profileId === data.session.profileId && job.destination.key === key);
  const current = useRef(ids); current.current = ids;
  const change = useRef(onChange); change.current = onChange;
  const batches = useRef(new Map<string, Map<number, string>>());
  const [message, setMessage] = useState<string>();
  const records = new Map([...jobs.flatMap(job => job.result ? [job.result as CourseFile] : []), ...files].map(file => [file.id, file]));
  const attached = ids.map(id => records.get(id)).filter((file): file is CourseFile => !!file);
  const add = (file: CourseFile, index = 0, batchId: string = crypto.randomUUID()) => {
    if (!fileReady(file)) throw new Error("Wait for this file to complete inspection before attaching it.");
    if (current.current.includes(file.id)) return;
    if (current.current.length >= 100) { const reason = "A course can have up to 100 attached files. Remove an attachment before adding another; the upload is kept."; setMessage(reason); throw new Error(reason); }
    const batch = batches.current.get(batchId) || new Map<number, string>();
    batch.set(index, file.id); batches.current.set(batchId, batch);
    const insert = (previous: string[]) => { if (previous.includes(file.id)) return previous; const next = [...previous]; next.splice(uploadBatchPosition(next, batch, index), 0, file.id); return next; };
    current.current = insert(current.current); change.current(insert); setMessage(undefined);
  };
  useUploadDestination<CourseFile>(key, (file, _original, _id, entry) => add(file, entry.destination.selectionIndex, entry.destination.batchId));
  const remove = (id: string) => { current.current = current.current.filter(value => value !== id); change.current(previous => previous.filter(value => value !== id)); setMessage(undefined); };
  const outstanding = jobs.filter(job => !job.consumed && ["Queued", "Uploading", "Processing"].includes(job.status));
  return <section className="course-files" aria-label="Course Files" data-course-path="downloadIds">
    <p className="small muted">Files attached here are included with this course for learners who have access. Removing an attachment keeps its uploaded file.</p>
    {!ids.length ? <p className="muted">No course files attached yet.</p> : <ul className="course-file-list">{ids.map(id => { const file = records.get(id); return <li key={id}>{file && fileReady(file) ? <a href={courseFileUrl(courseId, id, undefined, true)} target="_blank" rel="noopener noreferrer">{file.name}</a> : <span>{file?.name || "Unavailable File"}</span>}<small>{file ? fileInspectionLabel(file) : "File details unavailable"}</small><button type="button" className="text-link" aria-label={`Remove ${file?.name || "file"} from Course Files`} onClick={() => remove(id)}>Remove</button></li>; })}</ul>}
    <CourseFileUploads courseId={courseId} files={attached} refresh={refresh} onBusy={onBusy} remaining={Math.max(0, 100 - ids.length - outstanding.length)} field="downloadIds" destination="Course File Uploads" />
    <CourseFileChoice label="Attach Uploaded File" path="downloadIds.existing" files={files.filter(file => fileReady(file) && !ids.includes(file.id))} value={[]} change={values => { const file = files.find(file => file.id === values[0]); if (file) { try { add(file); } catch (cause) { setMessage(cause instanceof Error ? cause.message : "The file could not be attached."); } } }} />
    {!!outstanding.length && <ul className="course-file-status">{outstanding.map(job => <li key={job.id}><span>{job.name}</span><span>{job.status === "Processing" ? "Inspecting file..." : job.status}</span></li>)}</ul>}
    {jobs.filter(job => !job.consumed && ["Failed", "Inspection Failed", "Threat Detected", "Review Required"].includes(job.status)).map(job => <p key={job.id} role="alert">{job.name}: {job.error || job.status}. The file has not been attached.</p>)}
    {(error || message) && <p className="field-error" role="alert">{error || message}</p>}
  </section>;
}
export function CourseFileUploads({ courseId, files, refresh, onBusy, field = "files", destination = "Course Uploads", remaining }: { courseId: string; files: CourseFile[]; refresh: () => Promise<void>; onBusy: (value: boolean) => void; field?: string; destination?: string; remaining?: number }) {
  const openPicker = useUploadPicker(), upload = useCourseUpload(courseId, refresh, field), [error, setError] = useState<Error>();
  const available = useRef(remaining); available.current = remaining;
  const pendingIds = files.filter(inspectionPending).map(file => file.id).sort().join(":");
  useEffect(() => { onBusy(upload.pending); return () => onBusy(false); }, [upload.pending, onBusy]);
  useEffect(() => {
    if (!pendingIds) return;
    const started = Date.now(); let busy = false, mounted = true;
    const timer = setInterval(() => {
      if (busy || document.visibilityState !== "visible" || Date.now() - started > 40 * 60000) return;
      busy = true;
      void refresh().then(() => { if (mounted) setError(undefined); }, value => { if (mounted) setError(value as Error); }).finally(() => { busy = false; });
    }, 3000);
    return () => { mounted = false; clearInterval(timer); };
  }, [pendingIds, refresh]);
  return <section className="course-files" aria-label={destination}><Field label={field === "downloadIds" ? "Upload Course Files" : "Upload Files"}><button type="button" className="button subtle" onClick={() => openPicker({ destination, accept: ".png,.jpg,.jpeg,.webp,.gif,.pdf,.zip,.txt,.md,.js,.ts,.py,.json,.csv,.yaml,.yml,.toml,.html,.css,.mp4,.webm", hint: field === "downloadIds" ? "Files attach to this course after inspection. Save the draft to keep these attachments." : "Upload files, then select the ones to attach to this lesson.", choose: files => { if (available.current !== undefined && files.length > available.current) throw new Error(`You can attach ${available.current} more files. Select fewer files or remove an attachment.`); const batchId = crypto.randomUUID(); return uploadFiles(files, (file, index) => upload.upload(file, field, { id: batchId, index })); } })}>Upload File(s)</button></Field><UploadState upload={upload} /><ErrorBox error={error} />{error && <button className="text-link" type="button" onClick={() => void refresh().then(() => setError(undefined), value => setError(value as Error))}>Refresh File Status</button>}{files.some(file => inspectionPending(file) || inspectionBlocked(file)) && <ul className="course-file-status">{files.filter(file => inspectionPending(file) || inspectionBlocked(file)).map(file => <CourseInspectionStatus key={file.id} file={file} refresh={refresh} />)}</ul>}</section>;
}
function CourseInspectionStatus({ file, refresh }: { file: CourseFile; refresh: () => Promise<void> }) {
  const task = useTask();
  return <li><span>{file.name}</span><span>{fileInspectionLabel(file)}</span><span className="muted">{fileInspectionMessage(file)}</span>{inspectionFailed(file) && <button type="button" className="text-link" disabled={task.pending} onClick={() => void task.run(async () => { await courseServices.retryInspection(file.id); await refresh(); })}>{task.pending ? "Requesting Inspection…" : "Retry Inspection"}</button>}{inspectionNeedsReview(file) && <Link to="/help">Help &amp; Support</Link>}<ErrorBox error={task.error} /></li>;
}
function UploadState({ upload }: { upload: ReturnType<typeof useCourseUpload> }) {
  return <>{upload.pending && upload.progress === undefined && <div className="actions"><span role="status">Inspecting files...</span><button type="button" className="text-link" onClick={() => void upload.cancel()}>Cancel Uploads</button></div>}{upload.progress !== undefined && <div className="actions"><span role="status">{upload.progress === 100 ? "Finishing Upload…" : `Uploading ${upload.progress}%`}</span><button type="button" className="button subtle" onClick={() => void upload.cancel()}>Cancel Upload</button></div>}<ErrorBox error={upload.error} />{upload.error && upload.retryable && <button type="button" className="text-link" onClick={() => void upload.upload()}>Retry Upload</button>}</>;
}
export function CourseMediaPicker({ label, path, value, change, files, kind, error, courseId, refresh, setBusy }: CourseUploadContext & { label: string; path: string; value?: string; change: (value?: string) => void; files: CourseFile[]; kind: "image" | "video"; error?: string }) {
  const { application, data } = useApp(), scopeKey = `${application}:${data.session.profileId}:${courseId}:${path}`;
  const openPicker = useUploadPicker(), upload = useCourseUpload(courseId, refresh, path), [validationError, setValidationError] = useState<Error>(), [local, setLocal] = useState<{ id: string; url: string }>();
  const [batchUploading, setBatchUploading] = useState(false), [batchError, setBatchError] = useState<Error>();
  const scope = useRef(scopeKey), alive = useRef(true); scope.current = scopeKey;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { setBatchUploading(false); setBatchError(undefined); setValidationError(undefined); }, [scopeKey]);
  const previousUrl = useRef<string | undefined>(undefined), applied = useRef<string | undefined>(undefined);
  const candidate = upload.completed && (files.find(file => file.id === upload.completed!.record.id) || upload.completed.record);
  const validating = !!candidate && inspectionPending(candidate), busy = batchUploading || upload.progress !== undefined || validating;
  useEffect(() => { setBusy(path, busy); return () => setBusy(path, false); }, [setBusy, path, busy]);
  useEffect(() => () => { if (previousUrl.current) URL.revokeObjectURL(previousUrl.current); }, []);
  useEffect(() => {
    if (!candidate || applied.current === candidate.id) return;
    if (inspectionBlocked(candidate)) { setValidationError(new Error(fileInspectionMessage(candidate))); return; }
    if (!fileReady(candidate)) return;
    if (!candidate.mime.startsWith(`${kind}/`) || kind === "video" && (!candidate.duration || candidate.duration < 60 || candidate.duration > 180)) { applied.current = candidate.id; setValidationError(new Error(kind === "video" ? "Choose an introductory video between 1 and 3 minutes." : "Choose a supported thumbnail image.")); return; }
    applied.current = candidate.id;
    if (previousUrl.current) URL.revokeObjectURL(previousUrl.current);
    const url = URL.createObjectURL(upload.completed!.file); previousUrl.current = url;
    setLocal({ id: candidate.id, url }); setValidationError(undefined); change(candidate.id); upload.finish();
  }, [candidate, change, kind, upload.completed]);
  const selected = files.find(file => file.id === value), source = value ? local?.id === value ? local.url : courseFileUrl(courseId, value, undefined, true) : undefined;
  const hint = `The first file becomes the ${kind === "image" ? "thumbnail" : "introductory video"}; additional files remain in Course Uploads until you attach them. ${kind === "video" ? "MP4 or WebM. Introductory videos must be 1–3 minutes." : "PNG, JPEG, WebP, or GIF."}`;
  const choose = async (selectedFiles: File[]) => {
    const selectedScope = scope.current, current = () => alive.current && scope.current === selectedScope;
    setValidationError(undefined); setBatchError(undefined); setBatchUploading(true);
    try { await uploadFiles(selectedFiles, (file, index) => upload.upload(file, index === 0 ? path : "files")); }
    catch (cause) { if (current()) setBatchError(cause instanceof Error ? cause : new Error("Some files could not upload. Review the upload queue.")); throw cause; }
    finally { if (current()) { setBatchUploading(false); void refresh().catch(cause => { if (current()) setBatchError(cause instanceof Error ? cause : new Error("Course Uploads could not be refreshed.")); }); } }
  };
  return <div className="course-media-picker" data-course-path={path}><Field label={label} error={error} hint={hint}><button type="button" className="button subtle" disabled={busy} onClick={() => openPicker({ destination: label, accept: kind === "image" ? ".png,.jpg,.jpeg,.webp,.gif" : ".mp4,.webm", hint, choose })}>Upload File(s)</button></Field>{source && <div className="course-media-preview">{kind === "image" ? <ResponsiveMedia src={source} alt="Course Thumbnail Preview" /> : <video src={source} crossOrigin={mediaCrossOrigin(source)} controls controlsList="nodownload" preload="metadata" aria-label="Introductory Video Preview" />}{selected && <p className="small muted">{selected.name}</p>}<button className="text-link" type="button" disabled={busy} onClick={() => { change(undefined); setLocal(undefined); if (previousUrl.current) { URL.revokeObjectURL(previousUrl.current); previousUrl.current = undefined; } }}>Remove {kind === "image" ? "Thumbnail" : "Introductory Video"}</button></div>}<UploadState upload={upload} />{batchUploading && upload.progress === undefined && <p role="status">Uploading additional files to Course Uploads…</p>}{validating && <div className="actions"><span role="status">Inspecting {candidate!.name}…</span><button type="button" className="text-link" onClick={() => void upload.cancel()}>Cancel Upload</button></div>}<ErrorBox error={validationError} /><ErrorBox error={batchError} /></div>;
}
export function CourseFileChoice({ label, value, change, files, multiple = false, accept, path, error, required = false }: { label: string; value: string[]; change: (value: string[]) => void; files: CourseFile[]; multiple?: boolean; accept?: "image" | "video"; path: string; error?: string; required?: boolean }) {
  const options = files.filter(file => file.state !== "deleted" && (!accept || file.mime.startsWith(`${accept}/`)));
  return <div data-course-path={path}><Field label={label} error={error} required={required}><select multiple={multiple} value={multiple ? value : value[0] || ""} onChange={event => change(multiple ? Array.from(event.target.selectedOptions).map(option => option.value) : event.target.value ? [event.target.value] : [])}>{!multiple && <option value="">Select a File</option>}{value.filter(id => !options.some(file => file.id === id)).map(id => <option key={id} value={id}>Unavailable File</option>)}{options.map(file => <option key={file.id} value={file.id} disabled={!fileReady(file)}>{file.name}{!fileReady(file) ? ` · ${fileInspectionLabel(file)}` : ""}</option>)}</select></Field></div>;
}
