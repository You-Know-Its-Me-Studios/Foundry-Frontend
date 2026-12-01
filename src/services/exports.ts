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
type ExportList = { items: DataExport[]; hubs: { id: string; name: string }[]; linkDays: number };

export const exportsClient = {
  list: () => request<ExportList>("/exports"),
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
/** What a finished export holds, in a few words. */
export const exportContents = (row: DataExport) =>
  [
    row.counts && `${row.counts.records.toLocaleString("en-US")} ${row.counts.records === 1 ? "record" : "records"}`,
    row.counts && `${row.counts.files.toLocaleString("en-US")} ${row.counts.files === 1 ? "file" : "files"}`,
    row.bytes !== undefined && exportSize(row.bytes)
  ].filter(Boolean).join(", ");
export const exportPreparing = (row?: DataExport) => row?.state === "queued" || row?.state === "building";

/** The member's exports and the Hubs they own: each one's status, starting a new one and
 * downloading it. While any export is being prepared, the list is read again every ten seconds. */
export function useDataExports() {
  const [data, setData] = useState<ExportList>();
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => setData(await exportsClient.list()), []);
  const guarded = useCallback(async (work: () => Promise<unknown>) => {
    try {
      await work();
      setError(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("The export could not be loaded. Retry."));
    }
  }, []);
  useEffect(() => { void guarded(load); }, [guarded, load]);
  const preparing = !!data?.items.some(exportPreparing);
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
    loading: !data && !error,
    /** The Hubs this member owns, each of which they can export. */
    hubs: data?.hubs || [],
    linkDays: data?.linkDays,
    busy,
    error,
    retry: () => void guarded(load),
    /** The newest export of the member's account, or of one Hub. Exports arrive newest first. */
    latest: (kind: DataExport["kind"], hubId?: string) =>
      data?.items.find(row => row.kind === kind && (kind === "account" || row.subjectId === hubId)),
    beginAccount: () => run(async () => { await exportsClient.account(); await load(); }),
    beginHub: (hubId: string) => run(async () => { await exportsClient.hub(hubId); await load(); }),
    download: (id: string) => run(async () => { window.location.assign((await exportsClient.link(id)).url); })
  };
}
