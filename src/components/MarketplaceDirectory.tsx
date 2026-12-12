import { useState, type ReactNode } from "react";
import { ArrowRight, Check, ShieldCheck, Warning } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { PackageXRayBadge } from "./BrandMarks";
import {
  MarketCard,
  MarketRatingSummary,
  MarketWishlistButton,
  marketFileSize,
  marketLabel,
  productPrice
} from "./MarketplaceUI";
import { useProductXRay } from "./PackageXRay";
import { PayoutSplitBar, usePublicMarketSplitTerms } from "./SellerNetPreview";
import type { MarketProduct } from "../domain/marketplace";
import { profilePath } from "../domain/profile-path";
import type { PackageXRay as XRay, XRayTrustTier } from "../services/trust";
import "../foundry-commerce.css";

type ProductCreator = { id: string; name: string; slug?: string };

const READABILITY_LABELS: Record<XRay["sourceReadability"], string> = {
  all_readable: "100% readable source",
  mixed: "Mixed source & binaries",
  binaries_only: "Compiled binaries only",
  non_code: "Media & non-code assets"
};

const TIER_LABELS: Record<XRayTrustTier, { label: string; tone: "good" | "warn" | "danger" | "neutral" }> = {
  transparent_source: { label: "Transparent Source", tone: "good" },
  signed_binary: { label: "Signed Binary", tone: "good" },
  unsigned_binary: { label: "Unsigned Binary", tone: "warn" },
  non_code: { label: "Media & Assets", tone: "neutral" },
  flagged: { label: "Flagged Signals", tone: "danger" }
};

function lowestProductCents(product: MarketProduct): number {
  if (product.pricing === "free") return 0;
  const amounts = (product.licenses || [])
    .map(license => (product.pricing === "pay-what-you-want" ? license.minimum : license.price))
    .filter(value => Number.isFinite(value) && value >= 0);
  return amounts.length ? Math.min(...amounts) : 0;
}

