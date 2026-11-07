import { createElement, useEffect, useLayoutEffect, useRef, useState } from "react";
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
export function StileVerification({ session, onUpdate, onCancel, fillAvailable = false }: { session: VerificationSession; onUpdate: () => void; onCancel: () => void; fillAvailable?: boolean }) {
  const frame = useRef<HTMLElement>(null), callbacks = useRef({ onUpdate, onCancel });
  const space = useRef<HTMLDivElement>(null);
  callbacks.current = { onUpdate, onCancel };
  const [ready, setReady] = useState(false), [error, setError] = useState<Error>(), [retry, setRetry] = useState(0);
  const [height, setHeight] = useState<number>();
  const frameReady = ready && (!fillAvailable || height !== undefined);
  useLayoutEffect(() => {
    if (!fillAvailable || height !== undefined || !space.current) return;
    const element = space.current;
    // The public launcher reads height when it mounts. Measure after the modal's
    // flex layout, without rebuilding an active camera/session on later renders.
    const measure = () => {
      if (element.clientHeight > 0) {
        // Inline chrome: 16px branding line + 10px gap + two 1px frame borders.
        setHeight(Math.max(1, Math.floor(element.clientHeight) - 28));
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [fillAvailable, height]);
  useEffect(() => {
    let active = true; setError(undefined);
    void loadWidget().then(() => { if (active) setReady(true); }).catch(error => { if (active) setError(error); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => {
    const element = frame.current; if (!element || !frameReady) return;
    const update = () => callbacks.current.onUpdate();
    const cancel = () => callbacks.current.onCancel();
    for (const name of ["stile:verified", "stile:review", "stile:error"]) element.addEventListener(name, update);
    element.addEventListener("stile:cancel", cancel);
    return () => { for (const name of ["stile:verified", "stile:review", "stile:error"]) element.removeEventListener(name, update); element.removeEventListener("stile:cancel", cancel); };
  }, [frameReady, session.session_id]);
  const content = error ? <><ErrorBox error={error} variant="inline" /><button type="button" className="text-link" onClick={() => { if (fillAvailable) setHeight(undefined); setRetry(value => value + 1); }}>Retry</button></>
    : !frameReady ? <Pending label="Opening Verification…" />
    : createElement("stile-frame", { ref: frame, mode: "inline", "session-id": session.session_id, "client-secret": session.client_secret, methods: session.methods.join(","), height: String(fillAvailable ? height : 520), ...(fillAvailable ? { "min-height": "1" } : {}), variant: "dark", "aria-label": "Identity Verification" });
  return fillAvailable ? <div ref={space} className="setup-verification-frame">{content}</div> : content;
}
