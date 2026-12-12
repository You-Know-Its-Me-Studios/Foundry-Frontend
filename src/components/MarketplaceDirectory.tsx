import { useState, type ReactNode } from "react";
import { ArrowRight, Check, ShieldCheck, Warning } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { BrowseLink } from "./BrowseReturn";
import { PackageXRayBadge } from "./BrandMarks";
import { ResponsiveMedia } from "./ResponsiveMedia";
import {
  MarketRatingSummary,
  MarketWishlistButton,
  marketFileSize,
  marketLabel,
  productPrice
} from "./MarketplaceUI";
import { useProductXRay } from "./PackageXRay";
import { PayoutSplitBar, usePublicMarketSplitTerms } from "./SellerNetPreview";
import { useProductImpression } from "../app/impressions";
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

const TIER_LABELS: Record<
  XRayTrustTier,
  { label: string; tone: "good" | "warn" | "danger" | "neutral" }
> = {
  transparent_source: { label: "Transparent Source", tone: "good" },
  signed_binary: { label: "Signed Binary", tone: "good" },
  unsigned_binary: { label: "Unsigned Binary", tone: "warn" },
  non_code: { label: "Media & Assets", tone: "neutral" },
  flagged: { label: "Flagged Signals", tone: "danger" }
};

function categoryCode(category: MarketProduct["category"]): string {
  const codes: Record<string, string> = {
    "small-games": "GAME",
    "tools-utilities": "TOOL",
    "game-assets": "ASST",
    "plugins-extensions": "PLUG",
    "templates-starters": "TMPL",
    "code-components": "CODE",
    "ai-workflows": "FLOW",
    audio: "AUDI",
    "coding-assistant-tools": "MCP"
  };
  return codes[category] || "ITEM";
}

function titleMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return title.trim().slice(0, 2).toUpperCase() || "MK";
}

function lowestProductCents(product: MarketProduct): number {
  if (product.pricing === "free") return 0;
  const amounts = (product.licenses || [])
    .map(license => (product.pricing === "pay-what-you-want" ? license.minimum : license.price))
    .filter(value => Number.isFinite(value) && value >= 0);
  return amounts.length ? Math.min(...amounts) : 0;
}

function splitChipLabel(product: MarketProduct): string {
  if (product.pricing === "free") return "FREE";
  const hasTeam = (product.licenses || []).some(license => Boolean(license.team));
  if (hasTeam || (product.licenses || []).length > 1) return "SPLIT";
  return "SOLO";
}

function scriptsSummary(scan: XRay): { text: string; tone: "clean" | "warn" | "neutral" } {
  const hooks = scan.supplyChain?.installHooks?.length || 0;
  const touchCount = Object.values(scan.touchpoints || {}).filter(Boolean).length;
  if (hooks > 0) {
    return { text: `${hooks} install ${hooks === 1 ? "hook" : "hooks"}`, tone: "warn" };
  }
  if (touchCount > 0) {
    return {
      text: `${touchCount} system ${touchCount === 1 ? "touchpoint" : "touchpoints"}`,
      tone: "neutral"
    };
  }
  return { text: "0 hooks · 0 shell exec", tone: "clean" };
}

function formatVersionTag(version?: string): string {
  if (!version) return "";
  return `v${version.replace(/^v+/i, "")}`;
}

/** Concept 6 dense studio marketplace card: compact 16:10 dark architectural cover, single-line
 * metadata, crisp price + split chip footer, and click-to-inspect selection without per-card yellow CTA spam. */
