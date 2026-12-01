import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link, useNavigate } from "./ApplicationNavigation";
import { RatingBadge } from "./RatingBadge";
import {
  ArrowRight,
  ShoppingCart,
  DownloadSimple,
  BookmarkSimple,
  ShieldCheck
} from "@/components/icons";
import { PackageXRayMark } from "./BrandMarks";
import { Deliverables } from "./Deliverables";
import { useProductImpression } from "../app/impressions";
import type { MarketProduct, MarketQuote } from "../domain/marketplace";
import { marketplaceServices as market } from "../services/marketplace";
import { useApp, usePerson, useTask } from "../app/state";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "./PurchaseConfirmation";
import { authenticationPath } from "../domain/application";
import "../foundry-commerce.css";

import { DateLabel, ErrorBox, Modal } from "./ui";
import { InlineLoader } from "./loading/Loaders";
import { BrowseCardAside, BrowseCardMain, BrowseCardTitle, BrowseFacts, BrowseMedia } from "./browse/BrowseCard";
import { BrowseLink } from "./BrowseReturn";
import { profilePath } from "../domain/profile-path";
import { RatingStars } from "./StarRating";
export const marketLabels: Record<string, string> = {
  "small-games": "Small Games",
  "tools-utilities": "Tools & Utilities",
  "game-assets": "Game Assets",
  "plugins-extensions": "Plugins & Extensions",
  "templates-starters": "Templates & Starter Projects",
  "code-components": "Code Components",
  "ai-workflows": "AI Workflows & Automations",
  audio: "Audio",
  "coding-assistant-tools": "Coding Assistant Tools",
  "claude-code": "Claude Code",
  codex: "Codex",
  "windows-10": "Windows 10",
  "windows-11": "Windows 11",
  free: "Free",
  fixed: "Fixed Price",
  purchase: "Product Purchase",
  "pay-what-you-want": "Pay What You Want",
  finished: "Finished",
  "early-access": "Early Access",
  preorder: "Preorder",
  draft: "Draft",
  published: "Published",
  delisted: "Delisted",
  hidden: "Hidden",
  pending: "Pending",
  "awaiting-release": "Not Charged · Awaiting Release",
  processing: "Charge In Progress",
  "requires-action": "Payment Needs Attention",
  paid: "Confirmed",
  failed: "Failed",
  cancelled: "Cancelled",
  cancelling: "Cancellation Pending",
  suspended: "Suspended",
  void: "Voided",
  uncollectible: "Uncollectible",
  "not-applicable": "Not Applicable",
  "partially-refunded": "Partially Refunded",
  refunded: "Refunded",
  disputed: "Disputed",
  uploading: "Uploading",
  quarantined: "Awaiting Inspection",
  scanning: "Antivirus Scan In Progress",
  clean: "Antivirus Scan Passed",
  inspecting: "Inspecting File",
  inspection_passed: "Inspection Passed",
  threat_detected: "Threat Detected",
  review_required: "Review Required",
  inspection_failed: "Inspection Failed",
  rejected: "File Rejected",
  deleted: "Removed",
  scheduled: "Scheduled",
  standard: "Standard",
  launch: "Launch",
  growth: "Growth",
  unlimited: "Unlimited",
  owner: "Owner",
  manager: "Manager",
  invited: "Invited",
  active: "Active",
  revoked: "Revoked",
  "not-started": "Not Started",
  ready: "Ready",
  restricted: "Restricted",
  disconnected: "Disconnected",
  "past-due": "Past Due",
  incomplete: "Incomplete",
  none: "Not Subscribed",
  support: "Product Support",
  refund: "Refund Request",
  fraud: "Fraud",
  safety: "Safety",
  security: "Security",
  rights: "Rights",
  rating: "Wrong Rating",
  open: "Open",
  answered: "Answered",
  escalated: "Escalated",
  resolved: "Resolved",
  "purchased-release": "Purchased Release",
  "one-year": "One Year of Updates",
  "all-updates": "All Future Updates",
  "major-version": "Selected Major Version"
};
export const marketLabel = (value: string) => marketLabels[value] || value;
// Built once: product grids format many prices per render.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (amount: number) => usd.format(amount / 100);
export function marketFileSize(bytes: number) {
  const unit = bytes >= 1e9 ? "GB" : bytes >= 1e6 ? "MB" : bytes >= 1e3 ? "KB" : "B",
    divisor = unit === "GB" ? 1e9 : unit === "MB" ? 1e6 : unit === "KB" ? 1e3 : 1;
  return `${(bytes / divisor).toLocaleString("en-US", { maximumFractionDigits: unit === "B" ? 0 : 2 })} ${unit}`;
}
export function productPrice(product: MarketProduct) {
  const amounts = product.licenses.map(l =>
      product.pricing === "pay-what-you-want" ? l.minimum : l.price
    ),
    min = Math.min(...amounts);
  return product.pricing === "free"
    ? "Free"
    : product.pricing === "pay-what-you-want"
      ? min
        ? `${money(min)} Minimum`
        : "Pay What You Want"
      : new Set(amounts).size > 1
        ? `From ${money(min)}`
        : money(min);
}
/** A product's average star rating and review count, on cards and product pages. */
export function MarketRatingSummary({ rating }: { rating?: MarketProduct["rating"] }) {
  if (!rating?.count || rating.average === null)
    return <p className="rating-summary market-rating">No Reviews Yet</p>;
  return (
    <p className="rating-summary market-rating">
      <RatingStars value={rating.average} />
      <span>
        <span aria-hidden="true">
          {new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(rating.average)} / 5 ·{" "}
        </span>
        {rating.count} {rating.count === 1 ? "Review" : "Reviews"}
      </span>
    </p>
  );
}
/** Coding Assistant Tools compatibility, as plain text badges: the companies' brand terms do not
 * permit using their logos here without approval. */
