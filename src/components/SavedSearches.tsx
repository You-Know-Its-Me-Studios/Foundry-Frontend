import { readData } from "../services/data";
import { useMembership, UpgradeLink } from "./MembershipTools";
import { useState } from "react";
import { useExpansion, expansionServices } from "../app/expansion";
import { DataState } from "./ExpansionUI";
import { Link } from "./ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { Empty, ErrorBox, Field, Modal } from "./ui";
import { SectionLoader } from "./loading/Loaders";
import { BookmarkSimple } from "@/components/icons";

export function SaveSearchButton({ kind, query }: { kind: "projects" | "people"; query: string }) {
  const { services } = useApp(),
    person = usePerson(),
    task = useTask();
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  if (!person)
    return (
      <Link
        className="button subtle small browse-toolbar-button"
        to={`/sign-in?next=${encodeURIComponent(`/${kind}?${query}`)}`}
      >
        <BookmarkSimple size={18} aria-hidden="true" />
        Save Search
      </Link>
    );
  return (
    <>
      <button className="button subtle small browse-toolbar-button" onClick={() => setOpen(true)}>
        <BookmarkSimple size={18} aria-hidden="true" />
        Save Search
      </button>
      {open && (
        <Modal title="Save Search" onClose={() => setOpen(false)}>
          <form
            className="form-stack"
            onSubmit={e => {
              e.preventDefault();
              void task.run(async () => {
                await services.library.saveSearch({ kind, query, name });
                setOpen(false);
              }, "Search saved.");
            }}
          >
            <Field label="Search Name" required>
              <input
                value={name}
                minLength={2}
                maxLength={80}
                required
                onChange={e => setName(e.target.value)}
              />
            </Field>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {"Save Search"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
/** onSelect lets a containing dialog close when a saved search is opened. */
export function SavedSearchList({
  kind,
  onSelect
}: {
  kind?: "projects" | "people";
  onSelect?: () => void;
}) {
  const { data, services } = useApp(),
    task = useTask();
  const membership = useMembership();
  const [page, setPage] = useState(1),
    [alertPage, setAlertPage] = useState(1);
  const query = {
    collection: "searches",
    page,
    pageSize: 20,
    ...(kind ? { searchKind: kind } : {})
  };
  const saved = useExpansion(`data:library:${JSON.stringify(query)}`, () =>
    readData("library", query)
  );
  const alerts = useExpansion(
    `saved-search-alerts:${data.session.profileId}:${kind || "all"}:${alertPage}`,
    () =>
      expansionServices.community.list("alerts", {
        mine: true,
        page: alertPage,
        pageSize: 20,
        ...(kind ? { kind } : {})
      }),
    { enabled: !!membership.data?.features["matching-alerts"] }
  );
  const searches = (saved.data?.savedSearches || []).filter(s => !kind || s.kind === kind);
  if (
    page === 1 &&
    alertPage === 1 &&
    !!saved.data &&
    !saved.error &&
    !alerts.loading &&
    !alerts.error &&
    !saved.data?.pages?.searches?.total &&
    !alerts.data?.total
  )
    return (
      <Empty
        title="No Saved Searches"
        body="Save a search to come back to your filters later."
        action={
          <Link className="button" to="/projects">
            Explore Projects
          </Link>
        }
      />
    );
  return (
    <div>
      <ErrorBox error={task.error} />
      {(saved.error || alerts.error) && (
        <div className="compact-load-error" role="alert">
          <span>Couldn’t load saved searches</span>
          <button
            className="button subtle small"
            onClick={() => {
              void saved.refresh();
              if (membership.data?.features["matching-alerts"]) void alerts.refresh();
            }}
          >
            Retry
          </button>
        </div>
      )}
      {saved.loading && !saved.data && <SectionLoader label="Loading saved searches…" />}

      {searches.map(s => (
        <article className="saved-search-row" key={s.id}>
          <div className="saved-search-summary">
            <h3>
              <Link className="saved-search-link" to={`/${s.kind}?${s.query}`} onClick={onSelect}>
                {s.name}
              </Link>
            </h3>
            <span className="small muted">{s.kind === "projects" ? "Projects" : "People"}</span>
          </div>
          <div className="saved-search-actions">
            {membership.data?.features["matching-alerts"] ? (
              <Link className="text-link" to={alertPath(s, alerts.data?.items)}>
                Matching Alert
              </Link>
            ) : (
              <UpgradeLink feature="matching-alerts">Matching alerts · Solo+</UpgradeLink>
            )}
            <button
              type="button"
              className="button subtle small"
              disabled={task.pending}
              onClick={() => void task.run(() => services.library.removeSearch(s.id))}
            >
              Remove Search
            </button>
          </div>
        </article>
      ))}
      <DataState
        loading={alerts.loading}
        hasData={alerts.data !== undefined}
        error={undefined}
        retry={() => void alerts.refresh()}
      >
        {alerts.data?.items
          .filter(
            a =>
              (!kind || a.kind === kind) &&
              !searches.some(
                s => s.kind === a.kind && canonicalQuery(s.query) === canonicalQuery(a.query)
              )
          )
          .map(a => (
            <article className="saved-search-row" key={a.id}>
              <div className="saved-search-summary">
                <h3>
                  <Link
                    className="saved-search-link"
                    to={`/${a.kind}?${a.query}`}
                    onClick={onSelect}
                  >
                    {a.title}
                  </Link>
                </h3>
                <span className="small muted">
                  Matching Alert · {a.enabled ? "Enabled" : "Paused"}
                </span>
              </div>
              <div className="saved-search-actions">
                <Link
                  className="text-link"
                  to={`/workspace/editor/alerts/${a.id}?returnTo=${encodeURIComponent(`/${a.kind}?${a.query}`)}`}
                >
                  Edit Alert
                </Link>
              </div>
            </article>
          ))}
      </DataState>
      {!!saved.data?.pages?.searches && (page > 1 || saved.data.pages.searches.total > 20) && (
        <nav className="actions" aria-label="Saved Search Pages">
          <button
            className="button subtle small"
            disabled={page === 1 || saved.loading}
            onClick={() => setPage(page - 1)}
          >
            Previous Searches
          </button>
          <span>Page {page}</span>
          <button
            className="button subtle small"
            disabled={page * 20 >= saved.data.pages.searches.total || saved.loading}
            onClick={() => setPage(page + 1)}
          >
            More Searches
          </button>
        </nav>
      )}
      {!!alerts.data && (alertPage > 1 || alerts.data.total > 20) && (
        <nav className="actions" aria-label="Matching Alert Pages">
          <button
            className="button subtle small"
            disabled={alertPage === 1 || alerts.loading}
            onClick={() => setAlertPage(alertPage - 1)}
          >
            Previous Alerts
          </button>
          <span>Page {alertPage}</span>
          <button
            className="button subtle small"
            disabled={alertPage * 20 >= alerts.data.total || alerts.loading}
            onClick={() => setAlertPage(alertPage + 1)}
          >
            More Alerts
          </button>
        </nav>
      )}
    </div>
  );
}
function canonicalQuery(query: string) {
  const p = new URLSearchParams(query);
  p.delete("page");
  p.sort();
  return p.toString();
}
function alertPath(
  s: { kind: "projects" | "people"; query: string; name: string },
  alerts?: { id: string; kind: "projects" | "people"; query: string }[]
) {
  const existing = alerts?.find(
    a => a.kind === s.kind && canonicalQuery(a.query) === canonicalQuery(s.query)
  );
  return `/workspace/editor/alerts/${existing?.id || "new"}?kind=${s.kind}&query=${encodeURIComponent(s.query)}&title=${encodeURIComponent(s.name)}&returnTo=${encodeURIComponent(`/${s.kind}?${s.query}`)}`;
}
export function SavedSearchAccess({ kind }: { kind: "projects" | "people" }) {
  const [open, setOpen] = useState(false);
  const person = usePerson();
  // The same read as the list's first page, so the two share one cached result.
  const query = { collection: "searches", page: 1, pageSize: 20, searchKind: kind };
  const saved = useExpansion(`data:library:${JSON.stringify(query)}`, () => readData("library", query), {
    enabled: !!person
  });
  // The button appears once the member has a saved search to open.
  const count = (saved.data?.savedSearches || []).filter(search => search.kind === kind).length;
  if (!person || !count) return null;
  return (
    <>
      <button className="button subtle small browse-toolbar-button" onClick={() => setOpen(true)}>
        Saved Searches
      </button>
      {open && (
        <Modal title="Saved Searches & Alerts" onClose={() => setOpen(false)}>
          <SavedSearchList kind={kind} onSelect={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}