function MarketplaceStudioCard({
  product,
  creator,
  priority,
  selected,
  saved,
  onSelect,
  onSaved
}: {
  product: MarketProduct;
  creator?: ProductCreator;
  priority: boolean;
  selected: boolean;
  saved: boolean;
  onSelect: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const seen = useProductImpression(product.id);
  const [imageFailed, setImageFailed] = useState(false);
  const href = `/marketplace/products/${encodeURIComponent(product.id)}`;
  const preview = product.previews?.find(entry => entry.kind === "image");
  const hasImage = !imageFailed && Boolean(preview?.mediaId || preview?.url);
  const code = categoryCode(product.category);
  const metaParts = [creator?.name, product.platforms?.slice(0, 2).join(" · ")].filter(Boolean);

  return (
    <article
      ref={seen}
      className={`market-card market-studio-card${selected ? " is-selected" : ""}`}
      data-category={product.category}
      onClick={event => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("a, button")) return;
        onSelect();
      }}
    >
      <button
        type="button"
        className="market-studio-media market-studio-media-btn"
        aria-pressed={selected}
        aria-label={`Inspect ${product.title}`}
        onClick={onSelect}
      >
        {hasImage ? (
          <ResponsiveMedia
            mediaId={preview?.mediaId}
            src={preview?.url}
            media={preview?.media}
            alt={preview?.alt || product.title}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            imageWidth={480}
            sizes="(max-width: 720px) 100vw, 300px"
            retryable={false}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="market-studio-cover-art" aria-hidden="true">
            <span className="market-cover-code">{code}</span>
            <span className="market-cover-monogram">{titleMonogram(product.title)}</span>
          </span>
        )}
        <span className="market-media-badges">
          {product.demo && <span className="market-media-tag">DEMO</span>}
          {selected && <span className="market-viewing-badge">VIEWING</span>}
        </span>
      </button>

      <div className="market-studio-body">
        <div className="market-studio-tags">
          <span className="market-card-category" title={marketLabel(product.category)}>
            {marketLabel(product.category)}
          </span>
          {product.releaseState !== "preorder" && (
            <span className="market-card-xray-pill" aria-label="Package X-Ray inspected">
              <ShieldCheck size={11} aria-hidden="true" />
              X-RAY
            </span>
          )}
        </div>

        <h2 className="market-studio-title">
          <BrowseLink to={href}>{product.title}</BrowseLink>
        </h2>

        <p className="market-studio-meta">
          {metaParts.length > 0 ? metaParts.join(" · ") : marketLabel(product.releaseState)}
        </p>

        <div className="market-studio-foot">
          <strong className="market-studio-price">{productPrice(product)}</strong>
          <div className="market-studio-foot-right">
            <span className="market-split-tag">{splitChipLabel(product)}</span>
            <MarketWishlistButton product={product} saved={saved} onSaved={onSaved} />
          </div>
        </div>
      </div>
    </article>
  );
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
  const scriptInfo = fileScan ? scriptsSummary(fileScan) : null;
  const scriptToneClass =
    scriptInfo?.tone === "clean"
      ? "is-clean"
      : scriptInfo?.tone === "warn"
        ? "is-warn"
        : undefined;

  return (
    <aside className="market-inspector" aria-label="Listing quick inspector">
      <div className="market-inspector-head">
        <div className="market-inspector-tags">
          <span className="market-inspector-chip">{marketLabel(product.category)}</span>
          <span className="market-inspector-chip">{marketLabel(product.releaseState)}</span>
          {(xray.data?.releaseVersion || product.latestVersion) && (
            <span className="market-inspector-chip">
              {formatVersionTag(xray.data?.releaseVersion || product.latestVersion)}
            </span>
          )}
        </div>
        <MarketWishlistButton product={product} saved={saved} onSaved={onSaved} />
      </div>

      <div className="market-inspector-title-block">
        <h2>
          <Link to={href}>{product.title}</Link>
        </h2>
        <div className="market-inspector-byline">
          {creator ? (
            <span>
              by <Link to={profilePath(creator)}>{creator.name}</Link>
            </span>
          ) : (
            <span>Foundry Creator</span>
          )}
          {product.rating?.count ? <MarketRatingSummary rating={product.rating} /> : null}
        </div>
        {product.summary && <p className="market-inspector-summary">{product.summary}</p>}
        {product.platforms.length > 0 && (
          <p className="market-inspector-platforms">{product.platforms.join(" · ")}</p>
        )}
      </div>

      <div className="market-inspector-buy-row">
        <strong className="market-inspector-price">{productPrice(product)}</strong>
        <Link className="button small market-inspector-cta" to={href}>
          {product.pricing === "free" ? "Get Free" : "Buy / Open"}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <section className="market-inspector-section" aria-label="Package X-Ray summary">
        <div className="market-inspector-sec-head">
          <PackageXRayBadge size="small" iconSize={16} />
          <Link className="market-inspector-mini-link" to={`${href}?tab=deliverables`}>
            Full report
          </Link>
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
                  <ShieldCheck size={12} aria-hidden="true" />
                ) : tier.tone === "warn" || tier.tone === "danger" ? (
                  <Warning size={12} aria-hidden="true" />
                ) : (
                  <Check size={12} aria-hidden="true" />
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
              {scriptInfo && (
                <div>
                  <dt>Scripts</dt>
                  <dd className={scriptToneClass}>
                    {scriptInfo.text}
                  </dd>
                </div>
              )}
              <div>
                <dt>Outbound hosts</dt>
                <dd className={fileScan.outboundHostCount === 0 ? "is-clean" : undefined}>
                  {fileScan.outboundHostCount === 0
                    ? "0 detected"
                    : `${fileScan.outboundHostCount} (${fileScan.outboundHosts.slice(0, 2).join(", ")})`}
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
            Every release archive is statically scanned for readability, scripts, outbound hosts,
            and SHA-256. Open the full listing for complete inspection details.
          </p>
        )}
      </section>

      <section className="market-inspector-section" aria-label="Creator payout split">
        <div className="market-inspector-sec-head">
          <h3>Payout Split</h3>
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
              Shown at {splitTerms.tierLabel}. Creator plans keep up to 97% before Stripe card fees.
            </p>
          </>
        ) : (
          <p className="market-inspector-note">
            Creators keep up to 97% of paid sales before Stripe card fees. Exact splits are shown
            itemized before checkout.
          </p>
        )}
      </section>

      <div className="market-inspector-foot">
        <Link className="text-link small" to={href}>
          Open full listing page <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}

/** Concept 6 Master-Detail Marketplace: dense 3-column studio grid paired with a 340px sticky
 * right-hand Package X-Ray and Payout Split live inspector. */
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
          {products.map((product, index) => (
            <MarketplaceStudioCard
              key={product.id}
              product={product}
              creator={creators.find(profile => profile.id === product.ownerId)}
              priority={index < 3}
              selected={selected?.id === product.id}
              saved={wishlistedIds.includes(product.id)}
              onSelect={() => setSelectedId(product.id)}
              onSaved={onSaved}
            />
          ))}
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