export function CodingBadges({ product }: { product: MarketProduct }) {
  const badges = [...(product.codingCompatibility?.agents || []), ...(product.codingCompatibility?.windows || [])];
  if (!badges.length) return null;
  return (
    <ul className="market-compatibility" aria-label="Works With">
      {badges.map(badge => (
        <li key={badge}>{marketLabel(badge)}</li>
      ))}
    </ul>
  );
}
export function MarketCard({
  product,
  variant = "gallery",
  creator,
  action,
  priority = false
}: {
  product: MarketProduct;
  variant?: "gallery" | "compact";
  creator?: { id: string; name: string };
  action?: ReactNode;
  /** One of the first cards on screen: loads at once, ahead of other images. */
  priority?: boolean;
}) {
  const preview = product.previews.find(p => p.kind === "image");
  const seen = useProductImpression(product.id);
  return (
    <article
      ref={seen}
      className={`browse-card browse-card-${variant} market-card`}
      data-category={product.category}
    >
      <BrowseMedia
        to={`/marketplace/products/${product.id}`}
        src={preview?.url}
        mediaId={preview?.mediaId}
        media={preview?.media}
        alt={preview?.alt}
        kind="product"
        badge={product.demo ? "Demo" : undefined}
        priority={priority}
      />
      <BrowseCardMain>
        <BrowseCardTitle
          to={`/marketplace/products/${product.id}`}
          title={product.title}
          stretch={false}
        />
        <p className="browse-card-secondary">
          {creator && (
            <>
              <Link to={profilePath(creator)}>{creator.name}</Link> ·{" "}
            </>
          )}
          {marketLabel(product.category)}
        </p>
        <p className="browse-card-description">{product.summary}</p>
        {product.category === "coding-assistant-tools" && <CodingBadges product={product} />}
      </BrowseCardMain>
      <BrowseCardAside>
        <strong className="browse-card-price">{productPrice(product)}</strong>
        {/* Cards keep concise fact markers beside the price; full specs stay on detail. */}
        {product.rating?.count ? (
          <MarketRatingSummary rating={product.rating} />
        ) : product.contentRating?.rating ? (
          <RatingBadge rating={product.contentRating.rating} tags={product.contentRating.tags} size="small" />
        ) : null}
        <BrowseFacts
          facts={[
            ["Release", marketLabel(product.releaseState)],
            product.platforms.length > 0 && ["Platform", product.platforms.slice(0, 3).join(" · ")],
            // A preorder has no files yet; anything else downloads through inspection.
            product.releaseState !== "preorder" && [
              "Files",
              <span key="trust" className="market-card-trust">
                <span
                  className="market-card-scanned"
                  title="Automated file inspection"
                  aria-label="Automated file inspection"
                  role="img"
                >
                  <ShieldCheck size={18} weight="bold" aria-hidden="true" />
                </span>
                <span title="Package X-Ray inspected" aria-label="Package X-Ray inspected" role="img">
                  <PackageXRayMark size={18} />
                </span>
                Inspected
              </span>
            ]
          ]}
        />
        <div className="browse-card-actions">
          <BrowseLink className="text-link" to={`/marketplace/products/${product.id}`}>
            View product
            <ArrowRight size={16} aria-hidden="true" />
          </BrowseLink>
          {action}
        </div>
      </BrowseCardAside>
    </article>
  );
}

