import { useRef, useState } from "react";

/** Toggle chips for a short list of common choices, plus an optional field for others. */
export function ChipPicker({
  label,
  choices,
  value,
  onChange,
  required = false,
  other,
  name
}: {
  label: string;
  choices: { value: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
  required?: boolean;
  /** Suggestions for the "add another" field; omit to allow only the listed choices. */
  other?: string[];
  name?: string;
}) {
  const [draft, setDraft] = useState("");
  const listId = useRef(`chip-options-${crypto.randomUUID()}`).current;
  const extra = value.filter(item => !choices.some(choice => choice.value === item));
  const toggle = (item: string) =>
    onChange(value.includes(item) ? value.filter(v => v !== item) : [...value, item]);
  const add = () => {
    const next = draft.trim();
    if (next && !value.includes(next)) onChange([...value, next]);
    setDraft("");
  };
  return (
    <fieldset className="project-chip-picker" data-field={name}>
      <legend className="field-label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </legend>
      <div className="project-chips">
        {[...choices, ...extra.map(item => ({ value: item, label: item }))]
          .sort((a, b) =>
            a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
          )
          .map(choice => (
            <button
              key={choice.value}
              type="button"
              className="project-chip"
              aria-pressed={value.includes(choice.value)}
              onClick={() => toggle(choice.value)}
            >
              {choice.label}
            </button>
          ))}
      </div>
      {other && (
        <div className="project-chip-other">
          <input
            value={draft}
            list={listId}
            placeholder="Add another"
            aria-label={`Add another ${label}`}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <datalist id={listId}>
            {other.map(item => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <button type="button" className="button subtle small" onClick={add}>
            Add
          </button>
        </div>
      )}
    </fieldset>
  );
}
