import { useEffect, useRef, useState } from "react";
import { usePerson } from "../app/state";

type SavedDraft = { clientId: string; fields: Record<string, string | boolean> };
/** Per-account, per-version drafts survive moving between Foundry and Alloy in this tab. */
export function useFormDraft(scope: string) {
  const person = usePerson(), key = `foundry:work-form:${person?.id}:${scope}`;
  const formRef = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState<SavedDraft>(() => {
    try { const text = sessionStorage.getItem(key); if (text) { const value = JSON.parse(text); if (typeof value.clientId === "string" && value.fields && typeof value.fields === "object") return value; } } catch { /* Storage may be unavailable; the form still works. */ }
    return { clientId: crypto.randomUUID(), fields: {} };
  });
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    for (const element of Array.from(formRef.current?.elements || [])) {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) continue;
      const value = saved.fields[element.name];
      if (element instanceof HTMLInputElement && element.type === "checkbox" && typeof value === "boolean") element.checked = value;
      else if (typeof value === "string") element.value = value;
    }
  }, [key]);
  function save() {
    const fields: SavedDraft["fields"] = {};
    for (const element of Array.from(formRef.current?.elements || [])) {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) || !element.name) continue;
      fields[element.name] = element instanceof HTMLInputElement && element.type === "checkbox" ? element.checked : element.value;
    }
    try { sessionStorage.setItem(key, JSON.stringify({ clientId: saved.clientId, fields })); setStorageError(false); } catch { setStorageError(true); }
  }
  function clear() {
    try { sessionStorage.removeItem(key); } catch { setStorageError(true); }
    formRef.current?.reset(); setSaved({ clientId: crypto.randomUUID(), fields: {} });
  }
  return { formRef, clientId: saved.clientId, save, clear, storageError };
}
