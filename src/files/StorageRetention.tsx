import "./storage-retention.css";
import { useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { useResource } from "../alloy/state";
import { request } from "../services/api";
import { ErrorBox, Confirm } from "../components/ui";
import { fileApi, type FileSource } from "./api";

type Upload = { id: string; source: FileSource; key: string; name: string; bytes: number; createdAt: string; protected: boolean; pendingDelivery: boolean; eligible: boolean; keep: boolean; scheduled: boolean; quotaDeleteStartedAt?: string };
type Retention = { designation?: string; tier?: string; usedBytes: number; protectedBytes: number; limitBytes: number | null; startsAt?: string; deadline?: string; overQuota: boolean; policyPending: boolean; policy: string; files: Upload[]; total: number; products: { id: string; title: string; state: string; keep: boolean }[]; productTotal: number; listingLimit: number | null; nextAllowanceAt?: string; nextStorageBytes?: number };
const size = (bytes: number) => `${(bytes / 1e9).toLocaleString(undefined, { maximumFractionDigits: 3 })} GB`;
export function StorageRetention() {
  const [page, setPage] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState<Error>(), [remove, setRemove] = useState<Upload>();
  const state = useResource(signal => request<Retention>(`/files/retention?page=${page}`, "GET", undefined, { signal }), `storage-retention:${page}`);
  const run = async (action: () => Promise<unknown>) => { setBusy(true); setError(undefined); try { await action(); } catch (cause) { setError(cause instanceof Error ? cause : new Error("The retention choice could not be saved.")); } finally { await state.refresh(); setBusy(false); } };
  const choose = (source: FileSource | "listing", id: string, keep: boolean) => run(() => request("/files/retention/choices", "POST", { items: [{ source, id, keep }] }));
  const value = state.data;
  if (!value) return <aside className="info-box">{state.loading ? <p role="status">Loading storage and listing limits…</p> : <ErrorBox error={state.error} retry={() => void state.refresh()} />}</aside>;
  return <section className="storage-summary panel"><div className="section-heading"><h2>Storage: {(value.usedBytes / 1e9).toFixed(2)} GB used / {value.limitBytes === null ? "Unlimited" : `${Number((value.limitBytes / 1e9).toFixed(2))} GB included`}</h2><span>{value.designation || (value.tier ? value.tier[0].toUpperCase() + value.tier.slice(1) : "Membership")}</span></div>{value.limitBytes !== null && <progress aria-label="Storage used" max={value.limitBytes || 1} value={Math.min(value.usedBytes, value.limitBytes || 1)} />}<details className="storage-retention" open={value.overQuota || undefined}><summary>Storage and Listing Details</summary>
    <p>One personal allowance across Foundry, Alloy, courses and marketplace, including retained versions and generated variants. Protected delivery retention: {size(value.protectedBytes)}, separate from personal capacity and unavailable for new personal reuse.</p>
    {value.overQuota && <p role="status">Additional uploads are blocked. {value.deadline ? <>Choose files to keep before <time dateTime={value.deadline}>{new Date(value.deadline).toLocaleString()} ({value.deadline})</time>.</> : "Your prospective removal window begins after the updated Terms apply to your account; no removal deadline has been backdated."}</p>}
    {!value.overQuota && value.nextStorageBytes !== undefined && <p>Your next allowance is {size(value.nextStorageBytes)} when your current paid access ends {value.nextAllowanceAt && new Date(value.nextAllowanceAt).toLocaleString()}. Cancellation does not start a storage removal deadline.</p>}
    <p>{value.policy}</p>
    <Link className="button subtle" to="/pricing">Review storage capacity</Link>
    <ErrorBox error={error || state.error} retry={() => void state.refresh()} />
    <h3>Uploads · {value.total}</h3>
    {!value.files.length && <p>No stored uploads on this page.</p>}
    <ul>{value.files.map(file => <li key={file.key}>
      <label><input type="checkbox" checked={file.keep} disabled={busy || file.protected || !file.eligible || !!file.quotaDeleteStartedAt} onChange={event => void choose(file.source, file.id, event.currentTarget.checked)} /> Keep {file.name} · {size(file.bytes)}</label>
      <span>{file.quotaDeleteStartedAt ? "Removal in progress" : file.protected ? "Protected delivery" : file.pendingDelivery ? "Held for pending delivery" : file.scheduled ? `Scheduled for removal${value.deadline ? ` at ${value.deadline}` : " after the prospective grace period"}` : file.keep ? "Selected to keep" : file.eligible ? "Within allowance" : "Processing; not eligible for removal yet"}</span>
      <a href={fileApi.content(file, true)} download>Download</a>
      {file.eligible && !file.protected && !file.quotaDeleteStartedAt && <button type="button" className="text-link" disabled={busy} onClick={() => setRemove(file)}>Delete permanently</button>}
    </li>)}</ul>
    <h3>Paid listings · {value.listingLimit === null ? "Unlimited" : `${value.listingLimit} active`}</h3>
    {!value.products.length && <p>No paid listings on this page. Free products do not use this allowance.</p>}
    <ul>{value.products.map(product => <li key={product.id}><label><input type="checkbox" checked={product.keep} disabled={busy} onChange={event => void choose("listing", product.id, event.currentTarget.checked)} /> Retain {product.title}</label> <span>{product.state === "published" ? "Active" : "Inactive; buyer delivery preserved"}</span></li>)}</ul>
    <div className="actions"><button type="button" disabled={busy || page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page}</span><button type="button" disabled={busy || page * 40 >= Math.max(value.total, value.productTotal)} onClick={() => setPage(page + 1)}>More files and listings</button></div>
    {remove && <Confirm title={`Permanently delete ${remove.name}?`} body="This removes the upload and its generated variants. Existing attachments and versions may become unavailable. This cannot be undone. Protected buyer and contract deliveries are excluded." confirmLabel="Delete permanently" onClose={() => setRemove(undefined)} onConfirm={async () => { await request("/files/retention/delete", "POST", { source: remove.source, id: remove.id }); setRemove(undefined); await state.refresh(); }} />}
  </details></section>;
}
