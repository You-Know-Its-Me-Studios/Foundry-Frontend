import { useId, useState, type ReactNode } from "react";
import { Plus, X } from "@phosphor-icons/react";
import { Modal } from "./ui";

/** The picker edits its parent's draft; closing it never implies a saved profile. */
export function ProfileSelection({ label, values, onRemove, children, error, hint }: {
  label: string;
  values: { value: string; label: string }[];
  onRemove: (value: string) => void;
  children: ReactNode;
  error?: string;
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <section className="profile-selection" aria-labelledby={id} data-field={label.toLowerCase()}>
    <h3 id={id}>{label}</h3>
    <div className="profile-selection-values">
      {values.map(item => <span className="profile-selection-chip" key={item.value}>{item.label}<button type="button" className="icon-button" aria-label={`Remove ${item.label}`} onClick={() => onRemove(item.value)}><X size={14} /></button></span>)}
      <button type="button" className="button subtle small" aria-haspopup="dialog" onClick={() => setOpen(true)}><Plus size={15} />Add {label === "Disciplines" ? "Discipline" : label === "Skills" ? "Skill" : "Tool"}</button>
    </div>
    {hint && <p className="small muted">{hint}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {open && <Modal title={`Choose ${label}`} onClose={() => setOpen(false)}>{children}<div className="actions end"><button type="button" className="button" onClick={() => setOpen(false)}>Done</button></div></Modal>}
  </section>;
}
