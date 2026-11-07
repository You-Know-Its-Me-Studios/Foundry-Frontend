import { useId, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";

/** Inline selections remain part of the profile's existing unsaved draft. */
export function ProfileSelection({ label, values, onRemove, children, error, hint }: {
  label: string;
  values: { value: string; label: string }[];
  onRemove: (value: string) => void;
  children: ReactNode;
  error?: string;
  hint?: string;
}) {
  const id = useId();
  return <section className="profile-selection" aria-labelledby={id} data-field={label.toLowerCase()}>
    <h3 id={id}>{label}</h3>
    <div className="profile-selection-values">
      {values.map(item => <span className="profile-selection-chip" key={item.value}>{item.label}<button type="button" className="icon-button" aria-label={`Remove ${item.label}`} onClick={() => onRemove(item.value)}><X size={14} /></button></span>)}

    </div>
    {hint && <p className="small muted">{hint}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="profile-selection-options">{children}</div>
  </section>;
}
