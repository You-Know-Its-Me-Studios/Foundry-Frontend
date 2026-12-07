import { useEffect, useId, useMemo, useRef, useState } from "react";
import { X } from "@/components/icons";

import { enumLabel, uiLabel } from "../domain/labels";
import { Field } from "./ui";

const compareLabels = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

export function MultiSelect({
  label,
  options,
  value,
  onChange,
  searchable = false,
  allowCustom = false,
  resetKey,
  name,
  error,
  hint,
  required,
  collapsible = true,
  sort = true
}: {
  label: string;
  searchable?: boolean;
  allowCustom?: boolean;
  resetKey?: number;
  name?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Show only the chosen values until "Edit / Search" opens the options. */
  collapsible?: boolean;
  /** Sort groups and options alphabetically by label (default true). */
  sort?: boolean;
  options: readonly { value: string; label: string; group?: string }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(!collapsible);
  const searchId = useId();
  useEffect(() => setQuery(""), [resetKey]);
  const orderedOptions = useMemo(() => {
    if (!sort) return options;
    return [...options].sort((a, b) => {
      const groupDiff = compareLabels(a.group || "", b.group || "");
      return groupDiff !== 0 ? groupDiff : compareLabels(a.label, b.label);
    });
  }, [options, sort]);
  const visible = orderedOptions.filter(
    o => !query || `${o.label} ${o.group || ""}`.toLowerCase().includes(query.toLowerCase())
  );
  const groups = new Map<string, typeof visible>();
  for (const option of visible) {
    const group = option.group || "";
    const items = groups.get(group);
    if (items) items.push(option);
    else groups.set(group, [option]);
  }
  const [selected, setSelected] = useState<readonly string[]>(value);
  const selectionKey = JSON.stringify(value);
  const externalValue = useRef(value);
  externalValue.current = value;
  useEffect(() => {
    setSelected(externalValue.current);
  }, [selectionKey]);
  const choose = (next: string[]) => {
    setSelected(next);
    onChange(next);
  };
  const labelFor = (val: string) =>
    options.find(o => o.value === val)?.label || enumLabel(val);
  const displayedSelected = sort
    ? [...selected].sort((a, b) => compareLabels(labelFor(a), labelFor(b)))
    : selected;
  const choice = (option: (typeof visible)[number]) => (
    <label
      key={option.value}
      className={`choice-chip ${selected.includes(option.value) ? "selected" : ""}`}
    >
      <input
        type="checkbox"
        checked={selected.includes(option.value)}
        onChange={event => {
          choose(
            event.target.checked
              ? [...selected, option.value]
              : selected.filter(value => value !== option.value)
          );
          if (event.target.checked) setQuery("");
        }}
      />
      <span>{option.label}</span>
    </label>
  );
  const choices = (
    <>
      {/* Long lists get a filter; every option stays rendered while the filter is empty. */}
      {(options.length > 10 || (searchable && allowCustom)) && (
        <Field label={`Search ${label}`} labelHidden={true}>
          <input
            type="search"
            placeholder={"Search Options"}
            value={query}
            onChange={e => setQuery(e.target.value)}
            aria-controls={searchId}
            onKeyDown={e => {
              if (
                e.key === "Enter" &&
                !e.defaultPrevented &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229 &&
                !e.altKey &&
                !e.ctrlKey &&
                !e.metaKey
              ) {
                e.preventDefault();
                if (
                  allowCustom &&
                  query.trim() &&
                  !selected.some(v => v.toLowerCase() === query.trim().toLowerCase())
                ) {
                  choose([...selected, query.trim()]);
                  setQuery("");
                }
              }
            }}
          />
        </Field>
      )}
      {allowCustom &&
        query.trim() &&
        !selected.some(v => v.toLowerCase() === query.trim().toLowerCase()) && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              choose([...selected, query.trim()]);
              setQuery("");
            }}
          >
            Add “{query.trim()}”
          </button>
        )}
      {query && !visible.length && !allowCustom && (
        <p className="small muted">No matching options.</p>
      )}
      <div
        className={`multi-select-options${options.length > 10 ? " is-long" : ""}`}
        id={searchId}
      >
        {Array.from(groups, ([group, items]) =>
          group ? (
            <fieldset className="multi-select-group" key={group}>
              <legend>{group}</legend>
              <div className="option-grid">{items.map(choice)}</div>
            </fieldset>
          ) : (
            <div className="option-grid" key="ungrouped">
              {items.map(choice)}
            </div>
          )
        )}
      </div>
    </>
  );
  return (
    <fieldset
      className={`multi-select ${searchable ? "searchable" : ""} ${open ? "is-open" : ""} ${error ? "field-invalid" : ""}`}
      data-field={name}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? searchId + "-error" : undefined}
    >
      <legend>
        {uiLabel(label)}
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </legend>
      {hint && (
        <p className="small muted" id={searchId + "-hint"}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={searchId + "-error"}>
          {error}
        </p>
      )}
      {collapsible && (
        <div className="multi-select-summary">
          <span className="small muted">
            {selected.length ? `${selected.length} selected` : "None selected"}
          </span>
          <button
            type="button"
            className="button subtle small multi-select-toggle"
            aria-expanded={open}
            aria-controls={searchId}
            onClick={() => {
              setOpen(current => !current);
              setQuery("");
            }}
          >
            {open ? "Done" : "+ Edit / Search"}
          </button>
        </div>
      )}
      {open && choices}
      {(open || displayedSelected.length > 0) && (
        <div className={`selected-values${displayedSelected.length === 0 ? " is-empty" : ""}`}>
          {displayedSelected.length > 0 ? (
            displayedSelected.map(v => (
              <span key={v}>
                {labelFor(v)}
                <button
                  type="button"
                  aria-label={`Remove ${options.find(o => o.value === v)?.label || v}`}
                  onClick={() => {
                    choose(selected.filter(x => x !== v));
                  }}
                >
                  <X size={13} />
                </button>
              </span>
            ))
          ) : (
            <span className="selected-values-empty small muted">No options selected yet</span>
          )}
        </div>
      )}
    </fieldset>
  );
}