function MarketplaceQuickInspector({
  product,
  creator,
  saved,
  onSaved
}: {
  product: MarketProduct;
  creator?: ProductCreator;
  saved: boolean;
  onSaved: () => Promise<unknown>;
}) {
  const href = `/marketplace/products/${encodeURIComponent(product.id)}`;
  const isPreorder = product.releaseState === "preorder";
  const xray = useProductXRay(product.id, { enabled: !isPreorder });
  const lowestCents = lowestProductCents(product);
  const splitTerms = usePublicMarketSplitTerms(product.pricing !== "free" && lowestCents > 0);
  const primaryFile = xray.data?.files?.[0];
  const fileScan = primaryFile?.xray;
  const tier = fileScan?.trustTier ? TIER_LABELS[fileScan.trustTier] : undefined;

  return (
    <aside className="market-inspector" aria-label="Listing quick inspector">
      <div className="market-inspector-head">
        <div className="market-inspector-tags">
          <span className="market-inspector-chip">{marketLabel(product.category)}</span>
          <span className="market-inspector-chip">{marketLabel(product.releaseState)}</span>
        </div>
        <MarketWishlistButton product={product} saved={saved} onSaved={onSaved} />
      </div>

      <div className="market-inspector-title-block">
        <h2>
          <Link to={href}>{product.title}</Link>
        </h2>
        <div className="market-inspector-byline">
          {creator && (
            <span>
              by <Link to={profilePath(creator)}>{creator.name}</Link>
            </span>
          )}
          <strong className="market-inspector-price">{productPrice(product)}</strong>
        </div>
        {product.summary && <p className="market-inspector-summary">{product.summary}</p>}
        {product.rating?.count ? <MarketRatingSummary rating={product.rating} /> : null}
        {product.platforms.length > 0 && (
          <p className="market-inspector-platforms">{product.platforms.join(" · ")}</p>
        )}
      </div>

      <section className="market-inspector-section" aria-label="Package X-Ray summary">
        <div className="market-inspector-sec-head">
          <PackageXRayBadge size="large" iconSize={18} />
          {xray.data?.releaseVersion && (
            <span className="market-inspector-mono">v{xray.data.releaseVersion}</span>
          )}
        </div>

        {isPreorder ? (
          <p className="market-inspector-note">
            Preorder listing: Package X-Ray inspects release archives automatically once files ship.
          </p>
        ) : xray.loading && !xray.data ? (
          <p className="market-inspector-note">Checking Package X-Ray summary…</p>
        ) : primaryFile && fileScan ? (
          <div className="market-inspector-xray-body">
            {tier && (
              <span className={`market-inspector-tier is-${tier.tone}`}>
                {tier.tone === "good" ? (
                  <ShieldCheck size={13} aria-hidden="true" />
                ) : tier.tone === "warn" || tier.tone === "danger" ? (
                  <Warning size={13} aria-hidden="true" />
                ) : (
                  <Check size={13} aria-hidden="true" />
                )}
                {tier.label}
              </span>
            )}
            <dl className="market-inspector-specs">
              <div>
                <dt>Archive</dt>
                <dd className="market-inspector-mono">
                  {primaryFile.filename} ({marketFileSize(primaryFile.size)})
                </dd>
              </div>
              <div>
                <dt>Readability</dt>
                <dd>{READABILITY_LABELS[fileScan.sourceReadability]}</dd>
              </div>
              <div>
                <dt>Outbound hosts</dt>
                <dd className={fileScan.outboundHostCount === 0 ? "is-clean" : undefined}>
                  {fileScan.outboundHostCount === 0
                    ? "0 detected"
                    : `${fileScan.outboundHostCount} (${fileScan.outboundHosts.slice(0, 2).join(", ")})`}
                </dd>
              </div>
              <div>
                <dt>Obfuscation</dt>
                <dd className={!fileScan.obfuscationSuspected ? "is-clean" : "is-warn"}>
                  {fileScan.obfuscationSuspected ? "Suspected" : "None detected"}
                </dd>
              </div>
              {primaryFile.sha256 && (
                <div>
                  <dt>SHA-256</dt>
                  <dd className="market-inspector-mono">{primaryFile.sha256.slice(0, 16)}…</dd>
                </div>
              )}
            </dl>
          </div>
        ) : (
          <p className="market-inspector-note">
            Every release archive is statically scanned for readability, outbound hosts, and
            SHA-256. Open Deliverables on the product page for full inspection details.
          </p>
        )}
      </section>

      <section className="market-inspector-section" aria-label="Creator payout split">
        <div className="market-inspector-sec-head">
          <h3>Creator Payout Split</h3>
          <Link className="market-inspector-mini-link" to="/pricing">
            Fee table
          </Link>
        </div>

        {product.pricing === "free" ? (
          <div className="market-inspector-free-split">
            <div className="market-inspector-free-bar" aria-hidden="true" />
            <p className="market-inspector-note">
              <strong>Free download</strong> · $0 platform fee, scanned via Package X-Ray.
            </p>
          </div>
        ) : splitTerms && lowestCents > 0 ? (
          <>
            <PayoutSplitBar price={lowestCents} terms={splitTerms} creatorLabel="Creator" compact />
            <p className="market-inspector-note">
              Shown at {splitTerms.tierLabel}. Creator plans pay up to 97% before Stripe processing.
            </p>
          </>
        ) : (
          <p className="market-inspector-note">
            Creators keep up to 97% of paid sales before Stripe card fees. Exact splits are shown
            itemized before checkout.
          </p>
        )}
      </section>

      <div className="market-inspector-actions">
        <Link className="button" to={href}>
          Open Full Product Page
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <Link className="text-link" to={`${href}?tab=deliverables`}>
          Deliverables &amp; Full Package X-Ray
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}

/** Master-detail Marketplace catalogue: 3-column listing grid paired with a pinned right-hand
 * quick inspector for Package X-Ray and creator payout split inspection. */
export function MarketplaceDirectory({
  products,
  creators,
  wishlistedIds,
  onSaved,
  after
}: {
  products: MarketProduct[];
  creators: ProductCreator[];
  wishlistedIds: string[];
  onSaved: () => Promise<unknown>;
  after?: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => products[0]?.id || "");
  const selected = products.find(product => product.id === selectedId) || products[0];
  const selectedCreator = selected
    ? creators.find(profile => profile.id === selected.ownerId)
    : undefined;

  return (
    <div className="market-master-detail">
      <div className="market-results">
        <div className="market-grid" aria-label="Marketplace products" role="group">
          {products.map((product, index) => {
            const isSelected = selected?.id === product.id;
            return (
              <MarketCard
                key={product.id}
                product={product}
                creator={creators.find(profile => profile.id === product.ownerId)}
                priority={index < 3}
                action={
                  <>
                    <button
                      type="button"
                      className={`button subtle small market-inspect-btn${isSelected ? " is-selected" : ""}`}
                      aria-pressed={isSelected}
                      aria-label={`Inspect ${product.title}`}
                      onClick={() => setSelectedId(product.id)}
                    >
                      Inspect
                    </button>
                    <MarketWishlistButton
                      product={product}
                      saved={wishlistedIds.includes(product.id)}
                      onSaved={onSaved}
                    />
                    <span className="market-card-split-note">
                      {product.pricing === "free" ? "Free · 0% fee" : "Up to 97% creator split"}
                    </span>
                  </>
                }
              />
            );
          })}
          {after}
        </div>
      </div>

      {selected && (
        <MarketplaceQuickInspector
          product={selected}
          creator={selectedCreator}
          saved={wishlistedIds.includes(selected.id)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
