import { ArrowRight, ImageSquare } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { PackageXRayMark } from "./BrandMarks";
import { BrowseLink } from "./BrowseReturn";
import {
  CodingBadges,
  MarketRatingSummary,
  MarketWishlistButton,
  marketLabel,
  productPrice
} from "./MarketplaceUI";
import { RatingBadge } from "./RatingBadge";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { SplitDirectory } from "./SplitDirectory";
import { useProductImpression } from "../app/impressions";
import type { MarketProduct } from "../domain/marketplace";
import { profilePath } from "../domain/profile-path";

type ProductCreator = { id: string; name: string; slug?: string };

function MarketplacePreviewCard({
  product,
  creator,
  saved,
  onSaved,
  inModal = false
}: {
  product: MarketProduct;
  creator?: ProductCreator;
  saved: boolean;
  onSaved: () => Promise<unknown>;
  inModal?: boolean;
}) {
  const preview = product.previews.find(item => item.kind === "image");
  const seen = useProductImpression(product.id);
  const href = `/marketplace/products/${product.id}`;

  return (
    <article
      ref={seen}
      className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
      data-category={product.category}
      aria-label={`${product.title} preview`}
    >
      {(preview?.mediaId || preview?.url) && (
        <BrowseLink
          className="split-preview-banner split-preview-banner-contain"
          to={href}
          tabIndex={-1}
          aria-hidden="true"
        >
          <ResponsiveMedia
            mediaId={preview.mediaId}
            media={preview.media}
            src={preview.url}
            alt={preview.alt || ""}
            loading="eager"
            imageWidth={768}
            sizes="(max-width: 859px) 92vw, 560px"
            retryable={false}
          />
        </BrowseLink>
      )}

      <div className="split-preview-head">
        <div className="split-preview-identity">
          {!inModal && (
            <h2 className="split-preview-name">
              <BrowseLink to={href}>{product.title}</BrowseLink>
            </h2>
          )}
          <div className="split-preview-submeta">
            {creator && (
              <>
                <Link to={profilePath(creator)}>{creator.name}</Link>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{marketLabel(product.category)}</span>
            {product.demo && <span className="split-preview-sample">Demo</span>}
          </div>
        </div>
        <div className="split-preview-utility">
          <MarketWishlistButton product={product} saved={saved} onSaved={onSaved} />
        </div>
      </div>

      <div className="split-preview-meta" aria-label="Product pricing and status">
        <strong className="split-preview-price">{productPrice(product)}</strong>
        <span className="split-preview-fact">{marketLabel(product.releaseState)}</span>
        {product.rating?.count ? (
          <MarketRatingSummary rating={product.rating} />
        ) : product.contentRating?.rating ? (
          <RatingBadge
            rating={product.contentRating.rating}
            tags={product.contentRating.tags}
            size="small"
          />
        ) : null}
        {product.releaseState !== "preorder" && (
          <span className="split-preview-fact">
            <span title="Package X-Ray inspected" aria-label="Package X-Ray inspected" role="img">
              <PackageXRayMark size={16} />
            </span>
            Inspected
          </span>
        )}
      </div>

      {product.summary && (
        <section className="split-preview-section">
          <h3>Overview</h3>
          <p className="split-preview-body">{product.summary}</p>
        </section>
      )}

      {product.category === "coding-assistant-tools" && (
        <section className="split-preview-section">
          <h3>Works With</h3>
          <CodingBadges product={product} />
        </section>
      )}

      {product.platforms.length > 0 && (
        <section className="split-preview-section">
          <h3>Platforms</h3>
          <ul className="split-preview-chips split-preview-chips-muted" aria-label="Platforms">
            {product.platforms.slice(0, 6).map(platform => (
              <li key={platform}>{platform}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="split-preview-actions">
        <BrowseLink className="button" to={href}>
          View Product
          <ArrowRight size={16} />
        </BrowseLink>
      </div>
    </article>
  );
}

export function MarketplaceDirectory({
  products,
  creators,
  wishlistedIds,
  onSaved
}: {
  products: MarketProduct[];
  creators: ProductCreator[];
  wishlistedIds: string[];
  onSaved: () => Promise<unknown>;
}) {
  return (
    <SplitDirectory
      items={products}
      listLabel="Marketplace products"
      detailLabel="Selected product details"
      modalTitle={product => product.title}
      renderRow={(product, { index }) => {
        const preview = product.previews.find(item => item.kind === "image");
        const creator = creators.find(profile => profile.id === product.ownerId);
        const subtitle = [creator?.name, marketLabel(product.category)].filter(Boolean).join(" · ");
        return (
          <>
            <span className="split-row-thumb split-row-thumb-contain" aria-hidden="true">
              {preview?.mediaId || preview?.url ? (
                <ResponsiveMedia
                  mediaId={preview.mediaId}
                  media={preview.media}
                  src={preview.url}
                  alt=""
                  loading={index < 4 ? "eager" : "lazy"}
                  imageWidth={128}
                  sizes="44px"
                  retryable={false}
                />
              ) : (
                <ImageSquare size={20} weight="thin" />
              )}
            </span>
            <span className="split-row-body">
              <span className="split-row-title-line">
                <span className="split-row-name">{product.title}</span>
                {product.demo && <span className="split-row-badge">Demo</span>}
              </span>
              {subtitle && <span className="split-row-sub">{subtitle}</span>}
            </span>
            <span className="split-row-aside">
              <span className="split-row-price">{productPrice(product)}</span>
            </span>
          </>
        );
      }}
      renderPreview={(product, { inModal }) => (
        <MarketplacePreviewCard
          key={product.id}
          product={product}
          creator={creators.find(profile => profile.id === product.ownerId)}
          saved={wishlistedIds.includes(product.id)}
          onSaved={onSaved}
          inModal={inModal}
        />
      )}
    />
  );
}
