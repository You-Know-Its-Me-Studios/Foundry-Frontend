import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../app/state";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "../components/PurchaseConfirmation";
import { foundryUrl } from "../domain/origins";
import { GlintLoader } from "./brand";
import { dollars, glintApi, type GlintQuote } from "./api";
import { useGlintMobileScreen } from "./surface";

/** Buying a game: the Marketplace's quote and checkout, with the exact consent wording the quote
 * carries. Payment opens on the provider's page and returns to the game, ready to play. */
export function BuyPanel({
  slug,
  gameTitle,
  onClose
}: {
  slug: string;
  gameTitle: string;
  onClose: () => void;
}) {
  const { account } = useApp();
  const mobileScreen = useGlintMobileScreen();
  const [quote, setQuote] = useState<GlintQuote | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const confirmation = usePurchaseConfirmationState();
  const resetConfirmation = confirmation.reset;
  const requestId = useRef(crypto.randomUUID());
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    resetConfirmation();
    glintApi.quote(slug, mobileScreen).then(setQuote, failure => setError(failure instanceof Error ? failure.message : "The price couldn't load. Try again."));
  }, [slug, mobileScreen, resetConfirmation]);
  const ready = confirmation.isReady({ requireDigitalDelivery: true });
  const totalLabel = quote
    ? quote.tax > 0
      ? `${dollars(quote.total)} (includes ${dollars(quote.tax)} tax)`
      : `${dollars(quote.total)} plus applicable tax`
    : "";
  const pay = async () => {
    if (!quote || !ready) return;
    setBusy(true);
    setError("");
    try {
      const result = await glintApi.checkout(
        slug,
        {
          quoteId: quote.id,
          requestId: requestId.current,
          immediateDelivery: true,
          withdrawalAcknowledged: true,
          accepted: true,
          purchaseConfirmation: confirmation.buildPayload({ digitalDelivery: true })
        },
        mobileScreen,
      );
      if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
      else window.location.reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Checkout couldn't open. Try again.");
      setBusy(false);
    }
  };
  return (
    <div className="glint-card glint-buy" ref={panel} role="region" aria-label={`Buy ${gameTitle}`}>
      <h2>Buy {gameTitle}</h2>
      {!quote && !error && <GlintLoader label="Getting the price…" />}
      {quote && (
        <>
          {quote.discount && quote.discount > 0 ? (
            <p className="glint-muted glint-num">
              Original {dollars(quote.subtotal)} · Sale -{dollars(quote.discount)}
            </p>
          ) : null}
          <p className="glint-price-line"><span>Total</span><span className="glint-num">{dollars(quote.total)}</span></p>
          {quote.tax > 0 && <p className="glint-muted">Includes {dollars(quote.tax)} tax.</p>}
          <p className="glint-muted">
            Online-only browser game hosted on Glint. Stays in your Library with creator updates;{" "}
            <a href={foundryUrl("/terms")} target="_blank" rel="noopener noreferrer">Terms</a> cover our 90-day wind-down and refund commitment if hosted play ends without an offline build.
          </p>
          {quote.refundPolicy && (
            <section className="glint-policy">
              <h3 className="glint-policy-title">Refund policy: {quote.refundPolicy.title}</h3>
              <p>{quote.refundPolicy.text}</p>
              <p className="glint-muted">Refunds are handled by the game's creator, like other sales on Foundry. Ask from Purchases in your account.</p>
            </section>
          )}
          <PurchaseConfirmationBox
            state={confirmation}
            variant="glint"
            itemTitle={gameTitle}
            priceLabel={totalLabel}
            accountEmail={account?.email}
            intentSuffix={quote.acceptanceText}
            requireDigitalDelivery
            digitalDeliveryLabel={quote.immediateConsent}
          />
        </>
      )}
      {error && <p className="glint-form-error" role="alert">{error}</p>}
      <div className="glint-actions">
        <button type="button" className="glint-button glint-button-accent" disabled={busy || !quote || !ready} onClick={pay}>
          {quote ? `Pay ${dollars(quote.total)}` : "Continue to payment"}
        </button>
        <button type="button" className="glint-button" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

/** After returning from checkout: waits for the purchase to land, then says the game is ready. */
export function usePurchaseReturn(owned: boolean | undefined, reload: () => void) {
  const [params] = useSearchParams();
  const purchase = params.get("purchase"), cancelled = params.get("cancelled");
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (!purchase || owned || waited >= 20) return;
    const timer = window.setTimeout(() => {
      reload();
      setWaited(value => value + 1);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [purchase, owned, waited, reload]);
  if (cancelled) return "cancelled" as const;
  if (!purchase) return null;
  if (owned) return "done" as const;
  return waited >= 20 ? ("slow" as const) : ("finishing" as const);
}
export const PURCHASE_MESSAGES = {
  finishing: "Finishing your purchase…",
  slow: "Your payment is still being confirmed. This page updates when it's done; you can also refresh.",
  done: "It's yours. Press Play to start.",
  cancelled: "Checkout was cancelled. You weren't charged.",
} as const;
