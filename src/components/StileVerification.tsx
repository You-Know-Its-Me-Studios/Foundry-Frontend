import { createElement, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ErrorBox, Pending } from "./ui";
export type VerificationSession = { session_id: string; client_secret: string; methods: string[]; confirmation_url?: string };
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
export function StileVerification({ session, onUpdate, onCancel, fillAvailable = false, onRecover, recovering = false }: { session: VerificationSession; onUpdate: () => void; onCancel: () => void; fillAvailable?: boolean; onRecover?: () => void; recovering?: boolean }) {
  const frame = useRef<HTMLElement>(null), callbacks = useRef({ onUpdate, onCancel });
  const space = useRef<HTMLDivElement>(null);
  callbacks.current = { onUpdate, onCancel };
  const [ready, setReady] = useState(false), [error, setError] = useState<Error>(), [retry, setRetry] = useState(0);
  const [canRecover, setCanRecover] = useState(false);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [presentation, setPresentation] = useState<{ width: number; height: number }>();
  const [naturalHeight, setNaturalHeight] = useState(708);
  const frameReady = ready && (!fillAvailable || !!presentation);
  useLayoutEffect(() => {
    if (!fillAvailable || !space.current) return;
    const element = space.current;
    const measure = () => {
      const width = element.clientWidth, height = element.clientHeight;
      if (!width || !height) return;
      setAvailable(previous => previous.width === width && previous.height === height ? previous : { width, height });
      // Keep the provider's internal viewport fixed throughout camera capture.
      // Resizing changes only the outer proportional scale, never its session.
      setPresentation(previous => previous || { width: width < 540 ? Math.max(360, width) : Math.min(1280, Math.max(600, Math.round(width / Math.min(1, height / 708)))), height: 680 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [fillAvailable]);
  useEffect(() => {
    let active = true; setError(undefined);
    void loadWidget().then(() => { if (active) setReady(true); }).catch(error => { if (active) setError(error); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => {
    const element = frame.current; if (!element || !frameReady) return;
    const update = () => { setCanRecover(false); callbacks.current.onUpdate(); };
    const failed = (event: Event) => {
      const detail = (event as CustomEvent<{ terminal?: boolean; code?: string }>).detail;
      if (detail?.terminal === true) setCanRecover(false);
      // Leave capture-specific retries inside Stile. Its startup failure emits a
      // nonterminal error without a code; recovery is an explicit server action.
      if (detail?.terminal === false && (!detail.code || ["session_expired", "session_not_found", "invalid_client_secret", "token_expired"].includes(detail.code))) setCanRecover(true);
      callbacks.current.onUpdate();
    };
    const cancel = () => callbacks.current.onCancel();
    const updates = ["stile:verified", "stile:review", "stile:server-confirmed"];
    for (const name of updates) element.addEventListener(name, update);
    element.addEventListener("stile:error", failed);
    element.addEventListener("stile:cancel", cancel);
    return () => { for (const name of updates) element.removeEventListener(name, update); element.removeEventListener("stile:error", failed); element.removeEventListener("stile:cancel", cancel); };
  }, [frameReady, session.session_id]);
  useLayoutEffect(() => {
    if (!fillAvailable || !frameReady || !frame.current) return;
    const element = frame.current;
    const measure = () => { if (element.offsetHeight) setNaturalHeight(element.offsetHeight); };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [fillAvailable, frameReady]);
  const content = error ? <><ErrorBox error={error} variant="inline" /><button type="button" className="text-link" onClick={() => setRetry(value => value + 1)}>Retry</button></>
    : !frameReady ? <Pending label="Opening Verification…" />
    : createElement("stile-frame", { ref: frame, mode: "inline", "session-id": session.session_id, "client-secret": session.client_secret, "confirmation-url": session.confirmation_url, methods: session.methods.join(","), height: String(fillAvailable ? presentation!.height : 520), variant: "dark", "aria-label": "Identity Verification" });
  // Preserve usable controls on very small viewports; the modal body can scroll
  // the complete presentation rather than making its text arbitrarily tiny.
  const scale = presentation ? Math.min(1, Math.max(.65, Math.min(available.width / (presentation.width + 2), available.height / naturalHeight))) : 1;
  const view = fillAvailable ? <div ref={space} className="setup-verification-frame">{frameReady && !error && presentation
    ? <div className="setup-verification-fit" style={{ width: (presentation.width + 2) * scale, height: naturalHeight * scale }}><div className="setup-verification-presentation" style={{ width: presentation.width, transform: `scale(${scale})` }}>{content}</div></div>
    : content}</div> : content;
  return <>{view}{canRecover && onRecover && <button type="button" className="text-link" disabled={recovering} onClick={onRecover}>{recovering ? <Pending label="Opening Verification…" /> : "Retry Verification"}</button>}</>;
}
