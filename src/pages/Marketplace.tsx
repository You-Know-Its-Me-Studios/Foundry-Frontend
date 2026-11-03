import { useRelatedData } from "../app/data";
import { PageFrame } from "../components/PageFrame";
import { BrowseReturn } from "../components/BrowseReturn";
import { BrowseChoices as MultiSelect, BrowseFilterSection } from "../components/browse/BrowseFilters";
import { BrowseHeader, BrowseLayout, BrowseToolbar, BrowseFilterToggle } from "../components/browse/BrowseLayout";
import { ActiveFilters } from "../components/LiveControls";
import { PageNavigation } from "../components/PageNavigation";
import { PricingCard } from "@/components/ui/bento-pricing";
import { buttonVariants } from "@/components/ui/button";
import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowRight, ShoppingCart } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import {
  MARKET_CATEGORIES,
  type MarketCategory,
  type MarketQuote,
  type MarketSearch,
} from "../domain/marketplace";
import {
  PageHead,
  Field,
  Badge,
  Empty,
  ErrorBox,
  Pending,
  DateLabel,
  MediaImage,
} from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import {
  MarketCard,
  MarketCheckout,
  MarketCapability,
  MarketAccess,
  MarketLinks,
  marketLabel,
  money,
  productPrice,
} from "../components/MarketplaceUI";
export function Marketplace() {
  const { workspace } = useApp();
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const get = (key: string) =>
    params.get(key)?.split(",").filter(Boolean) || [];
  const set = (key: string, value: string | string[]) => {
    const next = new URLSearchParams(params),
      text = Array.isArray(value) ? value.join(",") : value;
    if (text) next.set(key, text);
    else next.delete(key);
    next.delete("page");
    setParams(next, { replace: true });
  };
  const filters: MarketSearch = {
    q: params.get("q") || undefined,
    categories: get("categories") as MarketCategory[],
    pricing: get("pricing") as MarketSearch["pricing"],
    minimumPrice: params.get("min")
      ? Math.round(Number(params.get("min")) * 100)
      : undefined,
    maximumPrice: params.get("max")
      ? Math.round(Number(params.get("max")) * 100)
      : undefined,
    platforms: get("platforms"),
    releases: get("releases") as MarketSearch["releases"],
    sort: (params.get("sort") || "recent") as MarketSearch["sort"],
    page: Number(params.get("page") || 1),
    pageSize: 12,
  };
  const state = useExpansion(`market-search:${params}`, () =>
    market.search(filters),
    { searchOnly: true },
  );
  const creators = useRelatedData({
    profileIds: [
      ...new Set(state.data?.items.map((product) => product.ownerId) || []),
    ].join(","),
  });
  const activeCount = [...params]
    .filter(([key]) => !["q", "sort", "page"].includes(key))
    .reduce(
      (count, [, value]) => count + value.split(",").filter(Boolean).length,
      0,
    );
  const page = (n: number) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    setParams(next);
  };
  return (
    <PageFrame className="browse-page">
      <BrowseHeader
        title="Marketplace"
        body="Games, tools and creative assets delivered through Foundry."
        actions={
          <>
            <Link
              className="button subtle"
              to={
                !!workspace?.managedStoreCount
                  ? "/workspace/storefront"
                  : "/marketplace/sell"
              }
            >
              {!!workspace?.ownedStoreCount
                ? "Your Storefront"
                : !!workspace?.managedStoreCount
                  ? "Managed Storefronts"
                  : "Start Selling"}
            </Link>
            <Link className="button" to="/marketplace/cart">
              <ShoppingCart size={18} />
              Cart
            </Link>
          </>
        }
      />
      <BrowseLayout
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={
          <>
            <MultiSelect
              label="Categories"
              searchable
              options={MARKET_CATEGORIES.map((c) => ({ ...c }))}
              value={get("categories")}
              onChange={(v) => set("categories", v)}
            />
            <MultiSelect
              label="Price"
              options={["free", "fixed", "pay-what-you-want"].map((value) => ({
                value,
                label: marketLabel(value),
              }))}
              value={get("pricing")}
              onChange={(v) => set("pricing", v)}
            />
            <BrowseFilterSection label="Price & Compatibility" open={false}>
              <MultiSelect
                label="Release State"
                options={["finished", "early-access", "preorder"].map(
                  (value) => ({
                    value,
                    label: marketLabel(value),
                  }),
                )}
                value={get("releases")}
                onChange={(v) => set("releases", v)}
              />
              <div className="form-grid">
                <Field label="Minimum Price (USD)">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={params.get("min") || ""}
                    onChange={(e) => set("min", e.target.value)}
                  />
                </Field>
                <Field label="Maximum Price (USD)">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={params.get("max") || ""}
                    onChange={(e) => set("max", e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Platform / Compatibility">
                <input
                  value={params.get("platforms") || ""}
                  placeholder="Windows, macOS, Browser"
                  onChange={(e) => set("platforms", e.target.value)}
                />
              </Field>
            </BrowseFilterSection>
            <button
              className="text-link browse-reset"
              onClick={() => setParams({})}
            >
              Reset Filters
            </button>
          </>
        }
      >
        <BrowseToolbar>
          <label className="browse-search">
            <span className="sr-only">Search Marketplace</span>{" "}
            <input
              value={params.get("q") || ""}
              placeholder="Products, Platforms or Compatibility"
              onChange={(e) => set("q", e.target.value)}
            />
          </label>
          <BrowseFilterToggle
            open={filtersOpen}
            onClick={() => setFiltersOpen(true)}
            count={activeCount}
          />{" "}
          <label className="browse-sort">
            <span>Sort By</span>
            <select
              value={filters.sort}
              onChange={(e) => set("sort", e.target.value)}
            >
              <option value="recent">Newest Releases</option>
              <option value="title">Title</option>
              <option value="price-low">Price: Low to High</option>
            </select>
          </label>
        </BrowseToolbar>
        <BrowseToolbar>
          <p className="browse-result-count" aria-live="polite">
            {state.data
              ? `${state.data.total} Product${state.data.total === 1 ? "" : "s"}`
              : ""}
          </p>
        </BrowseToolbar>
        <ActiveFilters
          parameterLabels={{
            q: "Search",
            min: "Minimum USD",
            max: "Maximum USD",
            platforms: "Platform",
            pricing: "Price",
            releases: "Release",
          }}
        />
        <DataState
          loading={state.loading} hasData={state.data !== undefined}
          retainContent
          error={state.error}
          retry={() => void state.refresh()}
        >
          {state.data &&
            (!state.data.items.length ? (
              <Empty
                title={
                  params.size
                    ? "No Matching Products"
                    : "No Products Published Yet"
                }
                body={
                  params.size
                    ? "Try fewer filters or another search."
                    : "Published games, tools and assets will appear here."
                }
                action={
                  params.size ? (
                    <button
                      className="button subtle"
                      onClick={() => setParams({})}
                    >
                      Reset Filters
                    </button>
                  ) : (
                    <Link className="button subtle" to="/learning">
                      Explore Resources
                    </Link>
                  )
                }
              />
            ) : (
              <div className="browse-grid">
                {state.data?.items.map((p) => (
                  <MarketCard
                    variant="gallery"
                    key={p.id}
                    product={p}
                    creator={creators.data?.profiles.find(
                      (profile) => profile.id === p.ownerId,
                    )}
                  />
                ))}
              </div>
            ))}
        </DataState>
        {state.data && state.data.total > 12 && (
          <nav className="pagination" aria-label="Marketplace Pages">
            <button
              className="button subtle"
              disabled={filters.page === 1}
              onClick={() => page(filters.page! - 1)}
            >
              Previous
            </button>
            <span>
              Page {filters.page} of {Math.ceil(state.data.total / 12)}
            </span>
            <button
              className="button subtle"
              disabled={filters.page! * 12 >= state.data.total}
              onClick={() => page(filters.page! + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </BrowseLayout>
    </PageFrame>
  );
}
export function MarketplaceProduct({ preview = false }: { preview?: boolean }) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1), collection = params.get("collection") || undefined;
  const selectPage = (key: string, value: number) => { const next = new URLSearchParams(params); next.set("collection", key); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); };
  const { id = "" } = useParams(),
    person = usePerson(),
    navigate = useNavigate(),
    task = useTask(),
    state = useExpansion(`market-product:${id}:${person?.id}:${preview}:${collection}:${page}`, () =>
      market.product(id, preview, { collection, page, pageSize: 20 }),
    );
  const [licenseId, setLicenseId] = useState(""),
    [play, setPlay] = useState<{
      id: string;
      name: string;
      purpose: string;
      kind: "play" | "demo";
    }>(),
    [amount, setAmount] = useState(""),
    [rating, setRating] = useState(5),
    [review, setReview] = useState("");
  const d = state.data,
    p = d?.product;
  useEffect(() => {
    if (p) {
      setLicenseId(p.licenses[0]?.id || "");
      setAmount(String((p.licenses[0]?.price || 0) / 100));
    }
  }, [p?.id]);
  useEffect(() => { if (d?.ownReview) { setRating(d.ownReview.rating); setReview(d.ownReview.text); } }, [d?.ownReview?.id]);
  const option = p?.licenses.find((l) => l.id === licenseId),
    signedAction = (action: () => Promise<unknown>) =>
      person
        ? void task.run(action)
        : navigate(
            `/sign-in?next=${encodeURIComponent(`/marketplace/products/${id}`)}`,
          );
  return (
    <div className={`container section market-page market-product-page detail-page ${p?.category === "small-games" ? "game-product" : ""}`}>
      <BrowseReturn paths={["/marketplace"]} fallback="/marketplace" label="Marketplace" className="text-link" />
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && d && (
          <>
            <PageHead
              eyebrow={marketLabel(p.category)}
              title={p.title}
              body={p.summary}
              actions={
                <button
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    signedAction(async () => {
                      await market.wishlist(id, !d.wishlisted);
                      await state.refresh();
                    })
                  }
                >
                  {d.wishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
                </button>
              }
            />
            {p.demo && (
              <Badge>Demo</Badge>
            )}
            {preview && (
              <p className="info-box">
                Product Preview · {marketLabel(p.state)}{" "}
                <Link
                  className="text-link"
                  to={`/workspace/marketplace/products/${id}`}
                >
                  Return to Editor
                </Link>
              </p>
            )}
            <div className="market-product-layout">
              <div>
                <div className="market-gallery">
                  {p.previews.map((preview, i) =>
                    preview.kind === "image" ? (
                      <img key={i} src={preview.url} alt={preview.alt} />
                    ) : (
                      <a
                        key={i}
                        className="button subtle"
                        href={preview.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Watch Product Preview <ArrowRight size={18} />
                      </a>
                    ),
                  )}
                </div>
                <section className="market-section">
                  <h2>What You Receive</h2>
                  <p className="preserve-lines">{p.description}</p>
                  <h3>Deliverables</h3>
                  <p className="preserve-lines">{p.deliverables}</p>
                  <h3>Compatibility</h3>
                  {p.projectId && (
                    <Link className="text-link" to={`/projects/${p.projectId}`}>
                      Related Project
                    </Link>
                  )}
                  {p.portfolioId && (
                    <Link
                      className="text-link"
                      to={`/people/${p.ownerId}#portfolio`}
                    >
                      Creator’s Work
                    </Link>
                  )}
                  <p className="preserve-lines">{p.compatibility}</p>
                  <div className="chips">
                    {p.platforms.map((platform) => (
                      <Badge key={platform}>{platform}</Badge>
                    ))}
                  </div>
                </section>
                <section className="market-section">
                  <h2>AI Involvement</h2>
                  <p className="preserve-lines">{p.aiDisclosure}</p>
                  {p.dependencies.length > 0 && (
                    <>
                      <h3>Dependencies & Attribution</h3>
                      <ul>
                        {p.dependencies.map((dep, i) => (
                          <li key={i}>
                            {dep.url ? (
                              <a
                                className="text-link"
                                href={dep.url}
                                rel="noreferrer"
                                target="_blank"
                              >
                                {dep.name}
                              </a>
                            ) : (
                              dep.name
                            )}{" "}
                            · {dep.license}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {p.documentationUrl && (
                    <a
                      className="text-link"
                      href={p.documentationUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Documentation
                    </a>
                  )}
                </section>
                {p.bundleProductIds.length > 0 && (
                  <section className="market-section">
                    <h2>Included Products</h2>
                    {p.bundleProductIds.map((part) => (
                      <p key={part}>
                        <Link
                          className="text-link"
                          to={`/marketplace/products/${part}`}
                        >
                          View Included Product <ArrowRight size={16} />
                        </Link>
                      </p>
                    ))}
                  </section>
                )}
                <section className="market-section">
                  <h2>Releases</h2>
                  {d.releases.length ? (
                    d.releases.map((release) => (
                      <details key={release.id}>
                        <summary>
                          Version {release.version}{" "}
                          {release.publishedAt && (
                            <>
                              · <DateLabel value={release.publishedAt} />
                            </>
                          )}
                        </summary>
                        <p className="preserve-lines">{release.changelog}</p>
                      </details>
                    ))
                  ) : (
                    <p>No full release is available yet.</p>
                  )}
                </section>
                  {d.pages?.releases && <PageNavigation {...d.pages.releases} pending={state.loading} onPage={value => selectPage("releases", value)} label="Release Pages" />}
                <section className="market-section">
                  <h2>Ratings & Reviews</h2>
                  {d.reviews.length ? (
                    d.reviews.map((r) => (
                      <article
                        className="market-review"
                        id={`review-${r.id}`}
                        key={r.id}
                      >
                        <div className="section-heading">
                          <Link
                            className="text-link"
                            to={`/people/${r.buyerId}`}
                          >
                            {r.authorName}
                          </Link>
                          <span aria-label={`${r.rating} of 5 Stars`}>
                            {"★".repeat(r.rating)}
                            {"☆".repeat(5 - r.rating)}
                          </span>
                        </div>
                        <p>{r.text}</p>
                        <Link
                          className="text-link small"
                          to={`/workspace/marketplace-support?product=${id}&kind=safety&review=${r.id}`}
                        >
                          Report Review
                        </Link>
                        <span className="small muted">
                          {r.acquisition}
                          {r.refunded ? " · Refunded" : ""}
                        </span>
                      </article>
                    ))
                  ) : (
                    <p>No reviews yet.</p>
                  )}
                  {d.pages?.reviews && <PageNavigation {...d.pages.reviews} pending={state.loading} onPage={value => selectPage("reviews", value)} label="Review Pages" />}
                  {person && (
                    <form className="form-stack"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void task.run(async () => {
                          await market.review(id, rating, review);
                          setReview("");
                          await state.refresh();
                        });
                      }}
                    >
                      <h3>Review Your Purchase</h3>
                      <Field label="Rating">
                        <select
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option value={n} key={n}>
                              {n} Star{n === 1 ? "" : "s"}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Your Review" required>
                        <textarea
                          value={review}
                          minLength={10}
                          maxLength={5000}
                          required
                          onChange={(e) => setReview(e.target.value)}
                        />
                      </Field>
                      <button
                        className="button subtle"
                        disabled={task.pending || !d.acquired}
                      >
                        Save Review
                      </button>
                      {!d.acquired && (
                        <p className="small muted">
                          Acquire and receive the product before reviewing it.
                        </p>
                      )}
                    </form>
                  )}
                </section>
              </div>
              <aside className="market-purchase">
                <PricingCard valueKind={productPrice(p) === "Free" ? "text" : "amount"} titleBadge="Product License" priceLabel={productPrice(p)} status={marketLabel(p.releaseState)}>
                <p>
                  By{" "}
                  <Link className="text-link" to={`/stores/${d.store.id}`}>
                    {d.store.name}
                  </Link>
                </p>
                <fieldset className="market-license-options">
                  <legend>License</legend>
                  {p.licenses.map((l) => (
                    <label className="market-license-choice" key={l.id}>
                      <input
                        type="radio"
                        name="product-license"
                        value={l.id}
                        checked={licenseId === l.id}
                        onChange={() => {
                          setLicenseId(l.id);
                          setAmount(String(l.price / 100));
                        }}
                      />
                      <span>
                        {d.licenses.find((t) => t.id === l.kind)?.title ||
                          l.upstreamName}
                        <strong>{money(l.price)}</strong>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {p.pricing === "pay-what-you-want" && (
                  <Field
                    label="Your Price (USD)"
                    hint={`Minimum ${money(option?.minimum || 0)}`}
                    required
                  >
                    <input
                      inputMode="decimal"
                      type="number"
                      min={(option?.minimum || 0) / 100}
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </Field>
                )}
                <p>{marketLabel(p.updatePolicy.kind)}</p>
                {p.pricing !== "free" && !(p.pricing === "pay-what-you-want" && Number(amount) === 0) && <MarketCapability kind="payment" available={d.paidAvailable} reason={d.paymentReason} />}
                <button
                  className={buttonVariants()}
                  disabled={
                    preview ||
                    p.state !== "published" ||
                    task.pending ||
                    !licenseId ||
                    (p.pricing !== "free" &&
                      !(
                        p.pricing === "pay-what-you-want" &&
                        Number(amount) === 0
                      ) &&
                      !d.paidAvailable)
                  }
                  onClick={() =>
                    signedAction(async () => {
                      const cents =
                        p.pricing === "pay-what-you-want"
                          ? Math.round(Number(amount) * 100)
                          : undefined;
                      if (
                        cents !== undefined &&
                        (!Number.isFinite(cents) ||
                          cents < (option?.minimum || 0))
                      )
                        throw new Error(
                          "Enter an amount at or above the minimum.",
                        );
                      await market.addCart({
                        productId: id,
                        licenseId,
                        ...(cents !== undefined ? { amount: cents } : {}),
                      });
                      navigate("/marketplace/cart");
                    })
                  }
                >
                  <ShoppingCart size={18} />
                  {p.releaseState === "preorder"
                    ? "Add Preorder to Cart"
                    : "Add to Cart"}
                </button>
                <details>
                  <summary>License Terms</summary>
                  <p>
                    {option?.kind === "upstream"
                      ? option.upstreamText
                      : d.licenses.find(
                          (t) =>
                            t.id === option?.kind &&
                            (!option.templateVersion ||
                              t.version === option.templateVersion),
                        )?.text}
                  </p>
                  {option?.attribution && (
                    <p>Required Attribution: {option.attribution}</p>
                  )}
                </details>
                <details>
                  <summary>
                    {d.refunds.find((r) => r.id === p.refundPolicyId)?.title ||
                      "Refund Policy"}
                  </summary>
                  <p>
                    {d.refunds.find((r) => r.id === p.refundPolicyId)?.text}
                  </p>
                </details>
                {p.releaseState === "preorder" && (
                  <p className="info-box">
                    Not Charged Yet · Announced{" "}
                    <DateLabel value={p.releaseDate!} />
                    <br />
                    Your payment is collected when the promised product is
                    available.
                  </p>
                )}
                {d.acquired && (
                  <Link className="button subtle" to="/workspace/library">
                    Open Your Library
                  </Link>
                )}
                {d.playables?.map((file) => (
                  <button
                    className="button subtle"
                    key={file.id}
                    disabled={
                      task.pending ||
                      (file.acquisitionRequired && !d.acquired && !preview)
                    }
                    onClick={() => {
                      if (file.signInRequired && !person)
                        navigate(
                          `/sign-in?next=${encodeURIComponent(`/marketplace/products/${id}`)}`,
                        );
                      else setPlay(file);
                    }}
                  >
                    {file.kind === "demo"
                      ? "Play Demo"
                      : file.acquisitionRequired && !d.acquired
                        ? "Acquire to Play"
                        : "Play Product"}
                  </button>
                ))}

                <ErrorBox error={task.error} />
                <div className="market-purchase-secondary">
                  <Link
                    className="text-link"
                    to={`/workspace/marketplace-support?product=${id}`}
                  >
                    Contact Seller
                  </Link>
                  <Link
                    className="text-link"
                    to={`/workspace/marketplace-support?product=${id}&kind=rights`}
                  >
                    Report Product
                  </Link>
                  {d.owner && (
                    <Link className="text-link" to={`/people/${d.owner.id}`}>
                      Creator Profile
                    </Link>
                  )}
                  {d.store.permission !== "visitor" && (
                    <Link
                      className="button subtle"
                      to={`/workspace/marketplace/products/${id}`}
                    >
                      Manage Product
                    </Link>
                  )}
                </div>
                </PricingCard>
              </aside>
            </div>
          </>
        )}
      </DataState>
      {play && (
        <MarketAccess
          file={play}
          kind={play.kind}
          paid={p?.pricing !== "free" && play.kind !== "demo"}
          preview={preview}
          onClose={() => setPlay(undefined)}
        />
      )}
    </div>
  );
}
export function MarketplaceStore() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); };
  const { id = "" } = useParams(),
    person = usePerson(),
    navigate = useNavigate(),
    task = useTask(),
    state = useExpansion(`market-store:${id}:${person?.id}:${page}`, () =>
      market.store(id, page),
    );
  const s = state.data;
  const featured = s?.products.items.find(p => p.category === "small-games" && p.previews.some(media => media.kind === "image"));
  const featuredImage = featured?.previews.find(media => media.kind === "image");
  return (
    <div className="container section market-page storefront-page">
      <MarketLinks />
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {s && (
          <>
            {s.brandingMediaId ? (
              <MediaImage
                mediaId={s.brandingMediaId}
                alt={`${s.name} branding`}
                className="store-branding"
              />
            ) : (
              s.brandingUrl && (
                <img
                  className="market-store-banner"
                  src={s.brandingUrl}
                  alt={`${s.name} Branding`}
                />
              )
            )}
            <PageHead
              eyebrow={
                s.visibility === "private"
                  ? "Draft Storefront"
                  : "Creator Storefront"
              }
              title={s.name}
              body={s.description}
              actions={
                <button
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    person
                      ? void task.run(async () => {
                          await market.follow(s.id, !s.following);
                          await state.refresh();
                        })
                      : navigate(
                          `/sign-in?next=${encodeURIComponent(`/stores/${id}`)}`,
                        )
                  }
                >
                  {s.following ? "Unfollow Creator" : "Follow Creator"}
                </button>
              }
            />
            <p>
              By{" "}
              <Link className="text-link" to={`/people/${s.ownerId}`}>
                {s.owner?.name || s.name}
              </Link>
            </p>
            {featured && featuredImage && <section className="storefront-feature">
              <Link to={`/marketplace/products/${featured.id}`}><img src={featuredImage.url} alt={featuredImage.alt} /></Link>
              <div><div><h2><Link to={`/marketplace/products/${featured.id}`}>{featured.title}</Link></h2><p>{featured.summary}</p></div><Link className="button subtle" to={`/marketplace/products/${featured.id}`}>View Game<ArrowRight size={18} /></Link></div>
            </section>}
            <div className="browse-grid storefront-gallery">
              {s.products.items.map((p) => (
                <MarketCard product={p} key={p.id} variant="gallery" />
              ))}
            </div>
            <PageNavigation {...s.products} pending={state.loading} onPage={selectPage} />
            {!s.products.items.length && (
              <Empty
                title="No Published Products"
                body="This creator's published releases will appear here."
              />
            )}
            <section className="market-section">
              <h2>Storefront Support</h2>
              <p>{s.supportText}</p>
              <a className="text-link" href={`mailto:${s.supportEmail}`}>
                {s.supportEmail}
              </a>
              {s.sellerDisclosure && <p>{s.sellerDisclosure}</p>}
            </section>
          </>
        )}
      </DataState>
      <ErrorBox error={task.error} />
    </div>
  );
}
export function MarketplaceCart() {
  const person = usePerson()!,
    state = useExpansion(`market-cart:${person.id}`, () => market.cart()),
    config = useExpansion("market-config", () => market.configuration()),
    task = useTask(),
    [quote, setQuote] = useState<MarketQuote>(),
    [codes, setCodes] = useState<Record<string, string>>({});
  const groups = new Map<
    string,
    {
      storeId: string;
      name: string;
      preorder: boolean;
      items: NonNullable<typeof state.data>["items"];
    }
  >();
  for (const item of state.data?.items || []) {
    const key = `${item.store?.id || "unavailable"}:${item.product?.releaseState === "preorder"}`;
    if (!groups.has(key))
      groups.set(key, {
        storeId: item.store?.id || "",
        name: item.store?.name || "Unavailable Products",
        preorder: item.product?.releaseState === "preorder",
        items: [],
      });
    groups.get(key)!.items.push(item);
  }
  return (
    <div className="container section market-page">
      <PageHead
        eyebrow="Marketplace"
        title="Your Cart"
        actions={
          <Link className="button subtle" to="/workspace/library">
            Your Library
          </Link>
        }
      />
      {state.data?.items.some(({ product, selection }) => product && product.pricing !== "free" && !(product.pricing === "pay-what-you-want" && selection.amount === 0)) && <MarketCapability kind="payment" available={config.data?.paidAvailable} error={config.error} retry={() => void config.refresh()} reason={config.data?.paymentReason} />}
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {!state.data?.items.length ? (
          <Empty
            icon="products" title="Your Cart Is Empty"
            body="Add a product and license option from its listing."
            action={
              <Link className="button" to="/marketplace">
                Browse Marketplace
              </Link>
            }
          />
        ) : (
          <div className="market-cart-groups">
            {[...groups.entries()].map(([key, group]) => (
              <section className="panel" key={key}>
                <div className="section-heading">
                  <h2>{group.name}</h2>
                  <Badge>
                    {group.preorder
                      ? "Preorders · Charged on Release"
                      : "Available Now"}
                  </Badge>
                </div>
                {group.items.map((item) => (
                  <article
                    className="market-cart-row"
                    key={item.selection.productId}
                  >
                    <div>
                      {item.product ? (
                        <>
                          <h3>
                            <Link
                              to={`/marketplace/products/${item.product.id}`}
                            >
                              {item.product.title}
                            </Link>
                          </h3>
                          <p>
                            {item.product.licenses.find(
                              (l) => l.id === item.selection.licenseId,
                            )?.upstreamName ||
                              config.data?.licenses.find(
                                (t) =>
                                  t.id ===
                                  item.product!.licenses.find(
                                    (l) => l.id === item.selection.licenseId,
                                  )?.kind,
                              )?.title}
                          </p>
                        </>
                      ) : (
                        <h3>This Product Is Unavailable</h3>
                      )}
                    </div>
                    <strong>
                      {item.product
                        ? money(
                            item.selection.amount ??
                              item.product.licenses.find(
                                (l) => l.id === item.selection.licenseId,
                              )?.price ??
                              0,
                          )
                        : ""}
                    </strong>
                    <button
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await market.removeCart(item.selection.productId);
                          await state.refresh();
                        })
                      }
                    >
                      Remove
                    </button>
                  </article>
                ))}
                <Field label="Discount Code">
                  <input
                    value={codes[key] || ""}
                    maxLength={40}
                    onChange={(e) =>
                      setCodes({
                        ...codes,
                        [key]: e.target.value.toUpperCase(),
                      })
                    }
                  />
                </Field>
                <button
                  className="button"
                  disabled={
                    task.pending ||
                    !group.storeId ||
                    group.items.some((i) => !i.product)
                  }
                  onClick={() =>
                    void task.run(async () =>
                      setQuote(
                        await market.quote({
                          storefrontId: group.storeId,
                          kind: group.preorder ? "preorder" : "purchase",
                          lines: group.items.map((i) => i.selection),
                          code: codes[key] || "",
                        }),
                      ),
                    )
                  }
                >
                  {task.pending ? (
                    <Pending />
                  ) : group.preorder ? (
                    "Review Preorder Commitment"
                  ) : (
                    "Review Seller Checkout"
                  )}
                  <ArrowRight size={17} />
                </button>
              </section>
            ))}
          </div>
        )}
      </DataState>
      <ErrorBox error={task.error} />
      {quote && (
        <MarketCheckout
          quote={quote}
          paidAvailable={config.data?.paidAvailable}
          availabilityError={config.error}
          paymentReason={config.data?.paymentReason}
          retryAvailability={() => void config.refresh()}
          onClose={() => setQuote(undefined)}
          onComplete={async () => {
            for (const line of quote.lines)
              await market.removeCart(line.productId);
            await state.refresh();
          }}
        />
      )}
    </div>
  );
}
