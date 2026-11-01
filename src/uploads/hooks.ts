import { useEffect, useRef, useSyncExternalStore } from "react";
import { useApp } from "../app/state";
import { uploadManager } from "./manager";
export function useUploadDestination<T>(key: string, receive: (value: T, file: File, id: string) => void) {
  const { application, data } = useApp(), profileId = data.session.profileId, callback = useRef(receive); callback.current = receive;
  useEffect(() => { if (profileId) return uploadManager.receive({ application, profileId, key, receive: (value, file, id) => callback.current(value as T, file, id) }); }, [application, profileId, key]);
  return () => { if (profileId) uploadManager.supersede(application, profileId, key); };
}
export function useUploads() { return useSyncExternalStore(uploadManager.subscribe, uploadManager.getSnapshot, uploadManager.getSnapshot); }
