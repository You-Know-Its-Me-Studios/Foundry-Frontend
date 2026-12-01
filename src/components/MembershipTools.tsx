import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { DataState } from "./ExpansionUI";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "./PurchaseConfirmation";
import { ErrorBox, Modal } from "./ui";
import "./membership-tools.css";
export type FeatureId =
  | "alloy"
  | "amity"
  | "matching-alerts"
  | "basic-analytics"
  | "portfolio-publishing"
  | "project-presskit"
  | "interactive-previews"
  | "premium-learning"
  | "recruiting-shortlists"
  | "team-radar"
  | "project-clearance"
  | "advanced-reporting"
  | "storefront-promotions";
export type FeatureDefinition = {
  id: string;
  minimum: "free" | "plus" | "pro";
  title: string;
  description: string;
};
export const tool = <T,>(path: string, method = "GET", body?: unknown) =>
  request<T>(`/membership-tools${path}`, method as "GET" | "POST" | "PATCH" | "DELETE", body);
export function useMembership() {
  const person = usePerson();
  return useExpansion(
    `membership-features:${person?.id || "guest"}`,
    () =>
      tool<{
        tier: string;
        fullAccess: boolean;
        features: Record<string, boolean>;
        definitions: FeatureDefinition[];
      }>("/entitlements"),
    { enabled: !!person }
  );
}
export function safeTaskReturn(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value) ||
    /%2f|%5c|%00/i.test(value)
  )
    return "/workspace";
  try {
    const parsed = new URL(value, window.location.origin);
    return parsed.origin === window.location.origin &&
      !/^\/(pricing|sign-in|register)(?:\/|$)/.test(parsed.pathname)
      ? parsed.pathname + parsed.search + parsed.hash
      : "/workspace";
  } catch {
    return "/workspace";
  }
}
export function UpgradeLink({
  feature,
  children,
  preserve
}: {
  feature: FeatureId | "storage" | "project-bids" | "introductions" | "products";
  children?: ReactNode;
  preserve?: () => void;
}) {
  const location = useLocation(),
    [error, setError] = useState("");
  const tier = [
    "recruiting-shortlists",
    "team-radar",
    "project-clearance",
    "advanced-reporting",
    "storefront-promotions"
  ].includes(feature)
    ? "Pro"
    : "Plus";
  return (
    <>
      <Link
        className="button subtle small"
        to={`/pricing?${new URLSearchParams({ feature, returnTo: location.pathname + location.search + location.hash })}`}
        onClick={event => {
          try {
            if (
              !window.dispatchEvent(
                new Event("foundry:preserve-upgrade-draft", { cancelable: true })
              )
            )
              throw new Error(
                "We couldn't auto-save your draft. Save your work before opening pricing."
              );
            preserve?.();
          } catch (cause) {
            event.preventDefault();
            setError(
              cause instanceof Error ? cause.message : "Save your work before opening pricing."
            );
          }
        }}
      >
        {children || `Explore ${tier}`}
      </Link>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
export function FeatureGate({ feature, children }: { feature: FeatureId; children: ReactNode }) {
  const state = useMembership();
  if (state.data?.features[feature]) return <>{children}</>;
  if (!state.data)
    return (
      <DataState
        loading={state.loading}
        error={state.error}
        hasData={false}
        retry={() => void state.refresh()}
      />
    );
  const definition = state.data.definitions.find(row => row.id === feature);
  return (
    <section className="panel membership-lock">
      <h2>{definition?.title}</h2>
      <p>{definition?.description}</p>
      <p>Your saved work won't be lost.</p>
      <UpgradeLink feature={feature} />
    </section>
  );
}
export function UsageWarnings({ metric }: { metric?: string }) {
  const person = usePerson();
  const state = useExpansion(
    `membership-usage:${person?.id}`,
    () =>
      tool<{
        metrics: {
          id: string;
          label: string;
          used: number;
          limit: number | null;
          nearLimit: boolean;
          percent: number | null;
        }[];
      }>("/usage"),
    { enabled: !!person }
  );
  return (
    <>
      {state.data?.metrics
        .filter(row => row.nearLimit && (!metric || metric === row.id))
        .map(row => (
          <p className="info-box" role="status" key={row.id}>
            {row.label}: {Math.min(100, Math.round(row.percent || 0))}% of your included allowance
            used. <Link to="/workspace/billing">View usage</Link> ·{" "}
            <UpgradeLink
              feature={
                row.id === "amity"
                  ? "amity"
                  : row.id === "products"
                    ? "products"
                    : ["introductions", "project-bids"].includes(row.id)
                      ? "project-bids"
                      : "storage"
              }
            >
              Compare memberships
            </UpgradeLink>
          </p>
        ))}
    </>
  );
}
/** Store only this tab's draft on an explicit upgrade action, scoped to account and source revision. */
export function useUpgradeDraft<T>(
  key: string,
  value: T,
  restore: (value: T) => void,
  ready = true
) {
  const person = usePerson(),
    latest = useRef({ value, restore }),
    restored = useRef("");
  latest.current = { value, restore };
  const personId = person?.id;
  const storageKey = `membership-draft:${personId}:${key}`;
  useEffect(() => {
    if (!ready || !personId || restored.current === storageKey) return;
    restored.current = storageKey;
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        latest.current.restore(JSON.parse(saved));
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      console.warn(
        "Upgrade draft recovery is unavailable in this tab. Save work before navigating away."
      );
    }
  }, [storageKey, ready, personId]);
  useEffect(() => {
    if (!ready || !personId) return;
    const preserve = (event: Event) => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(latest.current.value));
      } catch {
        event.preventDefault();
      }
    };
    window.addEventListener("foundry:preserve-upgrade-draft", preserve);
    return () => window.removeEventListener("foundry:preserve-upgrade-draft", preserve);
  }, [storageKey, ready, personId]);
}
export function MembershipChangeButton({
  tier,
  returnTo
}: {
  tier: "plus" | "pro";
  returnTo: string;
}) {
  const [preview, setPreview] = useState<{
      amount: number;
      effectiveAt: string;
      plan: string;
      prepared: boolean;
    }>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    client = useRef(crypto.randomUUID()),
    { account } = useApp(),
    person = usePerson(),
    confirmation = usePurchaseConfirmationState();
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("The membership change could not be completed.")
      );
    } finally {
      setBusy(false);
    }
  };
  const money = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
  return (
    <>
      <button
        className="button subtle"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const value = await request<NonNullable<typeof preview>>(
              `/commerce/membership-change?tier=${tier}`
            );
            confirmation.reset();
            setPreview(value);
          })
        }
      >
        Review {tier.toUpperCase()} change
      </button>
      <ErrorBox error={error} />
      {preview && (
        <Modal
          title={`Change to ${tier.toUpperCase()} at renewal`}
          onClose={() => setPreview(undefined)}
        >
          <p>
            Your current paid benefits remain through{" "}
            {new Date(preview.effectiveAt).toLocaleDateString()}. The next{" "}
            {preview.plan === "annual" ? "annual" : "monthly"} charge will be{" "}
            {money(preview.amount)} before applicable tax.{" "}
            {preview.plan === "annual"
              ? "The full year is charged once; allowances are issued monthly."
              : "Allowances are issued monthly."}
          </p>
          <p>
            You won't be charged today or billed twice. Your new plan starts after your next
            renewal payment goes through.
          </p>
          {preview.prepared ? (
            <p role="status">
              Your plan change is scheduled for your next renewal.{" "}
              <Link to={safeTaskReturn(returnTo)}>Go back</Link> ·{" "}
              <Link to="/workspace/billing?tab=plan">Billing and cancellation</Link>
            </p>
          ) : (
            <>
              <PurchaseConfirmationBox
                state={confirmation}
                itemTitle={`Foundry ${tier === "pro" ? "Pro" : "Plus"} (${preview.plan})`}
                priceLabel={`${money(preview.amount)}/${preview.plan === "annual" ? "year" : "month"} before tax`}
                accountEmail={account?.email}
                recurring
                renewalLabel={`I agree that my membership will automatically renew as Foundry ${tier === "pro" ? "Pro" : "Plus"} at ${money(preview.amount)}/${preview.plan === "annual" ? "year" : "month"} before tax after ${new Date(preview.effectiveAt).toLocaleDateString()} until I cancel in Billing.`}
              />
              <button
                className="button"
                disabled={busy || !confirmation.isReady({ recurring: true })}
                onClick={() =>
                  void run(async () => {
                    const value = await request<NonNullable<typeof preview>>(
                      "/commerce/membership-change",
                      "POST",
                      {
                        tier,
                        clientId: client.current,
                        amount: preview.amount,
                        through: preview.effectiveAt,
                        purchaseConfirmation: confirmation.buildPayload({ recurring: true })
                      }
                    );
                    sessionStorage.setItem(
                      `membership-return:${person?.id}`,
                      JSON.stringify({ path: safeTaskReturn(returnTo), tier })
                    );
                    setPreview(value);
                  })
                }
              >
                Confirm {money(preview.amount)} {preview.plan === "annual" ? "annual" : "monthly"}{" "}
                renewal
              </button>
            </>
          )}
          <ErrorBox error={error} />
        </Modal>
      )}
    </>
  );
}