export function MarketWishlistButton({
  product,
  saved,
  onSaved
}: {
  product: MarketProduct;
  saved: boolean;
  onSaved: () => Promise<unknown>;
}) {
  const person = usePerson(),
    task = useTask(),
    navigate = useNavigate(),
    location = useLocation();
  return (
    <div className="market-wishlist-control">
      <button
        type="button"
        className="icon-button market-wishlist"
        aria-label={`${saved ? "Remove" : "Save"} ${product.title} ${saved ? "from" : "to"} Wishlist`}
        aria-pressed={saved}
        disabled={task.pending}
        onClick={() => {
          if (!person) {
            navigate(
              authenticationPath(
                "/sign-in",
                "foundry",
                location.pathname + location.search + location.hash
              )
            );
            return;
          }
          void task.run(async () => {
            await market.wishlist(product.id, !saved);
            await onSaved();
          });
        }}
      >
        <BookmarkSimple size={20} weight={saved ? "fill" : "regular"} />
      </button>
      <ErrorBox error={task.error} />
    </div>
  );
}

/** Capability reads explain availability; consequential actions still validate on the server. */
export function MarketCapability({
  kind,
  available,
  error,
  retry,
  reason
}: {
  kind: "payment" | "delivery";
  available?: boolean;
  error?: Error;
  retry?: () => void;
  reason?: string;
}) {
  if (available === true && !error) return null;
  const subject = kind === "payment" ? "Payment availability" : "File delivery availability";
  if (error)
    return (
      <div className="info-box" role="alert">
        <p>{subject} couldn't be checked right now. Try again to continue.</p>
        {retry && (
          <button className="button subtle" type="button" onClick={retry}>
            Check Again
          </button>
        )}
      </div>
    );
  if (available === undefined)
    return (
      <p role="status">Checking {kind === "payment" ? "payment" : "file delivery"} availability…</p>
    );
  const paymentReason =
    reason === "Paid Marketplace checkout is not available yet."
      ? reason
      : "Paid checkout is currently unavailable. Please try again later.";
  return (
    <p className="info-box">
      {kind === "payment"
        ? paymentReason
        : "Downloads are unavailable right now. Your purchase is still in your library, so try opening it again later."}
    </p>
  );
}

