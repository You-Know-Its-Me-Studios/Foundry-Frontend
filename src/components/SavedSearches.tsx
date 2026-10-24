import { useState } from "react";
import { Link } from "react-router-dom";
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
        className="button subtle small"
        to={`/sign-in?next=${encodeURIComponent(`/${kind}?${query}`)}`}
      >
        Save Search
      </Link>
    );
  return (
    <>
      <button className="button subtle small" onClick={() => setOpen(true)}>
        Save Search
      </button>
      {open && (
        <Modal title="Save Search" onClose={() => setOpen(false)}>
          <form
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
export function SavedSearchList() {
  const { data, services } = useApp(),
    task = useTask();
  if (!data.savedSearches.length)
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
      {data.savedSearches.map((s) => (
        <article className="activity-row" key={s.id}>
          <div className="grow">
            <h3>
              <Link to={`/${s.kind}?${s.query}`}>{s.name}</Link>
            </h3>
            <span className="small muted">
              {s.kind === "projects" ? "Projects" : "People"}
            </span>
          </div>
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
    </div>
  );
}
