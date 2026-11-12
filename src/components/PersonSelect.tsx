import { useEffect, useState } from "react";
import { useExpansion } from "../app/expansion";
import { readData } from "../services/data";
import { useFieldControl } from "./ui";
import { InlineLoader } from "./loading/Loaders";

/** Bounded member lookup; opening a form does not download the member directory. */
export function PersonSelect({
  value,
  onChange,
  exclude,
  required = false,
  disabled = false
}: {
  value: string;
  onChange: (id: string) => void;
  exclude?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const field = useFieldControl();
  const [draft, setDraft] = useState(""),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(draft.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [draft]);
  const state = useExpansion(`data:options:profiles:${query}:${page}`, () =>
    readData("options", { collection: "profiles", q: query, page, pageSize: 20 })
  );
  const selected = useExpansion(
    `data:options:profile:${value}`,
    () => readData("options", { collection: "profiles", targetId: value }),
    { enabled: !!value }
  );
  const choices = new Map(
    [...(state.data?.profiles || []), ...(selected.data?.profiles || [])]
      .filter(person => person.id !== exclude)
      .map(person => [person.id, person])
  );
  const pagination = state.data?.pages.profiles;
  return (
    <div className="content-stack">
      <input
        aria-label="Search Members"
        aria-describedby={field?.["aria-describedby"]}
        aria-invalid={field?.["aria-invalid"]}
        placeholder="Search name or handle"
        value={draft}
        onChange={event => setDraft(event.target.value)}
        disabled={disabled}
      />
      <select
        {...field}
        aria-label={field ? undefined : "Choose a Member"}
        value={value}
        onChange={event => onChange(event.target.value)}
        required={required}
        aria-required={required || undefined}
        disabled={disabled || state.loading}
      >
        <option value="">Choose a Member</option>
        {[...choices.values()].map(person => (
          <option key={person.id} value={person.id}>
            {person.name} · @{person.handle}
          </option>
        ))}
      </select>
      {(state.error || selected.error) && (
        <>
          <p role="alert">{(state.error || selected.error)?.message}</p>
          <button type="button" className="text-link" onClick={() => void state.refresh()}>
            Retry Member Search
          </button>
        </>
      )}
      {state.loading && (
        <p>
          <InlineLoader status label="Loading Members…" />
        </p>
      )}
      {pagination && pagination.total > pagination.pageSize && (
        <div className="actions">
          <button
            type="button"
            className="text-link"
            disabled={state.loading || page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous Members
          </button>
          <span>
            Page {page} of {Math.ceil(pagination.total / pagination.pageSize)}
          </span>
          <button
            type="button"
            className="text-link"
            disabled={state.loading || page * pagination.pageSize >= pagination.total}
            onClick={() => setPage(page + 1)}
          >
            More Members
          </button>
        </div>
      )}
    </div>
  );
}
