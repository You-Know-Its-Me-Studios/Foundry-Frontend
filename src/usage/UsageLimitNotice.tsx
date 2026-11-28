import { useEffect, useRef, useState } from "react";
import { WarningCircle } from "@/components/icons";
import { useLocation } from "react-router-dom";
import { useApp } from "../app/state";
import { Modal } from "../components/ui";
import { request } from "../services/api";
import { safeApplicationDestination } from "../domain/application";
import type { UsageLimit, UsageMetric } from "../domain/usage-limits";
import { parseUsageLimit, type LimitEvent } from "./events";
import { InlineLoader } from "../components/loading/Loaders";
import "./usage.css";

function amount(value: number, unit?: string) {
  return new Intl.NumberFormat(
    undefined,
    unit === "USD" ? { style: "currency", currency: "USD" } : { maximumFractionDigits: 4 }
  ).format(value);
}
function Meter({ metric }: { metric: UsageMetric }) {
  const { label, used, limit, balance, required, unit } = metric;
  const proportional = used !== undefined && typeof limit === "number" && limit > 0;
  const current =
    balance !== undefined
      ? `${amount(balance, unit)}${unit === "credits" ? " credits" : ""} available`
      : limit === null
        ? "Unlimited"
        : limit === 0
          ? "No Allowance"
          : used !== undefined && limit !== undefined
            ? `${amount(used, unit)} / ${amount(limit, unit)}`
            : used !== undefined
              ? amount(used, unit)
              : "—";
  return (
    <div className="usage-limit-metric">
      <div className="usage-limit-count">
        <span>{label}</span>
        <strong>{current}</strong>
      </div>
      {proportional && (
        <meter
          min={0}
          max={limit}
          value={Math.min(used, limit)}
          aria-label={label}
          aria-valuetext={`${amount(used, unit)} of ${amount(limit, unit)}`}
        />
      )}
      {required !== undefined && (
        <small>
          Required for this request: {amount(required, unit)}
          {unit === "credits" ? " credits" : ""}
        </small>
      )}
    </div>
  );
}
export function UsageLimitNotice() {
  const { application, data } = useApp(),
    profileId = data.session.profileId,
    location = useLocation();
  const [entry, setEntry] = useState<LimitEvent & { key: string; returnTo: string }>(),
    [current, setCurrent] = useState<UsageLimit>(),
    [checking, setChecking] = useState(false),
    [error, setError] = useState<string>(),
    [revision, setRevision] = useState(0);
  const epoch = useRef(0),
    source = useRef(location);
  source.current = location;
  useEffect(() => {
    setEntry(undefined);
    setCurrent(undefined);
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<LimitEvent>).detail;
      if (
        !detail ||
        detail.application !== application ||
        !profileId ||
        detail.profileId !== profileId
      )
        return;
      const notice = parseUsageLimit(detail.notice);
      if (!notice) return;
      setCurrent(notice);
      setError(undefined);
      setEntry({
        ...detail,
        notice,
        key: crypto.randomUUID(),
        returnTo: safeApplicationDestination(
          source.current.pathname + source.current.search + source.current.hash,
          application
        )
      });
    };
    window.addEventListener("foundry-usage-limit", receive);
    return () => window.removeEventListener("foundry-usage-limit", receive);
  }, [application, profileId]);
  useEffect(() => {
    if (!entry || entry.profileId !== profileId || entry.application !== application) return;
    const requestEpoch = epoch;
    const controller = new AbortController(),
      generation = ++epoch.current;
    setChecking(true);
    setError(undefined);
    void request<unknown>(
      "/usage-limits/refresh",
      "POST",
      {
        id: entry.notice.id,
        resourceId: entry.notice.resourceId,
        version: entry.notice.version,
        assessmentId: entry.notice.assessmentId,
        exerciseId: entry.notice.exerciseId,
        required: entry.notice.metrics.find(m => m.required !== undefined)?.required
      },
      { signal: controller.signal, application, safeRead: true }
    )
      .then(value => {
        const notice = parseUsageLimit(value);
        if (!notice) throw new Error("Usage information could not be read. Try again.");
        if (!controller.signal.aborted && generation === epoch.current) setCurrent(notice);
      })
      .catch(cause => {
        if (!controller.signal.aborted && generation === epoch.current)
          setError(
            cause instanceof Error ? cause.message : "Usage information could not be refreshed."
          );
      })
      .finally(() => {
        if (!controller.signal.aborted && generation === epoch.current) setChecking(false);
      });
    return () => {
      controller.abort();
      requestEpoch.current++;
    };
  }, [entry, application, profileId, revision]);
  useEffect(() => {
    if (!entry) return;
    let lastRefreshAt = 0;
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine !== false) {
        if (Date.now() - lastRefreshAt < 5000) return;
        lastRefreshAt = Date.now();
        setRevision(value => value + 1);
      }
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (current?.resetAt) {
      const delay = Date.parse(current.resetAt) - Date.now();
      if (delay > 0 && delay < 2147483647) timer = setTimeout(refresh, delay + 100);
    }
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      clearTimeout(timer);
    };
  }, [entry, current?.resetAt]);
  if (!entry || !current || entry.profileId !== profileId || entry.application !== application)
    return null;
  const close = () => {
    setEntry(undefined);
    setCurrent(undefined);
  };
  const optionsKnown = current !== entry.notice && !error;
  const emptyOptions = checking
    ? "Checking available options…"
    : error
      ? "Available options could not be refreshed. Check again when your connection is available."
      : optionsKnown
        ? current.resetAt
          ? "You can retry after the allowance becomes available."
          : "There is no applicable upgrade or top-up for this limit."
        : "Checking available options…";
  return (
    <Modal title={current.blocked ? entry.notice.title : "Allowance Available"} onClose={close}>
      <div className="usage-limit-notice">
        <div className="usage-limit-intro">
          <WarningCircle size={21} aria-hidden="true" />
          <p>
            {current.blocked
              ? current.description
              : "This allowance is available. Close this notice and retry when you are ready."}
          </p>
        </div>
        <section className="usage-limit-card" aria-label="Current Usage">
          {current.metrics.map((metric, index) => (
            <Meter key={`${metric.label}:${index}`} metric={metric} />
          ))}
          {current.resetAt && (
            <p className="usage-limit-reset">
              Available After:{" "}
              <time dateTime={current.resetAt}>
                {new Date(current.resetAt).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short"
                })}
              </time>
            </p>
          )}
        </section>
        <section className="usage-limit-card usage-limit-resolution" aria-label="Available Options">
          <h3>{current.blocked ? "Available Options" : "Ready to Retry"}</h3>
          {current.actions.length > 0 && (
            <>
              <p>Billing and management open in another tab. Your work stays here.</p>
              <div className="usage-limit-actions">
                {current.actions.map(action => {
                  const destination = safeApplicationDestination(action.href, application);
                  const url = new URL(destination, window.location.origin);
                  url.searchParams.set("returnTo", entry.returnTo);
                  return (
                    <div key={action.label}>
                      <a
                        className="button subtle"
                        href={url.pathname + url.search + url.hash}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {action.label}
                      </a>
                      {action.detail && <small>{action.detail}</small>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {!current.actions.length && current.blocked && (
            <p role={checking ? "status" : undefined}>
              {checking ? <InlineLoader label="Checking available options…" /> : emptyOptions}
            </p>
          )}
          <div className="usage-limit-footer">
            <button
              type="button"
              className="button subtle"
              disabled={checking}
              onClick={() => setRevision(value => value + 1)}
            >
              {checking ? "Checking…" : "Check Availability"}
            </button>
            <button type="button" className="button" onClick={close}>
              Close
            </button>
          </div>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}
