import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, Storefront, Tag } from "@phosphor-icons/react";
import { PageFrame } from "../components/PageFrame";
import { PageNavigation } from "../components/PageNavigation";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Pending,
  MediaImage,
} from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import {
  MarketCard,
  MarketWishlistButton,
  MarketCapability,
  MarketCheckout,
  money,
} from "../components/MarketplaceUI";
import { useExpansion } from "../app/expansion";
import { usePerson, useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import {
  MARKET_CATEGORIES,
  type MarketCategory,
  type MarketQuote,
  type MarketSearch,
} from "../domain/marketplace";
import { authenticationPath } from "../domain/application";

export function MarketplaceStore() {
  const { id = "" } = useParams(),
    person = usePerson(),
    navigate = useNavigate(),
    location = useLocation(),
    task = useTask();
  const [params, setParams] = useSearchParams(),
    page = Math.max(1, Number(params.get("page")) || 1);
  const q = params.get("q")?.trim() || "",
    category = params.get("category") || "",
    sort = (params.get("sort") || "recent") as MarketSearch["sort"];
  const filterKey = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...(sort !== "recent" ? { sort: sort! } : {}),
  }).toString();
  const state = useExpansion(
    `market-store:${id}:${person?.id}:${page}${filterKey ? `:${filterKey}` : ""}`,
    () =>
      market.store(id, page, {
        q: q || undefined,
        category: (category as MarketCategory) || undefined,
        sort,
      }),
    { searchOnly: true },
  );
  const s = state.data,
    about = params.get("tab") === "about";
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    next.delete("page");
    setParams(next, { replace: key === "q" });
  };
  return (
    <PageFrame className="market-page storefront-page">
      <nav className="commerce-breadcrumb" aria-label="Breadcrumb">
        <Link className="text-link" to="/marketplace">
          Marketplace
        </Link>
        <span aria-hidden="true">/</span>
        <span>{s?.name || "Storefront"}</span>
      </nav>
      <DataState
        loading={state.loading}
        hasData={s !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {s && (
          <>
            <header className="commerce-store-identity">
              <div className="commerce-store-mark">
                {s.brandingMediaId ? (
                  <MediaImage
                    mediaId={s.brandingMediaId}
                    alt={`${s.name} branding`}
                  />
                ) : s.brandingUrl ? (
                  <img src={s.brandingUrl} alt={`${s.name} branding`} />
                ) : (
                  <Storefront size={42} />
                )}
              </div>
              <div>
                <h1>
                  {s.name}
                  {s.demo && <Badge>Demo</Badge>}
                </h1>
                <p>{s.description}</p>
                <div className="commerce-store-links">
                  <span>
                    by{" "}
                    <Link to={`/people/${s.ownerId}`}>
                      {s.owner?.name || s.name}
                    </Link>
                  </span>
                  <Link
                    to={`?${new URLSearchParams({ ...Object.fromEntries(params), tab: "about" })}#store-policies`}
                  >
                    Store Policies
                  </Link>
                  {s.supportEmail && (
                    <a href={`mailto:${s.supportEmail}`}>Contact Seller</a>
                  )}
                </div>
              </div>
            <button
                  className="button subtle"
                  aria-pressed={s.following}
                  disabled={task.pending}
                  onClick={() =>
                    person
                      ? void task.run(async () => {
                          await market.follow(s.id, !s.following);
                          await state.refresh();
                        })
                      : navigate(
                          authenticationPath(
                            "/sign-in",
                            "foundry",
                            location.pathname + location.search + location.hash,
                          ),
                        )
                  }
                >
                  {s.following ? "Unfollow Creator" : "Follow Creator"}
                </button></header>
            {s.visibility === "private" && (
              <p className="info-box">
                Draft Storefront · This preview is limited to authorized
                storefront members.
              </p>
            )}
            <nav
              className="tab-bar commerce-store-tabs"
              aria-label="Storefront Sections"
            >
              <button
                className={!about ? "active" : ""}
                aria-pressed={!about}
                onClick={() => change("tab", "")}
              >
                Products
              </button>
              <button
                className={about ? "active" : ""}
                aria-pressed={about}
                onClick={() => change("tab", "about")}
              >
                About
              </button>
            </nav>
            {!about ? (
              <>
                <div className="commerce-store-toolbar">
                  <label className="browse-search">
                    <span className="sr-only">Search This Storefront</span>
                    <input
                      type="search"
                      placeholder="Search this storefront"
                      value={params.get("q") || ""}
                      maxLength={160}
                      onChange={(event) => change("q", event.target.value)}
                    />
                  </label>
                  <Field label="Product Category" labelHidden>
                    <select
                      value={category}
                      onChange={(event) =>
                        change("category", event.target.value)
                      }
                    >
                      <option value="">All Products</option>
                      {MARKET_CATEGORIES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <label className="browse-sort">
                    <span>Sort By</span>
                    <select
                      value={sort}
                      onChange={(event) => change("sort", event.target.value)}
                    >
                      <option value="recent">Newest Releases</option>
                      <option value="title">Title</option>
                      <option value="price-low">Price: Low to High</option>
                    </select>
                  </label>
                  <p className="commerce-store-count" role="status">
                    {s.products.total} Product
                    {s.products.total === 1 ? "" : "s"}
                  </p>
                </div>
                {s.products.items.length ? (
                  <div className="browse-grid storefront-gallery">
                    {s.products.items.map((product) => (
                      <MarketCard
                        key={product.id}
                        product={product}
                        creator={s.owner || undefined}
                        action={
                          <MarketWishlistButton
                            product={product}
                            saved={
                              !!s.products.wishlistedIds?.includes(product.id)
                            }
                            onSaved={state.refresh}
                          />
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <Empty
                    icon="products"
                    title={
                      q || category
                        ? "No Matching Products"
                        : "No Published Products"
                    }
                    body={
                      q || category
                        ? "Try a different search or category."
                        : "This creator’s published releases will appear here."
                    }
                    action={
                      q || category ? (
                        <button
                          className="button subtle"
                          onClick={() => {
                            const next = new URLSearchParams(params);
                            next.delete("q");
                            next.delete("category");
                            next.delete("page");
                            setParams(next);
                          }}
                        >
                          Reset Filters
                        </button>
                      ) : undefined
                    }
                  />
                )}
                <PageNavigation
                  {...s.products}
                  pending={state.loading}
                  onPage={(value) => {
                    const next = new URLSearchParams(params);
                    value > 1
                      ? next.set("page", String(value))
                      : next.delete("page");
                    setParams(next);
                  }}
                />
              </>
            ) : (
              <section className="commerce-store-about">
                <h2>About {s.name}</h2>
                <p className="preserve-lines">{s.description}</p>
                {s.website && (
                  <a
                    className="text-link"
                    href={s.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Creator Website
                  </a>
                )}
                <section id="store-policies">
                  <h2>Store Policies & Support</h2>
                  <p className="preserve-lines">{s.supportText}</p>
                  {s.supportEmail && (
                    <a className="text-link" href={`mailto:${s.supportEmail}`}>
                      {s.supportEmail}
                    </a>
                  )}
                  {s.sellerDisclosure && (
                    <p className="preserve-lines">{s.sellerDisclosure}</p>
                  )}
                </section>

              </section>
            )}
          </>
        )}
      </DataState>
      <ErrorBox error={task.error} />
    </PageFrame>
  );
}

export function MarketplaceCart() {
  const person = usePerson()!,
    state = useExpansion(`market-cart:${person.id}`, () => market.cart()),
    config = useExpansion("market-config", () => market.configuration()),
    task = useTask();
  const [quote, setQuote] = useState<MarketQuote>(),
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
    let group = groups.get(key);
    if (!group) {
      group = {
        storeId: item.store?.id || "",
        name: item.store?.name || "Unavailable Products",
        preorder: item.product?.releaseState === "preorder",
        items: [],
      };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return (
    <PageFrame className="market-page commerce-cart-page">
      <BrowseHeader
        title="Your Cart"
        body="Review your products and license options."
        actions={
          <Link className="button subtle" to="/workspace/library">
            Your Library
          </Link>
        }
      />
      {state.data?.items.some(
        ({ product, selection }) =>
          product &&
          product.pricing !== "free" &&
          (selection.amount ??
            product.licenses.find(
              (license) => license.id === selection.licenseId,
            )?.price ??
            0) > 0,
      ) && (
        <MarketCapability
          kind="payment"
          available={config.data?.paidAvailable}
          error={config.error}
          retry={() => void config.refresh()}
          reason={config.data?.paymentReason}
        />
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!state.data.items.length ? (
            <Empty
              icon="products"
              title="Your Cart Is Empty"
              body="Add a product and license option from its listing."
              action={
                <Link className="button" to="/marketplace">
                  Browse Marketplace
                </Link>
              }
            />
          ) : (
            <div className="commerce-cart-layout">
              <div className="market-cart-groups">
                {[...groups.entries()].map(([key, group]) => {
                  const known = group.items.every((item) => !!item.product),
                    subtotal = group.items.reduce(
                      (sum, item) =>
                        sum +
                        (item.selection.amount ??
                          item.product?.licenses.find(
                            (license) =>
                              license.id === item.selection.licenseId,
                          )?.price ??
                          0),
                      0,
                    );
                  return (
                    <section className="commerce-cart-seller" key={key}>
                      <header>
                        <span className="commerce-cart-seller-mark">
                          <Storefront size={28} />
                        </span>
                        <h2>{group.name}</h2>
                        {group.preorder && (
                          <Badge>Preorders · Charged on Release</Badge>
                        )}
                      </header>
                      {group.items.map((item) => {
                        const image = item.product?.previews.find(
                          (preview) => preview.kind === "image",
                        );
                        return (
                          <article
                            className="market-cart-row"
                            key={item.selection.productId}
                          >
                            <div className="commerce-cart-image">
                              {image ? (
                                <ResponsiveMedia
                                  mediaId={image.mediaId}
                                  media={image.media}
                                  imageWidth={512}
                                  sizes="160px"
                                  src={image.url}
                                  alt={image.alt || item.product!.title}
                                />
                              ) : (
                                <FileTextFallback />
                              )}
                              <Badge>
                                {item.product
                                  ? group.preorder
                                    ? "Preorder"
                                    : "Available Now"
                                  : "Unavailable"}
                              </Badge>
                            </div>
                            <div className="commerce-cart-item">
                              <h3>
                                {item.product ? (
                                  <Link
                                    to={`/marketplace/products/${item.product.id}`}
                                  >
                                    {item.product.title}
                                  </Link>
                                ) : (
                                  "This Product Is Unavailable"
                                )}
                              </h3>
                              <p>
                                {item.product?.licenses.find(
                                  (license) =>
                                    license.id === item.selection.licenseId,
                                )?.upstreamName ||
                                  config.data?.licenses.find(
                                    (template) =>
                                      template.id ===
                                      item.product?.licenses.find(
                                        (license) =>
                                          license.id ===
                                          item.selection.licenseId,
                                      )?.kind,
                                  )?.title}
                              </p>
                              <strong>
                                {item.product
                                  ? (item.selection.amount ??
                                      item.product.licenses.find(
                                        (license) =>
                                          license.id ===
                                          item.selection.licenseId,
                                      )?.price ??
                                      0) === 0
                                    ? "Free"
                                    : money(
                                        item.selection.amount ??
                                          item.product.licenses.find(
                                            (license) =>
                                              license.id ===
                                              item.selection.licenseId,
                                          )?.price ??
                                          0,
                                      )
                                  : ""}
                              </strong>
                            </div>
                            <button
                              className="button subtle"
                              disabled={task.pending}
                              onClick={() =>
                                void task.run(async () => {
                                  await market.removeCart(
                                    item.selection.productId,
                                  );
                                  await state.refresh();
                                })
                              }
                            >
                              Remove
                            </button>
                          </article>
                        );
                      })}
                      <footer>
                        <label className="commerce-discount">
                          <Tag size={20} />
                          <span className="sr-only">
                            Discount Code for {group.name}
                          </span>
                          <input
                            placeholder="Discount Code"
                            maxLength={40}
                            value={codes[key] || ""}
                            onChange={(event) =>
                              setCodes({ ...codes, [key]: event.target.value })
                            }
                          />
                        </label>
                        <small>Applied during checkout review.</small>
                        <p>
                          Subtotal:{" "}
                          <strong>
                            {known
                              ? subtotal
                                ? money(subtotal)
                                : "Free"
                              : "Unavailable"}
                          </strong>
                        </p>
                        <button
                          className="button"
                          disabled={task.pending || !group.storeId || !known}
                          onClick={() =>
                            void task.run(async () =>
                              setQuote(
                                await market.quote({
                                  storefrontId: group.storeId,
                                  kind: group.preorder
                                    ? "preorder"
                                    : "purchase",
                                  lines: group.items.map(
                                    (item) => item.selection,
                                  ),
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
                            "Review Checkout"
                          )}
                        </button>
                      </footer>
                    </section>
                  );
                })}
              </div>
              <aside className="commerce-checkout-guide">
                <h2>Checkout by Seller</h2>
                <p>Products from each storefront are checked out separately.</p>
                <section>
                  <h3>Digital Products</h3>
                  <p>
                    Available products appear in Your Library after a completed
                    purchase. Unfulfilled preorders remain in Orders &
                    Preorders.
                  </p>
                </section>
                <Link className="text-link" to="/marketplace">
                  Continue Browsing <ArrowRight size={20} />
                </Link>
              </aside>
            </div>
          ))}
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
    </PageFrame>
  );
}
function FileTextFallback() {
  return <Storefront size={40} aria-hidden="true" />;
}
