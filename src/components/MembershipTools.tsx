import { useRef, useState, type ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { DataState } from "./ExpansionUI";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "./PurchaseConfirmation";
import { ErrorBox } from "./ui/errors";
import { Modal } from "./ui/core";
import {
  tool,
  UpgradeLink,
  UsageWarnings,
  useUpgradeDraft,
  type FeatureDefinition,
  type FeatureId
} from "./UsageWarnings";
export {
  tool,
  UpgradeLink,
  UsageWarnings,
  useUpgradeDraft,
  type FeatureDefinition,
  type FeatureId
};
import "./membership-tools.css";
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
export function MembershipChangeButton({
  tier,
  returnTo
}: {
  tier: "solo" | "creator" | "studio" | "plus" | "pro";
  returnTo: string;
}) {
  const tierDisplay =
    tier === "solo"
      ? "Solo"
      : tier === "creator"
        ? "Creator"
        : tier === "studio"
          ? "Studio"
          : tier === "pro"
            ? "Pro"
            : "Plus";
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
        Review {tierDisplay} change
      </button>
      <ErrorBox error={error} />
      {preview && (
        <Modal
          title={`Change to Foundry ${tierDisplay} at renewal`}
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
                itemTitle={`Foundry ${tierDisplay} (${preview.plan})`}
                priceLabel={`${money(preview.amount)}/${preview.plan === "annual" ? "year" : "month"} before tax`}
                accountEmail={account?.email}
                recurring
                renewalLabel={`I agree that my membership will automatically renew as Foundry ${tierDisplay} at ${money(preview.amount)}/${preview.plan === "annual" ? "year" : "month"} before tax after ${new Date(preview.effectiveAt).toLocaleDateString()} until I cancel in Billing.`}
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
