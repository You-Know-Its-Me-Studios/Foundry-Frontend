import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../app/state";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "../components/PurchaseConfirmation";
import { PlayLoader } from "./brand";
import { dollars, playApi, type PlayQuote } from "./api";

/** Buying a game: the Marketplace's quote and checkout, with the exact consent wording the quote
 * carries. Payment opens on the provider's page and returns to the game, ready to play. */
export function BuyPanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { account } = useApp();
  const [quote, setQuote] = useState<PlayQuote | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState(false), [accepted, setAccepted] = useState(false);
  const confirmation = usePurchaseConfirmationState();
  const resetConfirmation = confirmation.reset;
  const requestId = useRef(crypto.randomUUID());
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    resetConfirmation();
    playApi.quote(slug).then(setQuote, failure => setError(failure instanceof Error ? failure.message : "The price couldn't load. Try again."));
  }, [slug, resetConfirmation]);
  const pay = async () => {
    if (!quote || !delivery || !accepted || !confirmation.isReady()) return;
    setBusy(true);
    setError("");
    try {
      const result = await playApi.checkout(slug, {
        quoteId: quote.id,
        requestId: requestId.current,
        immediateDelivery: delivery,
        withdrawalAcknowledged: delivery,
        accepted: true,
        purchaseConfirmation: confirmation.buildPayload({ digitalDelivery: true })
      });
      if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
      else window.location.reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Checkout couldn't open. Try again.");
      setBusy(false);
    }
  };
  return (
    <div className="play-card play-buy" ref={panel} role="region" aria-label="Buy this game">
      <h2>Buy this game</h2>
      {!quote && !error && <PlayLoader label="Getting the price…" />}
      {quote && (
        <>
          {quote.discount && quote.discount > 0 ? (
            <p className="play-muted play-num">
              Original {dollars(quote.subtotal)} · Sale -{dollars(quote.discount)}
            </p>
          ) : null}
          <p className="play-price-line"><span>Total</span><span className="play-num">{dollars(quote.total)}</span></p>
          {quote.tax > 0 && <p className="play-muted">Includes {dollars(quote.tax)} tax.</p>}
          <p className="play-muted">Yours to keep in your Library, with updates from the creator.</p>
          {quote.refundPolicy && (
            <details className="play-policy" open>
              <summary>Refund policy: {quote.refundPolicy.title}</summary>
              <p>{quote.refundPolicy.text}</p>
              <p className="play-muted">Refunds are handled by the game's creator, like other sales on Foundry. Ask from Purchases in your account.</p>
            </details>
          )}
          <label className="play-check">
            <input type="checkbox" checked={delivery} onChange={event => setDelivery(event.target.checked)} />
            <span>{quote.immediateConsent}</span>
          </label>
          <label className="play-check">
            <input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} />
            <span>{quote.acceptanceText}</span>
          </label>
          <PurchaseConfirmationBox
            state={confirmation}
            variant="play"
            itemTitle="this Foundry Play game"
            priceLabel={`${dollars(quote.total)} before tax`}
            accountEmail={account?.email}
          />
        </>
      )}
      {error && <p className="play-form-error" role="alert">{error}</p>}
      <div className="play-actions">
        <button type="button" className="play-button play-button-accent" disabled={busy || !quote || !delivery || !accepted || !confirmation.isReady()} onClick={pay}>Continue to payment</button>
        <button type="button" className="play-button" onClick={onClose}>Cancel</button>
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
