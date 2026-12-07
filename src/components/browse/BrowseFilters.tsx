import { useEffect, useId, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { CaretDown } from "@/components/icons";
import { DISCIPLINE_OPTIONS } from "../../domain/collaboration";
import { Link } from "../ApplicationNavigation";

export type QuickFilter = { label: string; params: Readonly<Record<string, string>> };
/** One row of shortcuts into filters the page already reads from its address. A shortcut sets
 * every parameter in `keys` (removing the ones it leaves out) and keeps the rest, so each one is
 * a shareable link and Back returns to the previous selection. */
export function BrowseQuickFilters({
  label,
  keys,
  options,
  onSelect
}: {
  label: string;
  keys: readonly string[];
  options: readonly QuickFilter[];
  /** Lets a page discard unsettled input that would otherwise overwrite the chosen shortcut. */
  onSelect?: (option: QuickFilter) => void;
}) {
  const [params] = useSearchParams();
  const current = (key: string) => (params.get(key) || "").trim().toLowerCase();
  return (
    <nav className="browse-quick-filters" aria-label={label}>
      {options.map(option => {
        const next = new URLSearchParams(params);
        keys.forEach(key => next.delete(key));
        next.delete("page");
        Object.entries(option.params).forEach(([key, value]) => next.set(key, value));
        const search = next.toString();
        const active = keys.every(key => current(key) === (option.params[key] || "").toLowerCase());
        return (
          <Link
            key={option.label}
            to={{ search: search ? `?${search}` : "" }}
            preventScrollReset
            aria-current={active ? "page" : undefined}
            onClick={event => {
              // A modified or middle click opens a new tab and leaves this page as it is.
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              onSelect?.(option);
            }}
          >
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BrowseFilterSection({
  label,
  count = 0,
  children,
  open = true
}: {
  label: string;
  count?: number;
  children: ReactNode;
  open?: boolean;
}) {
  const [expanded, setExpanded] = useState(open);
  return (
    <details
      className="browse-filter-section"
      open={expanded}
      onToggle={event => setExpanded(event.currentTarget.open)}
    >
      <summary>
        <span>{label}</span>
        {count > 0 && <span className="browse-filter-count">{count}</span>}
        <CaretDown size={16} aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}

type Choices = {
  label: string;
  options: readonly { value: string; label: string; group?: string }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  searchable?: boolean;
  resetKey?: number;
  sort?: boolean;
};
export function BrowseChoices({
  label,
  options,
  value,
  onChange,
  searchable = false,
  resetKey,
  sort = true
}: Choices) {
  const [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState(false),
    id = useId();
  useEffect(() => {
    setQuery("");
    setExpanded(false);
  }, [resetKey]);
  const ordered = sort
    ? [...options].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
      )
    : options;
  const matching = ordered.filter(option =>
    `${option.label} ${option.group || ""}`.toLowerCase().includes(query.toLowerCase())
  );
  // Long lists show five options (plus any chosen) so the filters below stay in view.
  const visible =
    options.length <= 5 || expanded || query
      ? matching
      : matching.filter((option, index) => index < 5 || value.includes(option.value));
  return (
    <BrowseFilterSection label={label} count={value.length}>
      {options.length > 12 && searchable && (
        <input
          className="browse-option-search"
          type="search"
          aria-label={`Search ${label}`}
          aria-controls={id}
          placeholder="Search Options"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      )}
      <div className="browse-options" id={id}>
        {visible.map(option => (
          <label key={option.value}>
            <input
              type="checkbox"
              checked={value.includes(option.value)}
              onChange={event => {
                onChange(
                  event.target.checked
                    ? [...value, option.value]
                    : value.filter(item => item !== option.value)
                );
                if (event.target.checked) setQuery("");
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {!matching.length && <p className="browse-filter-empty">No Matching Options</p>}
      <div className="browse-filter-actions">
        {options.length > 5 && !query && matching.length > 5 && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-controls={id}
          >
            {expanded ? "Show Fewer" : "Show All"}
          </button>
        )}
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} aria-label={`Clear ${label}`}>
            Clear
          </button>
        )}
      </div>
    </BrowseFilterSection>
  );
}

export function BrowseDisciplines({
  includeLegacy = false,
  ...props
}: Omit<Choices, "options" | "label"> & {
  includeLegacy?: boolean;
  label?: string;
}) {
  return (
    <BrowseChoices
      {...props}
      label={props.label || "Disciplines"}
      searchable
      options={
        includeLegacy
          ? [
              ...DISCIPLINE_OPTIONS,
              { value: "AI workflows", label: "AI Workflows", group: "Other" }
            ]
          : DISCIPLINE_OPTIONS
      }
    />
  );
}
