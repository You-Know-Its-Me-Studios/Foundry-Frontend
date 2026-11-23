import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | undefined;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    // A failed load is forgotten, so the next attempt fetches the script again.
    const failed = (message: string) => {
      loading = undefined;
      script.remove();
      reject(new Error(message));
    };
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : failed("Verification did not load. Try again.");
    script.onerror = () => failed("Verification could not load. Check your connection and try again.");
    document.head.appendChild(script);
  });
  return loading;
}

/** A Cloudflare Turnstile check. `resetKey` changes after each use, because a token works once. */
export function Turnstile({
  siteKey,
  action,
  resetKey,
  onToken
}: {
  siteKey: string;
  action: string;
  resetKey: number;
  onToken: (token: string | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null),
    widget = useRef<string | undefined>(undefined),
    tokenHandler = useRef(onToken);
  tokenHandler.current = onToken;
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    loadTurnstile()
      .then(api => {
        if (!active || !container.current) return;
        widget.current = api.render(container.current, {
          sitekey: siteKey,
          action,
          callback: (token: string) => tokenHandler.current(token),
          "expired-callback": () => tokenHandler.current(null),
          "error-callback": () => {
            tokenHandler.current(null);
            setError("Verification failed. Reload the page and try again.");
          }
        });
      })
      .catch((reason: Error) => active && setError(reason.message));
    return () => {
      active = false;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, [siteKey, action]);
  useEffect(() => {
    if (resetKey && widget.current) {
      tokenHandler.current(null);
      window.turnstile?.reset(widget.current);
    }
  }, [resetKey]);
  return (
    <div className="turnstile-check">
      <div ref={container} />
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
