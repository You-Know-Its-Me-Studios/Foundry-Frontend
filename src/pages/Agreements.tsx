import { AccountPage } from "../app/AccountLayout";
import { AccountAgreements } from "../components/AccountAgreements";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { request, API_BASE } from "../services/api";
import { applicationUrl } from "../services/application";
import { useState } from "react";
type Copy = { id: string; title?: string; role?: string; version?: string | number; at?: string; url: string };
type Documents = { page: number; nextPage: number | null; platform: Copy[]; accepted: Copy[]; seller: Copy & { copies: Copy[] }; projects: Copy[] };
function DocumentRow({ value, status }: { value: Copy; status: string }) {
  const url = applicationUrl(`${API_BASE}${value.url}`), separator = url.includes("?") ? "&" : "?";
  return <article className="agreement-document"><div><h3>{value.title || "Seller Agreement"}{value.role ? ` · ${value.role}` : ""}</h3><p>{value.version ? `Version ${value.version} · ` : ""}{status}{value.at ? ` · ${new Date(value.at).toLocaleDateString()}` : ""}</p></div><div className="actions"><a className="button subtle small" href={`${url}${separator}view=1`} target="_blank" rel="noopener noreferrer">View</a><a className="text-link" href={`${url}${separator}download=1`} download>Download</a></div></article>;
}
export function Agreements() {
  const [page, setPage] = useState(1);
  const state = useExpansion(`agreement-documents:${page}`, () => request<Documents>(`/agreements/documents?page=${page}`));
  return <AccountPage title="Agreements" body="Read and download your platform, seller, and project agreements."><DataState loadingLabel="Loading Agreements…" loading={state.loading} error={state.error} hasData={!!state.data} retry={() => void state.refresh()}>{state.data && <><section className="account-form-section"><h2>Platform Documents</h2>{state.data.platform.map(row => <DocumentRow key={row.id} value={row} status="Current" />)}<h3>Accepted Versions</h3>{state.data.accepted.length ? state.data.accepted.map(row => <DocumentRow key={row.id} value={row} status="Accepted" />) : <p>No accepted platform documents on this page.</p>}</section><AccountAgreements /><section className="account-form-section"><h2>Marketplace Seller Agreement</h2><DocumentRow value={state.data.seller} status="Current Document" />{state.data.seller.copies.length ? state.data.seller.copies.map(row => <DocumentRow key={row.id} value={row} status="Signed" />) : <p>No signed seller agreement yet.</p>}</section><section className="account-form-section"><h2>Project Agreements</h2>{state.data.projects.length ? state.data.projects.map(row => <DocumentRow key={row.id} value={row} status="Accepted" />) : <p>No project agreements yet.</p>}</section><div className="actions"><button className="button subtle" disabled={page === 1 || state.loading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page}</span><button className="button subtle" disabled={!state.data.nextPage || state.loading} onClick={() => setPage(state.data!.nextPage!)}>More Agreements</button></div></>}</DataState></AccountPage>;
}
