import { useEffect, useRef, useState } from "react";
import { tool } from "../components/MembershipTools";
import type { CatalogFilter, ReportFilter } from "./custom-report-types";

type Page = { items: { id: string; label: string }[]; next: string | null };

export function ReportItemFilter({
  field,
  filter,
  onChange
}: {
  field: CatalogFilter;
  filter: ReportFilter;
  onChange: (values: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState<Page>({ items: field.values || [], next: null });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const generation = useRef(0);
  const labels = useRef(new Map((field.values || []).map(item => [item.id, item.label])));
  useEffect(() => {
    const current = ++generation.current;
    setBusy(true);
    const timer = setTimeout(() => {
      void tool<Page>(
        `/custom-reports/catalog/options?${new URLSearchParams({ field: field.id, q: search })}`
      )
        .then(result => {
          if (generation.current !== current) return;
          result.items.forEach(item => labels.current.set(item.id, item.label));
          setPage(result);
          setError("");
        })
        .catch(cause => {
          if (generation.current === current)
            setError(cause instanceof Error ? cause.message : "Items could not be loaded.");
        })
        .finally(() => {
          if (generation.current === current) setBusy(false);
        });
    }, 250);
    const scope = generation;
    return () => {
      clearTimeout(timer);
      scope.current++;
    };
  }, [field.id, search, retry]);
  async function more() {
    if (!page.next || busy) return;
    const current = generation.current;
    setBusy(true);
    try {
      const result = await tool<Page>(
        `/custom-reports/catalog/options?${new URLSearchParams({ field: field.id, q: search, after: page.next })}`
      );
      if (current !== generation.current) return;
      result.items.forEach(item => labels.current.set(item.id, item.label));
      setPage(previous => ({
        items: [
          ...new Map([...previous.items, ...result.items].map(item => [item.id, item])).values()
        ],
        next: result.next
      }));
      setError("");
    } catch (cause) {
      if (current === generation.current)
        setError(cause instanceof Error ? cause.message : "Items could not be loaded.");
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  const items = [
    ...filter.values
      .filter(id => !page.items.some(item => item.id === id))
      .map(id => ({ id, label: labels.current.get(id) || id })),
    ...page.items
  ];
  return (
    <div className="custom-report-item-filter">
      <input
        type="search"
        aria-label={`Search ${field.label.toLowerCase()}`}
        placeholder={`Search ${field.label.toLowerCase()}`}
        value={search}
        onChange={event => setSearch(event.target.value)}
      />
      <div className="custom-report-filter-choices" aria-busy={busy}>
        {items.map(item => (
          <label key={item.id}>
            <input
              type="checkbox"
              checked={filter.values.includes(item.id)}
              disabled={!filter.values.includes(item.id) && filter.values.length >= 20}
              onChange={event =>
                onChange(
                  event.target.checked
                    ? [...filter.values, item.id]
                    : filter.values.filter(id => id !== item.id)
                )
              }
            />
            <span>{item.label}</span>
          </label>
        ))}
        {!items.length && !busy && !error && <span>No matching items.</span>}
      </div>
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => setRetry(value => value + 1)}>
            Retry
          </button>
        </p>
      )}
      {page.next && (
        <button type="button" disabled={busy} onClick={() => void more()}>
          {busy ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
