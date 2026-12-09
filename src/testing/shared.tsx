import { useEffect, useState } from "react";
import { DownloadSimple, ShieldCheck, Star } from "@/components/icons";
import { useApp } from "../app/state";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import {
  MIN_TIER_LABELS,
  TESTER_TIER_LABELS,
  testingApi,
  type BuildScanState,
  type MinTesterTier,
  type TestBuildXRaySummary,
  type TestRequestStatus,
  type TesterTier
} from "../services/testing";
import "./testing.css";

export function formatBytes(bytes: number | undefined): string {
  if (!bytes || !Number.isFinite(bytes)) return "0 KB";
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export function TierBadge({ tier }: { tier: TesterTier | MinTesterTier }) {
  const label =
    tier === "open"
      ? MIN_TIER_LABELS.open
      : tier in TESTER_TIER_LABELS
        ? TESTER_TIER_LABELS[tier as TesterTier]
        : MIN_TIER_LABELS[tier as MinTesterTier];
  const tone =
    tier === "top_tier"
      ? "is-success"
      : tier === "trusted" || tier === "proven"
        ? "is-info"
        : tier === "probation"
          ? "is-error"
          : "";
  return <span className={`testing-chip ${tone}`.trim()}>{label}</span>;
}

export function MinTierBadge({ minTier }: { minTier: MinTesterTier }) {
  const tone =
    minTier === "top_tier" ? "is-success" : minTier === "trusted" || minTier === "proven" ? "is-info" : "";
  return <span className={`testing-chip ${tone}`.trim()}>{MIN_TIER_LABELS[minTier]}</span>;
}

export function RequestStatusBadge({ status }: { status: TestRequestStatus }) {
  const map: Record<TestRequestStatus, { label: string; tone: string }> = {
    draft: { label: "Draft", tone: "" },
    pending_funding: { label: "Awaiting Funding", tone: "is-warning" },
    open: { label: "Open", tone: "is-success" },
    paused_broken_build: { label: "Paused (Broken Build)", tone: "is-error" },
    paused_dispute: { label: "Paused (Dispute)", tone: "is-error" },
    closed: { label: "Closed", tone: "" },
    expired: { label: "Expired", tone: "" },
    cancelled: { label: "Cancelled", tone: "" }
  };
  const info = map[status] || { label: status, tone: "" };
  return <span className={`testing-chip ${info.tone}`.trim()}>{info.label}</span>;
}

export function ScanStateBadge({ state }: { state: BuildScanState }) {
  const map: Record<BuildScanState, { label: string; tone: string }> = {
    not_required: { label: "No Binary", tone: "" },
    pending: { label: "X-Ray Queued", tone: "is-warning" },
    inspecting: { label: "X-Ray Scanning", tone: "is-warning" },
    passed: { label: "X-Ray Passed", tone: "is-success" },
    threat_detected: { label: "Threat Detected", tone: "is-error" },
    review_required: { label: "Manual Review Required", tone: "is-warning" },
    failed: { label: "Scan Failed", tone: "is-error" }
  };
  const info = map[state] || { label: state, tone: "" };
  return <span className={`testing-chip ${info.tone}`.trim()}>{info.label}</span>;
}

export function PackageXRaySafetyCard({
  requestId,
  scanState,
  xraySummary,
  canDownload = false
}: {
  requestId: string;
  scanState: BuildScanState;
  xraySummary?: TestBuildXRaySummary;
  canDownload?: boolean;
}) {
  const xray = xraySummary?.xray;
  const hosts = xray?.outboundHosts || [];
  const activeTouchpoints = Object.entries(xray?.touchpoints || {})
    .filter(([, value]) => Boolean(value))
    .map(([key]) => key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " "));

  return (
    <section className="testing-xray-card" aria-label="Package X-Ray Safety Card">
      <div className="testing-row-between">
        <div className="testing-row">
          <ShieldCheck size={18} aria-hidden="true" />
          <strong>Package X-Ray Safety Card</strong>
          <ScanStateBadge state={scanState} />
        </div>
        {canDownload && scanState === "passed" && (
          <a
            className="button small"
            href={testingApi.buildDownloadUrl(requestId)}
            rel="noopener noreferrer"
          >
            <DownloadSimple size={15} aria-hidden="true" />
            Download Inspected Build
          </a>
        )}
      </div>

      {!xraySummary ? (
        <p className="testing-muted">
          {scanState === "passed"
            ? "Package X-Ray passed static inspection."
            : "Build file stays quarantined until Package X-Ray static inspection passes."}
        </p>
      ) : (
        <>
          <div className="testing-xray-meta">
            <div>
              <div className="testing-stat-label">Archive</div>
              <div className="testing-mono">{xraySummary.filename}</div>
            </div>
            <div>
              <div className="testing-stat-label">Size</div>
              <div className="testing-num">{formatBytes(xraySummary.size)}</div>
            </div>
            {xray && (
              <>
                <div>
                  <div className="testing-stat-label">Files / Binaries</div>
                  <div className="testing-num">
                    {xray.totalFiles ?? 0} total · {xray.binaryFiles ?? 0} binaries
                  </div>
                </div>
                <div>
                  <div className="testing-stat-label">Source Readability</div>
                  <div>{xray.sourceReadability || "Inspected"}</div>
                </div>
              </>
            )}
          </div>

          {xraySummary.sha256 && (
            <div>
              <div className="testing-stat-label">SHA-256 Checksum</div>
              <code className="testing-mono">{xraySummary.sha256}</code>
            </div>
          )}

          <div>
            <div className="testing-stat-label">Outbound Hosts ({hosts.length})</div>
            {hosts.length ? (
              <div className="testing-host-list">
                {hosts.slice(0, 12).map(host => (
                  <span key={host} className="testing-chip testing-mono">
                    {host}
                  </span>
                ))}
              </div>
            ) : (
              <p className="testing-muted">No outbound network hosts detected statically.</p>
            )}
          </div>

          <div>
            <div className="testing-stat-label">System Touchpoints</div>
            {activeTouchpoints.length ? (
              <div className="testing-host-list">
                {activeTouchpoints.map(item => (
                  <span key={item} className="testing-chip is-warning">
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="testing-muted">No sensitive shell or credential touchpoints flagged.</p>
            )}
          </div>

          {xraySummary.validationError && (
            <p className="testing-muted" role="alert">
              Inspection note: {xraySummary.validationError}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function StarRatingInput({
  value,
  onChange,
  label
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div className="testing-stars" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map(score => (
        <button
          key={score}
          type="button"
          role="radio"
          aria-checked={value === score}
          aria-label={`${score} out of 5 stars`}
          className={`testing-star-btn ${score <= value ? "is-active" : ""}`.trim()}
          onClick={() => onChange(score)}
        >
          <Star size={16} weight={score <= value ? "fill" : "regular"} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export function SubmissionMediaCard({
  mediaId,
  knownMime,
  knownName,
  inspectionState,
  validationError,
  localUrl,
  allowStatusFallback = false,
  onRemove
}: {
  mediaId: string;
  knownMime?: string;
  knownName?: string;
  inspectionState?: string;
  validationError?: string;
  localUrl?: string;
  allowStatusFallback?: boolean;
  onRemove?: () => void;
}) {
  const { services } = useApp();
  const [url, setUrl] = useState("");
  const [mime, setMime] = useState(knownMime || "");
  const [name, setName] = useState(knownName || mediaId);
  const [error, setError] = useState("");

  const isPendingInspection = inspectionState === "pending" || inspectionState === "inspecting";
  const isFailedInspection =
    inspectionState === "failed" ||
    inspectionState === "threat_detected" ||
    inspectionState === "review_required";

  useEffect(() => {
    setMime(knownMime || "");
    setName(knownName || mediaId);
  }, [knownMime, knownName, mediaId]);

  useEffect(() => {
    if (isPendingInspection || isFailedInspection) {
      setUrl("");
      setError("");
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    Promise.all([
      services.media.url(mediaId),
      knownMime || !allowStatusFallback
        ? Promise.resolve(null)
        : services.media.status(mediaId, controller.signal).catch(() => null)
    ])
      .then(([resolvedUrl, status]) => {
        if (cancelled) return;
        setUrl(resolvedUrl);
        if (status) {
          setMime(status.mime || "");
          setName(status.name || mediaId);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load media.");
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [mediaId, knownMime, allowStatusFallback, isPendingInspection, isFailedInspection, services.media]);

  const previewSrc = url || localUrl || "";
  const effectiveMime =
    mime ||
    (/\.(webm|mp4)(\?|$)/i.test(previewSrc)
      ? "video/webm"
      : /\.(ogg|m4a|mp3|wav)(\?|$)/i.test(previewSrc)
        ? "audio/webm"
        : "image/png");

  return (
    <div className="testing-media-item">
      <div className="testing-row-between">
        <span className="testing-mono" title={name}>
          {name.length > 28 ? `${name.slice(0, 25)}...` : name}
        </span>
        {onRemove && (
          <button type="button" className="button subtle small" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      {isFailedInspection ? (
        <p className="testing-muted" role="alert">
          {validationError || "This proof file failed safety inspection. Remove and re-upload."}
        </p>
      ) : isPendingInspection ? (
        <>
          {localUrl &&
            (effectiveMime.startsWith("video/") ? (
              <video controls playsInline preload="metadata" src={localUrl} aria-label={`Video proof ${name}`} />
            ) : effectiveMime.startsWith("audio/") ? (
              <audio controls preload="metadata" src={localUrl} aria-label={`Audio proof ${name}`} />
            ) : (
              <img src={localUrl} alt={`Screenshot proof ${name}`} />
            ))}
          <p className="testing-muted" role="status">
            Scanning proof file...
          </p>
        </>
      ) : error ? (
        <p className="testing-muted" role="alert">
          {error}
        </p>
      ) : !url ? (
        <p className="testing-muted">Loading proof...</p>
      ) : effectiveMime.startsWith("video/") ? (
        <video controls playsInline preload="metadata" src={url} aria-label={`Video proof ${name}`} />
      ) : effectiveMime.startsWith("audio/") ? (
        <audio controls preload="metadata" src={url} aria-label={`Audio proof ${name}`} />
      ) : (
        <a href={url} target="_blank" rel="noopener noreferrer">
          <img
            src={url}
            crossOrigin={mediaCrossOrigin(url)}
            alt={`Screenshot proof ${name}`}
            loading="lazy"
          />
        </a>
      )}
    </div>
  );
}

export interface StripeElementsInstance {
  create: (
    type: "payment",
    options?: Record<string, unknown>
  ) => {
    mount: (element: HTMLElement) => void;
    unmount: () => void;
    destroy?: () => void;
  };
  submit: () => Promise<{ error?: { message?: string } }>;
}

export interface StripeJsInstance {
  elements: (options: Record<string, unknown>) => StripeElementsInstance;
  createConfirmationToken: (options: {
    elements: StripeElementsInstance;
    params?: Record<string, unknown>;
  }) => Promise<{ confirmationToken?: { id: string }; error?: { message?: string } }>;
  confirmPayment?: (options: {
    clientSecret: string;
    redirect?: "if_required";
  }) => Promise<{ paymentIntent?: { status: string }; error?: { message?: string } }>;
  handleNextAction?: (options: {
    clientSecret: string;
  }) => Promise<{ paymentIntent?: { status: string }; error?: { message?: string } }>;
}

type StripeConstructor = (publishableKey: string) => StripeJsInstance;

let stripeScriptPromise: Promise<StripeConstructor> | null = null;

/** Lazily loads official Stripe.js v3 only when paid test funding is active. */
export function loadStripeJs(publishableKey: string): Promise<StripeJsInstance> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Stripe.js requires a browser environment."));
  }
  const win = window as Window & { Stripe?: StripeConstructor };
  if (typeof win.Stripe === "function") {
    return Promise.resolve(win.Stripe(publishableKey));
  }
  stripeScriptPromise ??= new Promise<StripeConstructor>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://js.stripe.com/v3/"]');
    if (existing && typeof win.Stripe === "function") {
      resolve(win.Stripe);
      return;
    }
    const script = existing || document.createElement("script");
    script.src = "https://js.stripe.com/v3/";
    script.async = true;
    script.onload = () => {
      if (typeof win.Stripe === "function") {
        resolve(win.Stripe);
      } else {
        stripeScriptPromise = null;
        reject(new Error("Stripe.js loaded without exposing Stripe."));
      }
    };
    script.onerror = () => {
      stripeScriptPromise = null;
      reject(new Error("Could not load Stripe.js. Check your connection and retry."));
    };
    if (!existing) document.head.appendChild(script);
  });
  return stripeScriptPromise.then(Stripe => Stripe(publishableKey));
}
