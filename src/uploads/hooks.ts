import { useEffect, useRef, useSyncExternalStore } from "react";
import { useApp } from "../app/state";
import { uploadManager, type UploadPicker } from "./manager";
import { useLocation } from "react-router-dom";
export function useUploadPicker() {
  const { application, data } = useApp(), profileId = data.session.profileId, owner = useRef(crypto.randomUUID()).current, location = useLocation();
  useEffect(() => () => uploadManager.clearPicker(owner), [owner, location.pathname, location.search, application, profileId]);
  return (picker: Omit<UploadPicker, "application" | "profileId" | "owner">) => { if (profileId) uploadManager.openPicker({ ...picker, owner, application, profileId }); };
}
export async function selectUploadFiles(run: (work: () => Promise<boolean>) => Promise<boolean | undefined>, work: () => Promise<unknown>) {
  const completed = await run(async () => { await work(); return true; });
  if (!completed) throw new Error("The upload could not complete. Review the queue, or select the file again if it was not queued.");
}
export function useUploadDestination<T>(key: string, receive: (value: T, file: File, id: string) => void) {
  const { application, data } = useApp(), profileId = data.session.profileId, callback = useRef(receive); callback.current = receive;
  useEffect(() => { if (profileId) return uploadManager.receive({ application, profileId, key, receive: (value, file, id) => callback.current(value as T, file, id) }); }, [application, profileId, key]);
  return () => { if (profileId) uploadManager.supersede(application, profileId, key); };
}
export function useUploads() { return useSyncExternalStore(uploadManager.subscribe, uploadManager.getSnapshot, uploadManager.getSnapshot); }
