import {
  inspectionBlocked,
  inspectionThreat,
  inspectionNeedsReview
} from "../domain/file-inspection";
import { useEffectEvent, useEffect, useRef, useState } from "react";
import { useApp } from "../app/state";
import { currentApplication } from "../services/application";
import { authClient, request } from "../services/api";
import { courseServices } from "../services/courses";
import type { CourseFile } from "../domain/courses";
import { uploadManager, type UploadResult } from "../uploads/manager";
import { useUploads } from "../uploads/hooks";
import { putUploadPart } from "../uploads/transport";

export function useCourseUpload(courseId: string, refresh: () => Promise<void>, field = "files") {
  const { application, data } = useApp(),
    key = `course:${courseId}:${field}`;
  useUploads();
  const [localError, setLocalError] = useState<Error>();
  const scope = useRef(`${application}:${data.session.profileId}:${key}`),
    alive = useRef(true);
  scope.current = `${application}:${data.session.profileId}:${key}`;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    setLocalError(undefined);
  }, [application, data.session.profileId, key]);
  const jobs = uploadManager.forDestination(application, data.session.profileId, key),
    job = jobs.at(-1);
  const record = job?.result as CourseFile | undefined,
    file = job ? uploadManager.originalFile(job.id) : undefined;
  const transferring = jobs.filter(
    value =>
      ["Queued", "Uploading"].includes(value.status) ||
      (value.status === "Processing" && !value.result)
  );
  const progress = transferring.length
    ? Math.min(
        100,
        Math.round(
          (transferring.reduce((sum, value) => sum + value.loaded, 0) /
            Math.max(
              1,
              transferring.reduce((sum, value) => sum + value.total, 0)
            )) *
            100
        )
      )
    : undefined;
  const completed =
    job &&
    record &&
    file &&
    !job.consumed &&
    !["Failed", "Cancelled", "Inspection Failed", "Threat Detected", "Review Required"].includes(
      job.status
    )
      ? { file, record }
      : undefined;
  const results = jobs
    .filter(value => value.result)
    .map(value => `${value.id}:${value.status}:${(value.result as CourseFile).state}`)
    .join("|");
  const reconcileResults = useEffectEvent(() => {
    const selectedScope = scope.current;
    if (!jobs.some(value => value.status === "Failed")) setLocalError(undefined);
    if (field === "files")
      jobs
        .filter(
          value =>
            value.result && !["Cancelled", "Failed"].includes(value.status) && !value.consumed
        )
        .forEach(value => uploadManager.acknowledge(value.id));
    void refresh().catch(cause => {
      if (alive.current && scope.current === selectedScope)
        setLocalError(
          cause instanceof Error ? cause : new Error("File status could not be refreshed.")
        );
    });
  });
  useEffect(() => {
    if (results) reconcileResults();
  }, [results, field, application, data.session.profileId, key]);
  async function upload(
    selected?: File,
    destinationField = field,
    batch?: { id: string; index: number }
  ) {
    if (!selected) {
      if (job) uploadManager.retry(job.id);
      return;
    }
    const app = currentApplication(),
      expected = data.session.profileId,
      selectedScope = scope.current;
    const current = () => alive.current && scope.current === selectedScope;
    setLocalError(undefined);
    try {
      const account = await authClient.session(undefined, app);
      if (!current()) throw new DOMException("Upload destination changed.", "AbortError");
      if (app !== application || !expected || account.profileId !== expected)
        throw new Error("Sign in to the original account before uploading.");
      let prepared: CourseFile | undefined;
      const parts: { number: number; etag: string }[] = [];
      const listingImage = ["imageIds", "thumbnailId"].includes(destinationField),
        details = listingImage || destinationField === "introVideoId";
      const destinationLabel = listingImage
        ? "Listing Images"
        : ["files", "materialIds", "downloadIds"].includes(destinationField)
          ? "Course Files"
          : "Lesson Media";
      await uploadManager.enqueue(
        selected,
        app,
        expected,
        {
          key: `course:${courseId}:${destinationField}`,
          label: destinationLabel,
          href: `/workspace/courses/${encodeURIComponent(courseId)}/edit?area=${details ? "course-page" : "lessons"}`,
          replace: destinationField !== "files" && !batch,
          ...(batch ? { batchId: batch.id, selectionIndex: batch.index } : {})
        },
        async transfer => {
          const options = { application: app, signal: transfer.signal };
          const retain = (record: CourseFile) => {
            if (destinationField === "files") uploadManager.acknowledge(transfer.clientId);
            return record;
          };
          if (!prepared || prepared.state === "preparing" || prepared.state === "rejected")
            prepared = await courseServices.beginUpload(
              courseId,
              transfer.clientId,
              selected,
              options
            );
          if (prepared.state === "preparing")
            throw new Error("This upload is still being prepared. Retry shortly.");
          if (inspectionBlocked(prepared) && prepared.inspectionState !== "failed")
            throw new Error("This upload can't be resumed. Choose a different or fixed file.");
          if (prepared.state !== "uploading") {
            transfer.progress(selected.size, selected.size);
            return retain(prepared);
          }
          for (let part = 1; part <= prepared.partCount; part++) {
            if (parts.some(value => value.number === part)) continue;
            const start = (part - 1) * prepared.partSize,
              chunk = selected.slice(start, Math.min(selected.size, start + prepared.partSize));
            const grant = await courseServices.uploadPart(prepared.id, part, options);
            const etag = await putUploadPart(grant.url, chunk, transfer.signal, loaded =>
              transfer.progress(start + loaded, selected.size)
            );
            parts.push({ number: part, etag });
          }
          transfer.processing();
          prepared = await courseServices.completeUpload(prepared.id, parts, options);
          return retain(prepared);
        },
        (value, signal, retry) =>
          request<UploadResult>(
            retry
              ? `/courses/files/${encodeURIComponent(value.id)}/inspection/retry`
              : `/files/course/${encodeURIComponent(value.id)}/status`,
            retry ? "POST" : "GET",
            undefined,
            { application: app, signal }
          )
      );
    } catch (cause) {
      if (current() && !(cause instanceof DOMException && cause.name === "AbortError"))
        setLocalError(
          cause instanceof Error ? cause : new Error("The upload failed. Retry it from Uploads.")
        );
      throw cause;
    }
  }
  async function cancel() {
    uploadManager.cancelMany(
      jobs
        .filter(value => ["Queued", "Uploading", "Processing"].includes(value.status))
        .map(value => value.id)
    );
    setLocalError(undefined);
  }
  function finish() {
    if (job) uploadManager.acknowledge(job.id);
    setLocalError(undefined);
  }
  return {
    progress,
    outstanding: jobs.filter(
      value =>
        ["Queued", "Uploading", "Processing"].includes(value.status) ||
        (value.status === "Uploaded" && !value.consumed)
    ).length,
    pending: jobs.some(value => ["Queued", "Uploading", "Processing"].includes(value.status)),
    error: localError || (job?.error ? new Error(job.error) : undefined),
    completed,
    upload,
    cancel,
    finish,
    retryable:
      !!job &&
      ["Failed", "Cancelled", "Inspection Failed"].includes(job.status) &&
      record?.state !== "rejected" &&
      (!record || (!inspectionThreat(record) && !inspectionNeedsReview(record)))
  };
}
