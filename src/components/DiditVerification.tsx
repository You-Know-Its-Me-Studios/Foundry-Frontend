import { InlineLoader } from "./loading/Loaders";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ErrorBox, Pending } from "./ui";
export type VerificationSession = {
  session_id: string;
  verification_url: string;
  confirmation_url?: string;
};
export function DiditVerification({
  session,
  onUpdate,
  onCancel,
  fillAvailable = false,
  onRecover,
  recovering = false,
  requestError
}: {
  session: VerificationSession;
  onUpdate: () => void;
  onCancel: () => void;
  fillAvailable?: boolean;
  onRecover?: () => Promise<boolean | undefined>;
  recovering?: boolean;
  requestError?: Error;
}) {
  const frame = useRef<HTMLIFrameElement>(null),
    space = useRef<HTMLDivElement>(null),
    callbacks = useRef({ onUpdate, onCancel });
  callbacks.current = { onUpdate, onCancel };
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [presentationAttempt, setPresentationAttempt] = useState(0);
  const [ready, setReady] = useState(false),
    [error, setError] = useState<Error>(),
    [available, setAvailable] = useState({ width: 0, height: 0 }),
    [height, setHeight] = useState(660),
    [nativeWidth, setNativeWidth] = useState<number>();
  const source = useMemo(() => {
    const url = new URL(session.verification_url);
    if (url.origin !== "https://verify.didit.me")
      throw Error("The verification destination is unavailable.");
    url.searchParams.set("sdk_presentation", "embedded");
    return url.href;
  }, [session.verification_url]);
  useLayoutEffect(() => {
    if (!fillAvailable || !space.current) return;
    const element = space.current,
      measure = () => {
        const width = element.clientWidth,
          height = element.clientHeight;
        if (width && height) {
          setAvailable(previous =>
            previous.width === width && previous.height === height ? previous : { width, height }
          );
          setNativeWidth(previous => previous || (width < 540 ? Math.max(320, width) : 960));
        }
      };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [fillAvailable]);
  useEffect(() => {
    setReady(false);
    setError(undefined);
    const timer = window.setTimeout(
      () => setError(new Error("Verification could not load. Try again.")),
      20000
    );
    const message = (event: MessageEvent) => {
      if (
        event.origin !== "https://verify.didit.me" ||
        event.source !== frame.current?.contentWindow ||
        !event.data ||
        typeof event.data !== "object"
      )
        return;
      const { type, data } = event.data;
      if (data?.sessionId && data.sessionId !== session.session_id) return;
      if (["didit:ready", "didit:layout", "didit:started"].includes(type)) {
        clearTimeout(timer);
        setReady(true);
        setError(undefined);
      }
      if (
        type === "didit:layout" &&
        Number.isFinite(data?.contentHeight) &&
        data.contentHeight >= 200 &&
        data.contentHeight <= 2400
      )
        setHeight(Math.max(400, Math.ceil(data.contentHeight)));
      // Messages prompt an authenticated refresh. They never establish approval.
      if (["didit:completed", "didit:status_updated"].includes(type)) callbacks.current.onUpdate();
      if (["didit:cancelled", "didit:close_request"].includes(type)) callbacks.current.onCancel();
      if (type === "didit:error") {
        clearTimeout(timer);
        setReady(true);
        setError(new Error("Verification could not continue. Check its status and try again."));
        callbacks.current.onUpdate();
      }
    };
    window.addEventListener("message", message);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("message", message);
    };
  }, [session.session_id, source, presentationAttempt]);
  // Keep the hosted document and camera mounted. Only its supported height and
  // outer proportional fit respond to layout events and container changes.
  const width = nativeWidth || 960,
    scale =
      fillAvailable && available.width && available.height
        ? Math.min(1, Math.max(0.65, Math.min(available.width / width, available.height / height)))
        : 1;
  const presentation = (
    <iframe
      key={presentationAttempt}
      ref={frame}
      src={source}
      title="Didit Identity Verification"
      className="didit-verification-frame"
      style={{ width: fillAvailable ? width : "100%", height, border: 0 }}
      allow="camera; microphone; geolocation; clipboard-write; fullscreen; autoplay; encrypted-media; digital-credentials-get"
      referrerPolicy="no-referrer"
      onError={() => setError(new Error("Verification could not load. Try again."))}
    />
  );
  const visibleError = requestError || error;
  return (
    <>
      {fillAvailable ? (
        <div ref={space} className="setup-verification-frame">
          {nativeWidth && (
            <div
              className="setup-verification-fit"
              style={{ width: width * scale, height: height * scale }}
            >
              <div
                className="setup-verification-presentation"
                style={{ width, transform: `scale(${scale})` }}
              >
                {presentation}
              </div>
            </div>
          )}
        </div>
      ) : (
        presentation
      )}
      {!ready && !visibleError && <InlineLoader label="Opening Verification…" />}
      <ErrorBox error={visibleError} variant="inline" />
      {visibleError && onRecover && (
        <button
          type="button"
          className="text-link"
          disabled={recovering}
          onClick={() => {
            void onRecover().then(recovered => {
              if (recovered && alive.current) setPresentationAttempt(value => value + 1);
            });
          }}
        >
          {recovering ? <Pending label="Opening Verification…" /> : "Retry Verification"}
        </button>
      )}
    </>
  );
}
