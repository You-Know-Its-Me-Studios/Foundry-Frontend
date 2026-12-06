import { useCallback, useState } from "react";
import {
  collectBrowserDeviceFingerprint,
  type PurchaseConfirmationPayload
} from "../services/purchaseConfirmation";
import "./purchase-confirmation.css";

export function usePurchaseConfirmationState() {
  const [intentAccepted, setIntentAccepted] = useState(false);
  const [renewalAccepted, setRenewalAccepted] = useState(false);
  const [digitalDeliveryAccepted, setDigitalDeliveryAccepted] = useState(false);

  const reset = useCallback(() => {
    setIntentAccepted(false);
    setRenewalAccepted(false);
    setDigitalDeliveryAccepted(false);
  }, []);

  const isReady = useCallback(
    (options: { recurring?: boolean; requireDigitalDelivery?: boolean } = {}) => {
      if (!intentAccepted) return false;
      if (options.recurring && !renewalAccepted) return false;
      if (options.requireDigitalDelivery && !digitalDeliveryAccepted) return false;
      return true;
    },
    [intentAccepted, renewalAccepted, digitalDeliveryAccepted]
  );

  const missingReason = useCallback(
    (options: { recurring?: boolean; requireDigitalDelivery?: boolean } = {}): string | null => {
      const missing: string[] = [];
      if (!intentAccepted) missing.push("purchase authorization");
      if (options.recurring && !renewalAccepted) missing.push("automatic renewal");
      if (options.requireDigitalDelivery && !digitalDeliveryAccepted) missing.push("digital delivery terms");
      if (!missing.length) return null;
      return `Check ${missing.join(" and ")} above to continue.`;
    },
    [intentAccepted, renewalAccepted, digitalDeliveryAccepted]
  );

  const buildPayload = useCallback(
    (options: { recurring?: boolean; digitalDelivery?: boolean } = {}): PurchaseConfirmationPayload => {
      const fp = collectBrowserDeviceFingerprint();
      return {
        intentAccepted: true,
        ...(options.recurring ? { renewalAccepted: true } : {}),
        ...(options.digitalDelivery ? { digitalDeliveryAccepted: true } : {}),
        ...(fp ? { deviceFingerprint: fp } : {})
      };
    },
    []
  );

  return {
    intentAccepted,
    setIntentAccepted,
    renewalAccepted,
    setRenewalAccepted,
    digitalDeliveryAccepted,
    setDigitalDeliveryAccepted,
    isReady,
    missingReason,
    buildPayload,
    reset
  };
}

export type PurchaseConfirmationState = ReturnType<typeof usePurchaseConfirmationState>;

export function PurchaseConfirmationBox({
  state,
  variant = "foundry",
  itemTitle,
  priceLabel,
  accountEmail,
  intentSuffix,
  recurring = false,
  renewalLabel,
  requireDigitalDelivery = false,
  digitalDeliveryLabel,
  isPreorder = false
}: {
  state: PurchaseConfirmationState;
  variant?: "foundry" | "glint";
  itemTitle: string;
  priceLabel: string;
  accountEmail?: string | null;
  intentSuffix?: string;
  recurring?: boolean;
  renewalLabel?: string;
  requireDigitalDelivery?: boolean;
  digitalDeliveryLabel?: string;
  isPreorder?: boolean;
}) {
  const actionKind = recurring ? "subscription" : isPreorder ? "preorder" : "purchase";
  const accountText = accountEmail ? ` on my account (${accountEmail})` : " on my Foundry account";
  const hint = state.missingReason({ recurring, requireDigitalDelivery });

  return (
    <section
      className={`purchase-safeguard-box${variant === "glint" ? " is-glint" : ""}`}
      aria-label="Purchase Authorization Confirmation"
    >
      <p className="purchase-safeguard-heading">
        Confirm {recurring ? "Subscription" : isPreorder ? "Preorder" : "Purchase"}
      </p>

      <label className="purchase-safeguard-check">
        <input
          type="checkbox"
          checked={state.intentAccepted}
          onChange={e => state.setIntentAccepted(e.target.checked)}
        />
        <span>
          I authorize this {actionKind} of <strong>{itemTitle}</strong> for{" "}
          <strong>{priceLabel}</strong>
          {accountText}.{intentSuffix ? ` ${intentSuffix}` : ""}
        </span>
      </label>

      {recurring && (
        <label className="purchase-safeguard-check">
          <input
            type="checkbox"
            checked={state.renewalAccepted}
            onChange={e => state.setRenewalAccepted(e.target.checked)}
          />
          <span>
            {renewalLabel ||
              `I agree this subscription renews automatically at ${priceLabel} until I cancel anytime in my account billing settings.`}
          </span>
        </label>
      )}

      {requireDigitalDelivery && (
        <label className="purchase-safeguard-check">
          <input
            type="checkbox"
            checked={state.digitalDeliveryAccepted}
            onChange={e => state.setDigitalDeliveryAccepted(e.target.checked)}
          />
          <span>
            {digitalDeliveryLabel ||
              "I request immediate digital access upon payment confirmation and acknowledge the refund and purchase terms shown above."}
          </span>
        </label>
      )}

      {hint && <p className="purchase-safeguard-note">{hint}</p>}
    </section>
  );
}
