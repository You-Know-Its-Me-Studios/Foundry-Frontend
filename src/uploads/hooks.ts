import { useEffect, useRef, useSyncExternalStore } from "react";
import { useApp } from "../app/state";
import { uploadManager, type UploadPicker, type UploadEntry } from "./manager";
import { useLocation } from "react-router-dom";
import { trackEvent } from "../app/siteActivity";
export function useUploadPicker() {
  const { application, data } = useApp(),
    profileId = data.session.profileId,
    owner = useRef(crypto.randomUUID()).current,
    location = useLocation();
  useEffect(
    () => () => uploadManager.clearPicker(owner),
    [owner, location.pathname, location.search, application, profileId]
  );
  return (picker: Omit<UploadPicker, "application" | "profileId" | "owner">) => {
    if (profileId) uploadManager.openPicker({ ...picker, owner, application, profileId });
  };
}
export async function selectUploadFiles(
  run: (work: () => Promise<boolean>) => Promise<boolean | undefined>,
  work: () => Promise<unknown>
) {
  let failure: unknown;
  let threw = false;
  const completed = await run(async () => {
    try {
      await work();
      return true;
    } catch (error) {
      failure = error;
      threw = true;
      throw error;
    }
  });
  if (threw) throw failure;
  if (!completed)
    throw new Error(
      "The upload didn't finish. Check the upload queue, or choose the file again if it isn't listed."
    );
}
export async function uploadFiles<T>(
  files: File[],
  upload: (file: File, index: number) => Promise<T>
) {
  if (files.length) trackEvent("upload.started", { props: { count: files.length } });
  const results = await Promise.allSettled(files.map(upload));
  const failures = results.filter(result => result.status === "rejected");
  if (failures.length) trackEvent("upload.failed", { props: { count: failures.length } });
  if (results.length > failures.length)
    trackEvent("upload.completed", { props: { count: results.length - failures.length } });
  if (failures.length)
    throw new Error(
      `${failures.length} file${failures.length === 1 ? "" : "s"} could not upload. Other files were kept. ${failures[0].reason instanceof Error ? failures[0].reason.message : "Review the upload queue and retry the failed files."}`
    );
}
export function useUploadDestination<T>(
  key: string,
  receive: (value: T, file: File, id: string, entry: UploadEntry) => void
) {
  const { application, data } = useApp(),
    profileId = data.session.profileId,
    callback = useRef(receive);
  callback.current = receive;
  useEffect(() => {
    if (profileId)
      return uploadManager.receive({
        application,
        profileId,
        key,
        receive: (value, file, id, entry) => callback.current(value as T, file, id, entry)
      });
    return undefined;
  }, [application, profileId, key]);
  return () => {
    if (profileId) uploadManager.supersede(application, profileId, key);
  };
}
export function useUploads() {
  return useSyncExternalStore(
    uploadManager.subscribe,
    uploadManager.getSnapshot,
    uploadManager.getSnapshot
  );
}
