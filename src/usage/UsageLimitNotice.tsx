import { useEffect, useRef, useState } from "react";
import { WarningCircle } from "@/components/icons";
import { useLocation } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { Modal } from "../components/ui/core";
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
              : "-";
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
        if (!notice) throw new Error("Couldn't load your usage details. Try again.");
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
      ? "Couldn't load your options. Check again once you're back online."
      : optionsKnown
        ? current.resetAt
          ? "You can try again once your limit resets."
          : "No upgrade or top-up is available for this limit."
        : "Checking available options…";
  const fallbackTopUpActions = (): UsageLimit["actions"] => {
    if (!current.blocked) return [];
    const hasPricingAction = current.actions.some(a => a.href.startsWith("/pricing"));
    if (hasPricingAction) return [];
    if (current.id === "project-bids" || current.id === "introductions") {
      return [
        {
          label: "Get 15 Bids ($4.99)",
          href: "/pricing?tab=passes&pass=bid-pack-15",
          detail: "One-time pack of 15 project applications that never expire"
        },
        {
          label: "Get 40 Bids ($9.99)",
          href: "/pricing?tab=passes&pass=bid-pack-40",
          detail: "One-time pack of 40 project applications that never expire"
        },
        {
          label: "Upgrade to Solo ($15/mo)",
          href: "/pricing?plan=solo&feature=project-bids",
          detail: "50 project applications per month with 2x rollover"
        }
      ];
    }
    if (current.id === "amity-credits") {
      if (current.title.toLowerCase().includes("verify")) {
        return [
          {
            label: "Compare Solo, Creator & Studio",
            href: "/pricing?feature=amity",
            detail: "Solo (300/mo), Creator (400/mo), or Studio (1,000/mo) with Fast and Deep modes"
          }
        ];
      }
      return [
        {
          label: "Get 250 Credits ($5)",
          href: "/pricing?tab=passes&pack=amity-pack-5",
          detail: "One-time Amity AI credit pack that never expires"
        },
        {
          label: "Get 600 Credits ($10)",
          href: "/pricing?tab=passes&pack=amity-pack-10",
          detail: "One-time Amity AI credit pack that never expires"
        },
        {
          label: "Upgrade to Solo ($15/mo)",
          href: "/pricing?plan=solo&feature=amity",
          detail: "300 monthly Amity AI credits with Fast and Deep modes"
        }
      ];
    }
    return [];
  };
  const resolvedActions = [...fallbackTopUpActions(), ...current.actions];
  return (
    <Modal title={current.blocked ? entry.notice.title : "Allowance Available"} onClose={close}>
      <div className="usage-limit-notice">
        <div className="usage-limit-intro">
          <WarningCircle size={21} aria-hidden="true" />
          <p>
            {current.blocked
              ? current.description
              : "Your limit has reset. You can try again now."}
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
          {resolvedActions.length > 0 && (
            <>
              <p>Your return link stays attached so you can pick up right where you left off.</p>
              <div className="usage-limit-actions">
                {resolvedActions.map((action, index) => {
                  const targetApp = action.href.startsWith("/alloy") ? "alloy" : "foundry";
                  const destination = safeApplicationDestination(action.href, targetApp);
                  const url = new URL(destination, window.location.origin);
                  url.searchParams.set("returnTo", entry.returnTo);
                  const to = url.pathname + url.search + url.hash;
                  return (
                    <div key={`${action.label}:${action.href}`}>
                      <Link
                        className={index === 0 && current.blocked ? "button" : "button subtle"}
                        to={to}
                        onClick={close}
                      >
                        {action.label}
                      </Link>
                      {action.detail && <small>{action.detail}</small>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {!resolvedActions.length && current.blocked && (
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
            <button
              type="button"
              className={resolvedActions.length > 0 && current.blocked ? "button subtle" : "button"}
              onClick={close}
            >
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
