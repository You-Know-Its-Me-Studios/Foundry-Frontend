import { createElement, useEffect, useRef, useState } from "react";
import { ErrorBox, Pending } from "./ui";
export type VerificationSession = { session_id: string; client_secret: string; methods: string[] };
let loading: Promise<void> | undefined;
function loadWidget() {
  if (customElements.get("stile-frame")) return Promise.resolve();
  if (!loading) loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://js.stile.id/v1/stile.js"; script.async = true;
    const timer = window.setTimeout(() => { script.remove(); reject(new Error("Verification could not load. Retry shortly.")); }, 20000);
    script.onload = () => { customElements.whenDefined("stile-frame").then(() => { clearTimeout(timer); resolve(); }); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Verification could not load. Retry shortly.")); };
    document.head.appendChild(script);
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
export function StileVerification({ session, onUpdate, onCancel }: { session: VerificationSession; onUpdate: () => void; onCancel: () => void }) {
  const frame = useRef<HTMLElement>(null), callbacks = useRef({ onUpdate, onCancel });
  callbacks.current = { onUpdate, onCancel };
  const [ready, setReady] = useState(false), [error, setError] = useState<Error>(), [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setError(undefined);
    void loadWidget().then(() => { if (active) setReady(true); }).catch(error => { if (active) setError(error); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => {
    const element = frame.current; if (!element || !ready) return;
    const update = () => callbacks.current.onUpdate();
    const cancel = () => callbacks.current.onCancel();
    for (const name of ["stile:verified", "stile:review", "stile:error"]) element.addEventListener(name, update);
    element.addEventListener("stile:cancel", cancel);
    return () => { for (const name of ["stile:verified", "stile:review", "stile:error"]) element.removeEventListener(name, update); element.removeEventListener("stile:cancel", cancel); };
  }, [ready, session.session_id]);
  if (error) return <><ErrorBox error={error} variant="inline" /><button type="button" className="text-link" onClick={() => setRetry(value => value + 1)}>Retry</button></>;
  if (!ready) return <Pending label="Opening Verification…" />;
  return createElement("stile-frame", { ref: frame, mode: "inline", "session-id": session.session_id, "client-secret": session.client_secret, methods: session.methods.join(","), height: "520", variant: "dark", "aria-label": "Identity Verification" });
}
