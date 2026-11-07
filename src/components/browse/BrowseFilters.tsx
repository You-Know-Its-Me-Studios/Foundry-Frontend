import { useEffect, useId, useState, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { DISCIPLINE_OPTIONS } from "../../domain/collaboration";

export function BrowseFilterSection({
  label,
  count = 0,
  children,
  open = true,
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
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>
        <span>{label}</span>
        {count > 0 && <span className="browse-filter-count">{count}</span>}
        <CaretDown size={12} />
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
};
export function BrowseChoices({
  label,
  options,
  value,
  onChange,
  searchable = false,
  resetKey,
}: Choices) {
  const [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState(false),
    id = useId();
  useEffect(() => {
    setQuery("");
    setExpanded(false);
  }, [resetKey]);
  const matching = options.filter((option) =>
    `${option.label} ${option.group || ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const visible =
    options.length <= 12 || expanded || query
      ? matching
      : matching.filter(
          (option, index) => index < 6 || value.includes(option.value),
        );
  return (
    <BrowseFilterSection label={label} count={value.length}>
      {(options.length > 12 && searchable) && (
        <input
          className="browse-option-search"
          type="search"
          aria-label={`Search ${label}`}
          aria-controls={id}
          placeholder="Search Options"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <div className="browse-options" id={id}>
        {visible.map((option) => (
          <label key={option.value}>
            <input
              type="checkbox"
              checked={value.includes(option.value)}
              onChange={(event) => {
                onChange(
                  event.target.checked
                    ? [...value, option.value]
                    : value.filter((item) => item !== option.value),
                );
                if (event.target.checked) setQuery("");
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {!matching.length && (
        <p className="browse-filter-empty">No Matching Options</p>
      )}
      <div className="browse-filter-actions">
        {options.length > 12 && !query && matching.length > 6 && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-controls={id}
          >
            {expanded ? "Show Less" : "Show More"}
          </button>
        )}
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            aria-label={`Clear ${label}`}
          >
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
              { value: "AI workflows", label: "AI Workflows", group: "Other" },
            ]
          : DISCIPLINE_OPTIONS
      }
    />
  );
}
