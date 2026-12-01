import { useCallback, useEffect, useState } from "react";
import { request } from "./api";

export type DataExport = {
  id: string;
  kind: "account" | "hub";
  /** The account or Hub the export is of. */
  subjectId: string;
  subjectName: string;
  state: "queued" | "building" | "ready" | "failed" | "expired";
  requestedAt: string;
  completedAt?: string;
  expiresAt?: string;
  bytes?: number;
  counts?: { records: number; files: number };
};

export const exportsClient = {
  list: () => request<{ items: DataExport[]; linkDays: number }>("/exports"),
  account: () => request<DataExport>("/exports/account", "POST"),
  hub: (id: string) => request<DataExport>(`/exports/hubs/${encodeURIComponent(id)}`, "POST"),
  link: (id: string) => request<{ url: string }>(`/exports/${encodeURIComponent(id)}/link`)
};

export const exportDay = (at: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(new Date(at));
export function exportSize(bytes: number) {
  const units = ["bytes", "KB", "MB", "GB", "TB"];
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${unit ? value.toFixed(value < 10 ? 1 : 0) : value} ${units[unit]}`;
}
/** What a finished export holds, in one sentence. */
export const exportContents = (row: DataExport) =>
  [
    row.counts && `${row.counts.records.toLocaleString("en-US")} ${row.counts.records === 1 ? "record" : "records"}`,
    row.counts && `${row.counts.files.toLocaleString("en-US")} ${row.counts.files === 1 ? "file" : "files"}`,
    row.bytes !== undefined && exportSize(row.bytes)
  ].filter(Boolean).join(", ");

/** The latest export of one account or Hub: its status, starting a new one and downloading it.
 * While one is being prepared, its status is checked again every ten seconds. */
export function useDataExport(kind: DataExport["kind"], subjectId: string | undefined, start: () => Promise<DataExport>) {
  const [loaded, setLoaded] = useState<{ latest?: DataExport; linkDays?: number }>();
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const data = await exportsClient.list();
    // The account's own export is the only one of its kind; a Hub's is found by the Hub.
    setLoaded({ latest: data.items.find(row => row.kind === kind && (!subjectId || row.subjectId === subjectId)), linkDays: data.linkDays });
  }, [kind, subjectId]);
  const guarded = useCallback(async (work: () => Promise<unknown>) => {
    try {
      await work();
      setError(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("The export could not be loaded. Retry."));
    }
  }, []);
  useEffect(() => { void guarded(load); }, [guarded, load]);
  const preparing = loaded?.latest?.state === "queued" || loaded?.latest?.state === "building";
  useEffect(() => {
    if (!preparing) return;
    const timer = window.setInterval(() => void guarded(load), 10_000);
    return () => window.clearInterval(timer);
  }, [preparing, guarded, load]);
  const run = (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    void guarded(work).finally(() => setBusy(false));
  };
  return {
    loading: !loaded && !error,
    latest: loaded?.latest,
    linkDays: loaded?.linkDays,
    preparing,
    busy,
    error,
    retry: () => void guarded(load),
    begin: () => run(async () => { await start(); await load(); }),
    download: (id: string) => run(async () => { window.location.assign((await exportsClient.link(id)).url); })
  };
}
