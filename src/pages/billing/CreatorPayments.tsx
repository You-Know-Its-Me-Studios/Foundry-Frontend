import { useEffect, useEffectEvent, useRef } from "react";
import { expansionServices } from "../../app/expansion";
import { useApp, usePerson, useTask } from "../../app/state";
import { Badge, ErrorBox } from "../../components/ui";
import { DIRECT_PAYMENTS_NOTE } from "../../content/seller-payments";
import { openStripeWindow } from "../../services/stripe-window";

export function CreatorPayments({
  seller,
  refresh
}: {
  seller: {
    status: string;
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    setupState?: string;
  };
  refresh: () => Promise<unknown>;
}) {
  const { application } = useApp(),
    person = usePerson(),
    task = useTask();
  const scope = `${application}:${person?.id}`,
    currentScope = useRef(scope);
  currentScope.current = scope;
  const opening = useTask();
  const onReturn = useEffectEvent(() => {
    if (document.visibilityState !== "hidden" && seller.status !== "not-started")
      void task.run(async () => {
        await expansionServices.commerce.seller("refresh");
        await refresh();
      });
  });
  useEffect(() => {
    window.addEventListener("focus", onReturn);
    return () => window.removeEventListener("focus", onReturn);
  }, [scope, seller.status]);
  const ready = seller.status === "ready" && seller.chargesEnabled && seller.payoutsEnabled;
  return (
    <section
      id="creator-payments"
      className="billing-section settings-band"
      aria-labelledby="creator-payouts-heading"
    >
      <div className="settings-band-meta">
        <div className="settings-band-head">
          <h2 id="creator-payouts-heading">Unified Creator Payouts</h2>
          <Badge tone={ready ? "active" : undefined}>
            {ready
              ? "Ready"
              : seller.status === "not-started"
                ? "Not Set Up"
                : seller.setupState === "pending-verification"
                  ? "Pending Verification"
                  : seller.setupState === "information-required"
                    ? "Information Required"
                    : "Setup Incomplete"}
          </Badge>
        </div>
        <p className="settings-band-desc">
          Payouts for Marketplace, Courses, Glint, and UX Testing run through Stripe Connect.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack">
        <p>
          One Stripe Connect account and one Creator Payout Agreement cover paid listings across
          Marketplace, Courses, Glint games, and UX Testing. Free listings need no payout setup.
        </p>
        <p className="muted small">{DIRECT_PAYMENTS_NOTE}</p>
        {!ready && (
          <p className="small muted">
            Stripe must enable charges and payouts on your account before you can accept payments. You
            can still publish free items in the meantime.
          </p>
        )}
        <div className="actions">
          <button
            className="button"
            disabled={task.pending || opening.pending}
            onClick={() =>
              void opening.run(async () => {
                const requestedScope = currentScope.current;
                await openStripeWindow(
                  () => expansionServices.commerce.seller(ready ? "dashboard" : "onboard"),
                  () => requestedScope === currentScope.current
                );
                void refresh();
              })
            }
          >
            {ready
              ? "Manage Creator Payouts"
              : seller.status === "not-started"
                ? "Connect Stripe Payouts"
                : "Continue Setup"}
          </button>
          <button
            className="button subtle"
            disabled={task.pending || opening.pending}
            onClick={() =>
              void task.run(async () => {
                await expansionServices.commerce.seller("refresh");
                await refresh();
              })
            }
          >
            Refresh Payment Status
          </button>
        </div>
        <ErrorBox error={task.error || opening.error} />
      </div>
    </section>
  );
}
