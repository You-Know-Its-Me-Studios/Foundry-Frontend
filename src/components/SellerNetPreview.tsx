import { expansionServices, useExpansion } from "../app/expansion";
import styles from "./SellerNetPreview.module.css";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

export type SellerFeeTerms = {
  /** Foundry's fee on this seller's paid sales, in basis points. */
  feeBps: number;
  /** The card processing estimate: a share of the price in basis points, plus a fixed amount in cents. */
  processingBps: number;
  processingFixed: number;
};

/** What one sale at this price leaves the seller, rounded as the server rounds a sale's fee. */
export function sellerNet(price: number, terms: SellerFeeTerms) {
  const fee = Math.round((price * terms.feeBps) / 10000);
  const processing = Math.round((price * terms.processingBps) / 10000) + terms.processingFixed;
  return { fee, processing, keeps: price - fee - processing };
}

/** The seller's own fee and the card processing estimate, both from the server; nothing here is a
 * rate of its own. `storeFeeBps` is the fee a page already holds for the store being edited; without
 * it the signed-in member's fee on their own sales is used. Undefined until loaded, or when off. */
export function useSellerFeeTerms(enabled: boolean, storeFeeBps?: number): SellerFeeTerms | undefined {
  const data = useExpansion("pricing", () => expansionServices.commerce.pricing(), { enabled }).data;
  const feeBps = storeFeeBps ?? data?.membership?.platformFeeBps;
  if (!enabled || !data?.pricing || feeBps === undefined) return undefined;
  return {
    feeBps,
    processingBps: data.pricing.processingBps,
    processingFixed: data.pricing.processingFixed
  };
}

/** What the seller keeps from one sale at the price being entered. Shows nothing for a free item
 * or before the seller's fee is known. */
export function SellerNetPreview({
  price,
  terms,
  priceLabel = "Price"
}: {
  price: number;
  terms?: SellerFeeTerms;
  priceLabel?: string;
}) {
  if (!terms || !Number.isFinite(price) || price <= 0) return null;
  const { fee, processing, keeps } = sellerNet(price, terms);
  return (
    <div className={styles.net} role="group" aria-label={`What you keep from one sale: ${priceLabel}`}>
      <dl>
        <div>
          <dt>{priceLabel}</dt>
          <dd>{money(price)}</dd>
        </div>
        <div>
          <dt>Foundry fee ({terms.feeBps / 100}%)</dt>
          <dd>{money(-fee)}</dd>
        </div>
        <div>
          <dt>
            Card processing, estimated at {terms.processingBps / 100}% + {money(terms.processingFixed)}
          </dt>
          <dd>{money(-processing)}</dd>
        </div>
        <div className={styles.total}>
          <dt>You keep</dt>
          <dd>{money(keeps)}</dd>
        </div>
      </dl>
      <p>Actual card fees depend on your own Stripe account.</p>
      <p>Taxes are separate.</p>
    </div>
  );
}
