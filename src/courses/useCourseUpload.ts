import { useEffect, useRef, useState } from "react";
import { courseServices } from "../services/courses";
import type { CourseFile } from "../domain/courses";

type Transfer = { file: File; requestId: string; prepared?: CourseFile; parts: { number: number; etag: string }[]; cancel: AbortController };
export function useCourseUpload(courseId: string, refresh: () => Promise<void>) {
  const [progress, setProgress] = useState<number>(), [error, setError] = useState<Error>(), [completed, setCompleted] = useState<{ file: File; record: CourseFile }>();
  const transfer = useRef<Transfer | undefined>(undefined), mounted = useRef(true), running = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; transfer.current?.cancel.abort(); }; }, []);
  async function upload(file?: File) {
    if (running.current) return;
    if (file) transfer.current = { file, requestId: crypto.randomUUID(), parts: [], cancel: new AbortController() };
    const job = transfer.current; if (!job) return;
    if (job.cancel.signal.aborted) job.cancel = new AbortController();
    running.current = true; setError(undefined); setCompleted(undefined); setProgress(0);
    try {
      if (!job.prepared || job.prepared.state === "preparing") job.prepared = await courseServices.beginUpload(courseId, job.requestId, job.file);
      if (job.cancel.signal.aborted) { await courseServices.removeFile(job.prepared.id); return; }
      if (job.prepared.state === "preparing") throw new Error("The upload is being prepared. Retry shortly.");
      if (["rejected", "deleted"].includes(job.prepared.state)) throw new Error("Choose the file again to start a new upload.");
      for (let part = 1; part <= job.prepared.partCount; part++) {
        if (job.parts.some(value => value.number === part)) continue;
        const grant = await courseServices.uploadPart(job.prepared.id, part);
        const response = await fetch(grant.url, { method: "PUT", body: job.file.slice((part - 1) * job.prepared.partSize, part * job.prepared.partSize), signal: job.cancel.signal });
        if (!response.ok) throw new Error("The file part could not be uploaded. Retry the upload.");
        const etag = response.headers.get("ETag");
        if (!etag) throw new Error("Upload confirmation is unavailable. Retry or contact support.");
        job.parts.push({ number: part, etag });
        if (mounted.current) setProgress(Math.round(part / job.prepared.partCount * 100));
      }
      if (job.cancel.signal.aborted) return;
      const record = await courseServices.completeUpload(job.prepared.id, job.parts);
      if (job.cancel.signal.aborted) { await courseServices.removeFile(record.id); return; }
      if (mounted.current) { await refresh(); if (!job.cancel.signal.aborted && mounted.current) setCompleted({ file: job.file, record }); }
    } catch (value) { if (!job.cancel.signal.aborted && mounted.current) setError(value instanceof Error ? value : new Error("The upload failed. Retry.")); }
    finally { running.current = false; if (mounted.current) setProgress(undefined); }
  }
  async function cancel() {
    const job = transfer.current; job?.cancel.abort();
    try {
      if (job?.prepared) await courseServices.removeFile(job.prepared.id);
      if (transfer.current === job) transfer.current = undefined;
      if (mounted.current) { setCompleted(undefined); setError(undefined); await refresh(); }
    } catch (value) { if (mounted.current) setError(value instanceof Error ? value : new Error("The upload could not be canceled. Retry.")); }
  }
  function finish() { transfer.current = undefined; setCompleted(undefined); setError(undefined); }
  return { progress, error, completed, upload, cancel, finish, retryable: !!transfer.current };
}
