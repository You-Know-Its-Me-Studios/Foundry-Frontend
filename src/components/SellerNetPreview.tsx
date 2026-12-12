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
  const data = useExpansion(
    "pricing",
    () => (expansionServices.commerce?.pricing ? expansionServices.commerce.pricing() : Promise.resolve(undefined)),
    { enabled: enabled && Boolean(expansionServices.commerce?.pricing) }
  ).data;
  const feeBps = storeFeeBps ?? data?.membership?.platformFeeBps;
  if (!enabled || !data?.pricing || feeBps === undefined) return undefined;
  return {
    feeBps,
    processingBps: data.pricing.processingBps,
    processingFixed: data.pricing.processingFixed
  };
}

/** Public baseline fee terms from `/commerce/pricing` (uses the member's fee if signed in, or the
 * standard free-tier seller commission configured by the server). Undefined until loaded. */
export function usePublicMarketSplitTerms(enabled: boolean): (SellerFeeTerms & { tierLabel: string }) | undefined {
  const data = useExpansion(
    "pricing",
    () => (expansionServices.commerce?.pricing ? expansionServices.commerce.pricing() : Promise.resolve(undefined)),
    { enabled: enabled && Boolean(expansionServices.commerce?.pricing) }
  ).data;
  if (!enabled || !data?.pricing) return undefined;
  const memberFee = data.membership?.platformFeeBps;
  const standardFee = data.pricing.memberships?.free?.productCommissionBps;
  const feeBps = memberFee ?? standardFee;
  if (feeBps === undefined) return undefined;
  return {
    feeBps,
    processingBps: data.pricing.processingBps,
    processingFixed: data.pricing.processingFixed,
    tierLabel: memberFee !== undefined && data.membership?.name ? `${data.membership.name} rate` : "Standard rate"
  };
}

/** Shared horizontal stacked bar visualizing creator net payout vs Foundry fee vs estimated card processing. */
export function PayoutSplitBar({
  price,
  terms,
  creatorLabel = "Creator",
  compact = false
}: {
  price: number;
  terms: SellerFeeTerms;
  creatorLabel?: string;
  compact?: boolean;
}) {
  if (!Number.isFinite(price) || price <= 0) return null;
  const { fee, processing, keeps } = sellerNet(price, terms);
  const safeKeeps = Math.max(0, keeps);
  const total = Math.max(1, safeKeeps + Math.max(0, fee) + Math.max(0, processing));
  const keepsPct = Math.round((safeKeeps / total) * 100);
  const feePct = Math.round((Math.max(0, fee) / total) * 100);
  const processingPct = Math.max(0, 100 - keepsPct - feePct);

  return (
    <div className={`${styles.splitWrap}${compact ? ` ${styles.splitCompact}` : ""}`}>
      <div
        className={styles.splitBar}
        role="img"
        aria-label={`${creatorLabel} keeps ${money(keeps)} (${keepsPct}%), Foundry fee ${money(fee)} (${terms.feeBps / 100}%), estimated card processing ${money(processing)}`}
      >
        {keepsPct > 0 && <span className={styles.segCreator} style={{ width: `${keepsPct}%` }} />}
        {feePct > 0 && <span className={styles.segFoundry} style={{ width: `${feePct}%` }} />}
        {processingPct > 0 && <span className={styles.segProcessing} style={{ width: `${processingPct}%` }} />}
      </div>
      <div className={styles.splitLegend}>
        <span>
          <i className={`${styles.dot} ${styles.dotCreator}`} aria-hidden="true" />
          {creatorLabel}: <strong>{money(keeps)}</strong> ({keepsPct}%)
        </span>
        <span>
          <i className={`${styles.dot} ${styles.dotFoundry}`} aria-hidden="true" />
          Foundry ({terms.feeBps / 100}%): <strong>{money(fee)}</strong>
        </span>
        <span>
          <i className={`${styles.dot} ${styles.dotProcessing}`} aria-hidden="true" />
          Est. Stripe: <strong>{money(processing)}</strong>
        </span>
      </div>
    </div>
  );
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
      <PayoutSplitBar price={price} terms={terms} creatorLabel="You keep" />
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
