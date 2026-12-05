import { AccountPage } from "../app/AccountLayout";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { request, API_BASE } from "../services/api";
import { applicationUrl } from "../services/application";
import { useState } from "react";
import "./foundry-workspace.css";
import "./foundry-settings.css";
type Copy = {
  id: string;
  policyId?: string;
  title?: string;
  role?: string;
  version?: string | number;
  at?: string;
  method?: string;
  url: string;
};
type Documents = {
  page: number;
  nextPage: number | null;
  commercial: Copy[];
  accepted: Copy[];
  seller: Copy & { copies: Copy[] };
  projects: Copy[];
};
function DocumentRow({
  value,
  status,
  state
}: {
  value: Copy;
  status: string;
  state: "Accepted" | "Signed";
}) {
  const url = applicationUrl(`${API_BASE}${value.url}`),
    separator = url.includes("?") ? "&" : "?";
  return (
    <article className="agreement-document">
      <div>
        <h3>
          {value.title || "Seller Agreement"}
          {value.role ? ` · ${value.role}` : ""}
        </h3>
        <p>
          {value.version ? `Version ${value.version} · ` : ""}
          {status}
          {value.at ? ` · ${new Date(value.at).toLocaleDateString()}` : ""}
        </p>
      </div>
      <span className="badge active">{state}</span>
      <div className="actions">
        <a
          className="text-link small"
          href={`${url}${separator}view=1`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View
        </a>
        <a
          className="text-link small agreement-download"
          href={`${url}${separator}download=1`}
          download
        >
          Download
        </a>
      </div>
    </article>
  );
}
export function Agreements() {
  const [page, setPage] = useState(1);
  const state = useExpansion(`agreement-documents:${page}`, () =>
    request<Documents>(`/agreements/documents?page=${page}`)
  );
  const rows = state.data
    ? [
        ...state.data.accepted
          .filter(row => !state.data?.commercial?.some(signed => signed.policyId === row.id))
          .map(row => ({
            ...row,
            status: "Accepted",
            state: "Accepted" as const,
            key: `policy:${row.id}`
          })),
        ...(state.data.commercial || []).map(row => ({
          ...row,
          status: "Signed",
          state: "Signed" as const,
          key: `commercial:${row.id}`
        })),
        ...state.data.seller.copies.map(row => ({
          ...row,
          title: "Marketplace Seller Agreement",
          status: row.method === "clickwrap" ? "Accepted electronically" : "Signed",
          state: row.method === "clickwrap" ? ("Accepted" as const) : ("Signed" as const),
          key: `seller:${row.id}`
        })),
        ...state.data.projects.map(row => ({
          ...row,
          status: "Accepted",
          state: "Accepted" as const,
          key: `project:${row.id}`
        }))
      ].sort((a, b) => (b.at || "").localeCompare(a.at || ""))
    : [];
  return (
    <AccountPage
      title="Agreements"
      body="Review your accepted and signed agreements."
      className="foundry-agreements"
    >
      <section className="account-form-section your-agreements">
        <h2>Your Agreements</h2>
        <DataState
          loadingLabel="Loading Agreements…"
          loading={state.loading}
          error={state.error}
          hasData={!!state.data}
          retry={() => void state.refresh()}
        >
          {state.data && (
            <>
              <div className="agreement-list">
                {rows.map(row => (
                  <DocumentRow
                    key={row.key}
                    value={row}
                    status={row.status}
                    state={row.state}
                  />
                ))}
              </div>
              {(page > 1 || state.data.nextPage) && (
                <nav className="actions" aria-label="Agreement Pages">
                  <button
                    className="button subtle small"
                    disabled={page === 1 || state.loading}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span>Page {page}</span>
                  <button
                    className="button subtle small"
                    disabled={!state.data.nextPage || state.loading}
                    onClick={() => setPage(state.data!.nextPage!)}
                  >
                    More Agreements
                  </button>
                </nav>
              )}
            </>
          )}
        </DataState>
      </section>
    </AccountPage>
  );
}
