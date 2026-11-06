import { useEffect } from "react";
import { workApi } from "./api";

type BrowserMetric = "work-viewed" | "artifact-opened" | "share-started" | "returned-to-work" | "learning-started";
export function measureWork(type: BrowserMetric, workId?: string, versionId?: string) {
  if (navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  let sessionId: string;
  try {
    sessionId = sessionStorage.getItem("foundry:work-measurement-session") || crypto.randomUUID();
    sessionStorage.setItem("foundry:work-measurement-session", sessionId);
    if (type === "work-viewed" && workId) {
      const key = `foundry:public-work-visit:${workId}`, previous = Number(sessionStorage.getItem(key));
      sessionStorage.setItem(key, String(Date.now()));
      // A return means a later visit after at least 30 minutes in this browser session.
      // It remains a client report, separate from authoritative improvement outcomes.
      if (previous > 0 && Date.now() - previous >= 30 * 60000) measureWork("returned-to-work", workId, versionId);
    }
  } catch { return; } // No identifier is created when this browser declines session storage.
  void workApi.metric({ type, sessionId, ...(workId ? { workId } : {}), ...(versionId ? { versionId } : {}) }).catch(() => console.warn("Work measurement was unavailable; the action continues."));
}
export function useWorkMeasurement(type: BrowserMetric, workId?: string, versionId?: string, enabled = true) {
  useEffect(() => { if (enabled) measureWork(type, workId, versionId); }, [type, workId, versionId, enabled]);
}
