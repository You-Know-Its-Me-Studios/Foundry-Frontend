import { useCallback, useId, useState } from "react";
import {
  collectBrowserDeviceFingerprint,
  isTypedConfirmationValid,
  PURCHASE_CONFIRMATION_PHRASE,
  type PurchaseConfirmationPayload
} from "../services/purchaseConfirmation";
import "./purchase-confirmation.css";

export function usePurchaseConfirmationState() {
  const [intentAccepted, setIntentAccepted] = useState(false);
  const [renewalAccepted, setRenewalAccepted] = useState(false);
  const [digitalDeliveryAccepted, setDigitalDeliveryAccepted] = useState(false);
  const [typedConfirmation, setTypedConfirmation] = useState("");

  const reset = useCallback(() => {
    setIntentAccepted(false);
    setRenewalAccepted(false);
    setDigitalDeliveryAccepted(false);
    setTypedConfirmation("");
  }, []);

  const isReady = useCallback(
    (options: { recurring?: boolean; requireDigitalDelivery?: boolean } = {}) => {
      if (!intentAccepted) return false;
      if (options.recurring && !renewalAccepted) return false;
      if (options.requireDigitalDelivery && !digitalDeliveryAccepted) return false;
      return isTypedConfirmationValid(typedConfirmation);
    },
    [intentAccepted, renewalAccepted, digitalDeliveryAccepted, typedConfirmation]
  );

  const buildPayload = useCallback(
    (options: { recurring?: boolean; digitalDelivery?: boolean } = {}): PurchaseConfirmationPayload => {
      const fp = collectBrowserDeviceFingerprint();
      return {
        intentAccepted: true,
        typedConfirmation: typedConfirmation.trim().toUpperCase(),
        ...(options.recurring ? { renewalAccepted: true } : {}),
        ...(options.digitalDelivery ? { digitalDeliveryAccepted: true } : {}),
        ...(fp ? { deviceFingerprint: fp } : {})
      };
    },
    [typedConfirmation]
  );

  return {
    intentAccepted,
    setIntentAccepted,
    renewalAccepted,
    setRenewalAccepted,
    digitalDeliveryAccepted,
    setDigitalDeliveryAccepted,
    typedConfirmation,
    setTypedConfirmation,
    isReady,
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
  recurring = false,
  renewalLabel,
  requireDigitalDelivery = false,
  digitalDeliveryLabel,
  isPreorder = false
}: {
  state: PurchaseConfirmationState;
  variant?: "foundry" | "play";
  itemTitle: string;
  priceLabel: string;
  accountEmail?: string | null;
  recurring?: boolean;
  renewalLabel?: string;
  requireDigitalDelivery?: boolean;
  digitalDeliveryLabel?: string;
  isPreorder?: boolean;
}) {
  const inputId = useId();
  const matched = isTypedConfirmationValid(state.typedConfirmation);
  const actionKind = recurring ? "subscription" : isPreorder ? "preorder" : "purchase";
  const accountText = accountEmail ? ` on my account (${accountEmail})` : " on my Foundry account";

  return (
    <section
      className={`purchase-safeguard-box${variant === "play" ? " is-play" : ""}`}
      aria-label="Purchase Authorization Confirmation"
    >
      <p className="purchase-safeguard-heading">Confirm Intentional {recurring ? "Subscription" : isPreorder ? "Preorder" : "Purchase"}</p>
      <p className="purchase-safeguard-note">
        Review the exact amount and terms before continuing. To prevent accidental charges, check
        the box{recurring || requireDigitalDelivery ? "es" : ""} below and type{" "}
        <strong>{PURCHASE_CONFIRMATION_PHRASE}</strong>.
      </p>

      <label className="purchase-safeguard-check">
        <input
          type="checkbox"
          checked={state.intentAccepted}
          onChange={e => state.setIntentAccepted(e.target.checked)}
        />
        <span>
          I intentionally authorize this {actionKind} of <strong>{itemTitle}</strong> for{" "}
          <strong>{priceLabel}</strong>
          {accountText}.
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
              `I understand this subscription renews automatically at ${priceLabel} until I cancel anytime in my account billing settings.`}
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

      <div className="purchase-safeguard-type">
        <label htmlFor={inputId}>
          Type <code>{PURCHASE_CONFIRMATION_PHRASE}</code> to unlock checkout
        </label>
        <input
          id={inputId}
          type="text"
          value={state.typedConfirmation}
          onChange={e => state.setTypedConfirmation(e.target.value)}
          placeholder={PURCHASE_CONFIRMATION_PHRASE}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          aria-invalid={state.typedConfirmation.length > 0 && !matched}
          className={matched ? "is-matched" : undefined}
        />
      </div>
    </section>
  );
}