export function MarketCheckout({
  quote,
  paidAvailable,
  availabilityError,
  retryAvailability,
  paymentReason,
  onClose,
  onComplete
}: {
  quote: MarketQuote;
  paidAvailable?: boolean;
  availabilityError?: Error;
  retryAvailability?: () => void;
  paymentReason?: string;
  onClose: () => void;
  onComplete?: () => Promise<void>;
}) {
  const { account } = useApp(),
    task = useTask(),
    navigate = useNavigate(),
    requestId = useRef(crypto.randomUUID()),
    [accepted, setAccepted] = useState(false),
    [delivery, setDelivery] = useState(false),
    [future, setFuture] = useState(false);
  const confirmation = usePurchaseConfirmationState();
  const preorder = quote.kind === "preorder",
    requiresSafeguard = quote.total > 0 || preorder,
    unavailable = quote.total > 0 && (paidAvailable !== true || !!availabilityError);
  return (
    <Modal title={preorder ? "Review Preorder" : "Review Your Cart"} onClose={onClose} wide>
      {quote.lines.map(line => (
        <section className="market-quote-line" key={line.id}>
          <div className="section-heading">
            <h3>{line.title}</h3>
            <strong>{money(line.productAmount)}</strong>
          </div>
          <Deliverables value={line.deliverables} />
          <p>
            {line.license.title} · {marketLabel(line.updatePolicy.kind)}
            {preorder && line.releaseDate && (
              <>
                {" "}
                · Announced <DateLabel value={line.releaseDate} />
              </>
            )}
          </p>
          {line.discount > 0 && <p className="small">Discount: {money(line.discount)}</p>}
          <details>
            <summary>License Terms</summary>
            <p>{line.license.text}</p>
          </details>
          {/* Refund terms only matter for something the buyer pays for. */}
          {line.productAmount > 0 && (
            <details>
              <summary>{line.refundPolicy.title}</summary>
              <p>{line.refundPolicy.text}</p>
            </details>
          )}
          {line.bundleSnapshots?.map(part => (
            <details key={part.productId}>
              <summary>{part.title} · Included License</summary>
              <p>{part.license.text}</p>
              <p>{marketLabel(part.updatePolicy.kind)}</p>
            </details>
          ))}
        </section>
      ))}

      {quote.ownedBundleCredits && quote.ownedBundleCredits.length > 0 && (
        <div className="info-box" role="note">
          {quote.ownedBundleCredits.map(credit => (
            <p key={credit.bundleId}>
              <strong>Complete-the-Collection ({credit.bundleTitle}):</strong> Skipped{" "}
              {credit.ownedProducts.map(item => item.title).join(", ")} (already in your library)
              {credit.ownedCredit > 0 ? ` · Credited ${money(credit.ownedCredit)}` : ""}.
            </p>
          ))}
        </div>
      )}

      <dl className="compact-definition">
        {!!quote.ownedCredit && quote.ownedCredit > 0 && (
          <div>
            <dt>Already-Owned Bundle Credit</dt>
            <dd>-{money(quote.ownedCredit)}</dd>
          </div>
        )}
        <div>
          <dt>Product Amount</dt>
          <dd>{money(quote.productAmount)}</dd>
        </div>
        <div>
          <dt>Tax</dt>
          <dd>
            {quote.tax === 0
              ? money(0)
              : preorder
                ? "Calculated at Release"
                : "Calculated in Stripe Before Confirmation"}
          </dd>
        </div>
        <div>
          <dt>{preorder ? "Charged Now" : "Total Before Tax"}</dt>
          <dd>{preorder ? money(0) : money(quote.total)}</dd>
        </div>
      </dl>
      {(quote.kind === "purchase" || quote.kind === "preorder") && quote.productAmount > 0 && (
        <p>
          Foundry takes a {quote.commissionRate / 100}% fee from the seller's sale to cover
          platform operations, hosting, and file delivery. Payment processing fees and taxes are
          separate.
        </p>
      )}

      {preorder && (
        <p>
          No charge today. Your saved payment method is charged when the release becomes available.
          You can cancel before release.
        </p>
      )}
      {preorder && (
        <label className="checkbox-label market-consent">
          <input type="checkbox" checked={future} onChange={e => setFuture(e.target.checked)} />
          {quote.preorderConsent}
        </label>
      )}
      {!preorder && quote.total > 0 && (
        <label className="checkbox-label market-consent">
          <input type="checkbox" checked={delivery} onChange={e => setDelivery(e.target.checked)} />
          {quote.immediateConsent}
        </label>
      )}
      <label className="checkbox-label market-consent">
        <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
        {quote.acceptanceText}
      </label>
      {requiresSafeguard && (
        <PurchaseConfirmationBox
          state={confirmation}
          itemTitle={quote.lines.map(line => line.title).join(", ")}
          priceLabel={
            preorder
              ? `${money(quote.total)} before tax (charged at release)`
              : `${money(quote.total)} before tax`
          }
          accountEmail={account?.email}
          isPreorder={preorder}
        />
      )}
      <ErrorBox error={task.error} />
      {quote.total > 0 && (
        <MarketCapability
          kind="payment"
          available={paidAvailable}
          error={availabilityError}
          retry={retryAvailability}
          reason={paymentReason}
        />
      )}
      <div className="actions">
        <button
          className="button"
          disabled={
            task.pending ||
            unavailable ||
            !accepted ||
            (preorder && !future) ||
            (!preorder && quote.total > 0 && !delivery) ||
            (requiresSafeguard && !confirmation.isReady())
          }
          onClick={() =>
            void task.run(async () => {
              const result = await market.checkout({
                quoteId: quote.id,
                requestId: requestId.current,
                accepted: true,
                immediateDelivery: delivery,
                withdrawalAcknowledged: delivery,
                preorderConsent: future ? quote.preorderConsent : "",
                ...(requiresSafeguard
                  ? {
                      purchaseConfirmation: confirmation.buildPayload({
                        digitalDelivery: !preorder && quote.total > 0
                      })
                    }
                  : {})
              });
              await onComplete?.();
              if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
              else {
                onClose();
                navigate(
                  `/workspace/library?order=${result.id}${preorder ? "&collection=orders" : ""}`
                );
              }
            })
          }
        >
          {unavailable ? (
            paidAvailable === undefined && !availabilityError ? (
              "Checking Payment Availability…"
            ) : (
              "Checkout Unavailable"
            )
          ) : preorder ? (
            `Confirm Preorder · ${money(quote.total)}`
          ) : quote.total ? (
            `Pay ${money(quote.total)}`
          ) : (
            "Add to Library"
          )}
          <ShoppingCart size={17} />
        </button>
        <button className="button subtle" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
/** Asked before opening a paid file in any way (downloading it or exploring its contents). */
export const IMMEDIATE_ACCESS_CONSENT =
  "I request immediate digital delivery. Where applicable law permits, I acknowledge that beginning delivery after my consent ends the change-of-mind withdrawal right. This does not affect mandatory rights for faults, nondelivery or misrepresentation.";
export function MarketAccess({
  file,
  paid,
  onClose,
  preview = false
}: {
  file: { id: string; name: string; purpose: string };
  paid: boolean;
  onClose: () => void;
  preview?: boolean;
}) {
  const [consent, setConsent] = useState(false),
    task = useTask();
  // Downloads start on the click that asked for them. Paid files first need the
  // buyer's immediate-delivery consent, which the law requires on each request.
  const direct = !paid;
  const start = () =>
    void task.run(async () => {
      const result = await market.access(file.id, "download", consent, preview);
      if (new URL(result.url).origin === window.location.origin)
        throw new Error("This download was blocked for security reasons. Please try again later.");
      // The delivery origin answers with Content-Disposition: attachment, so this
      // saves the file without leaving the page.
      const anchor = document.createElement("a");
      anchor.href = result.url;
      anchor.rel = "noreferrer";
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      onClose();
    });
  const started = useRef(false);
  useEffect(() => {
    if (!direct || started.current) return;
    started.current = true;
    start();
  });
  return (
    <Modal title="Download" onClose={onClose}>
      <h3>{file.name}</h3>
      {paid && (
        <label className="checkbox-label market-consent">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
          {IMMEDIATE_ACCESS_CONSENT}
        </label>
      )}
      <ErrorBox error={task.error} />
      {direct && task.pending ? (
        <InlineLoader label="Starting your download…" status />
      ) : (
        <button className="button" disabled={task.pending || (paid && !consent)} onClick={start}>
          <DownloadSimple size={18} />
          {task.error ? "Try Again" : "Download"}
        </button>
      )}
    </Modal>
  );
}
export function MarketLinks() {
  return (
    <div className="actions">
      <Link className="text-link" to="/marketplace">
        Marketplace
      </Link>
      <Link className="text-link" to="/workspace/storefront">
        Your Storefront
      </Link>
      <Link className="text-link" to="/workspace/library">
        Your Library <ArrowRight size={16} />
      </Link>
    </div>
  );
}
