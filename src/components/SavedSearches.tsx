import { useMembership, UpgradeLink } from "./MembershipTools";
import { useState } from "react";
import { useExpansion, expansionServices } from "../app/expansion";
import { DataState } from "./ExpansionUI";
import { Link } from "./ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { Empty, ErrorBox, Field, Modal, Pending } from "./ui";

export function SaveSearchButton({
  kind,
  query,
}: {
  kind: "projects" | "people";
  query: string;
}) {
  const { services } = useApp(),
    person = usePerson(),
    task = useTask();
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  if (!person)
    return (
      <Link
        className="button small"
        to={`/sign-in?next=${encodeURIComponent(`/${kind}?${query}`)}`}
      >
        Save Search
      </Link>
    );
  return (
    <>
      <button className="button small" onClick={() => setOpen(true)}>
        Save Search
      </button>
      {open && (
        <Modal title="Save Search" onClose={() => setOpen(false)}>
          <form
            className="form-stack"
            onSubmit={(e) => {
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
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {task.pending ? <Pending /> : "Save Search"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function SavedSearchList({ kind }: { kind?: "projects" | "people" }) {
  const { data, services } = useApp(),
    task = useTask();
  const membership = useMembership();
  const alerts = useExpansion(
    `saved-search-alerts:${data.session.profileId}`,
    () =>
      expansionServices.community.list("alerts", { mine: true, pageSize: 100 }),
    { enabled: !!membership.data?.features["matching-alerts"] },
  );
  const searches = data.savedSearches.filter((s) => !kind || s.kind === kind);
  if (
    !alerts.loading &&
    !alerts.error &&
    !searches.length &&
    !alerts.data?.items.length
  )
    return (
      <Empty
        title="No Saved Searches"
        body="Save a discovery search to revisit its filters."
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
      {!membership.data?.features["matching-alerts"] && <p>Saved searches are free. Plus delivers new matching people and projects. <UpgradeLink feature="matching-alerts" /></p>}
      {searches.map((s) => (
        <article className="activity-row" key={s.id}>
          <div className="grow">
            <h3>
              <Link to={`/${s.kind}?${s.query}`}>{s.name}</Link>
            </h3>
            <span className="small muted">
              {s.kind === "projects" ? "Projects" : "People"}
            </span>
          </div>
          <>{membership.data?.features["matching-alerts"] ? <Link className="text-link" to={alertPath(s, alerts.data?.items)}>Matching Alert</Link> : <UpgradeLink feature="matching-alerts">Matching alerts · Plus</UpgradeLink>}</>
          <button
            className="button subtle small"
            disabled={task.pending}
            onClick={() =>
              void task.run(() => services.library.removeSearch(s.id))
            }
          >
            Remove Search
          </button>
        </article>
      ))}
      <DataState
        loading={alerts.loading} hasData={alerts.data !== undefined}
        error={alerts.error}
        retry={() => void alerts.refresh()}
      >
        {alerts.data?.items
          .filter(
            (a) =>
              (!kind || a.kind === kind) &&
              !searches.some(
                (s) =>
                  s.kind === a.kind &&
                  canonicalQuery(s.query) === canonicalQuery(a.query),
              ),
          )
          .map((a) => (
            <article className="activity-row" key={a.id}>
              <div className="grow">
                <Link to={`/${a.kind}?${a.query}`}>{a.title}</Link>
                <p>Matching Alert · {a.enabled ? "Enabled" : "Paused"}</p>
              </div>
              <Link
                className="text-link"
                to={`/workspace/editor/alerts/${a.id}?returnTo=${encodeURIComponent(`/${a.kind}?${a.query}`)}`}
              >
                Edit Alert
              </Link>
            </article>
          ))}
      </DataState>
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
  alerts?: { id: string; kind: "projects" | "people"; query: string }[],
) {
  const existing = alerts?.find(
    (a) =>
      a.kind === s.kind && canonicalQuery(a.query) === canonicalQuery(s.query),
  );
  return `/workspace/editor/alerts/${existing?.id || "new"}?kind=${s.kind}&query=${encodeURIComponent(s.query)}&title=${encodeURIComponent(s.name)}&returnTo=${encodeURIComponent(`/${s.kind}?${s.query}`)}`;
}
export function SavedSearchAccess({ kind }: { kind: "projects" | "people" }) {
  const [open, setOpen] = useState(false);
  const person = usePerson();
  if (!person) return null;
  return (
    <>
      <button className="button subtle small" onClick={() => setOpen(true)}>
        Saved Searches
      </button>
      {open && (
        <Modal title="Saved Searches & Alerts" onClose={() => setOpen(false)}>
          <SavedSearchList kind={kind} />
        </Modal>
      )}
    </>
  );
}
