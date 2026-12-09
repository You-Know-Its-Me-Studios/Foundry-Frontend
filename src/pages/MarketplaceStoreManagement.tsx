import { DotsThree, Package, Plus } from "@/components/icons";
import "./foundry-creator.css";
import { useEffectEvent, useEffect, useRef, useState } from "react";
import { mergeView } from "../app/data";
import { useExpansion } from "../app/expansion";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useApp, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { marketLabel, money, productPrice } from "../components/MarketplaceUI";
import { FeatureGate, useMembership } from "../components/MembershipTools";
import { PageNavigation } from "../components/PageNavigation";
import { PersonSelect } from "../components/PersonSelect";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ListingMigrationModal } from "../components/ListingMigrationModal";
import { useSellingReadiness } from "../components/ReadyToSell";
import { Badge, DateLabel, Empty, ErrorBox, Field } from "../components/ui";
import { type MarketDiscount, type PublicMarketStore } from "../domain/marketplace";
import { request } from "../services/api";
import { marketplaceServices as market } from "../services/marketplace";
import { openStripeWindow } from "../services/stripe-window";
import { profilePath } from "../domain/profile-path";
import { DIRECT_PAYMENTS_NOTE } from "../content/seller-payments";
import { StoreGrowthTools } from "./MarketplaceProductTools";
export function localDateTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : "";
}
function positionProductMenu(menu: HTMLDetailsElement) {
  const anchor = menu.querySelector("summary"),
    surface = menu.querySelector<HTMLElement>(":scope > div");
  if (!anchor || !surface) return;
  const bounds = anchor.getBoundingClientRect(),
    width = Math.min(220, window.innerWidth - 24);
  surface.style.position = "fixed";
  surface.style.width = `${width}px`;
  surface.style.minWidth = "0";
  surface.style.right = "auto";
  surface.style.left = `${Math.max(12, Math.min(bounds.right - width, window.innerWidth - width - 12))}px`;
  surface.style.maxHeight = `${Math.max(0, window.innerHeight - 24)}px`;
  surface.style.overflowY = "auto";
  surface.style.top = `${Math.max(12, Math.min(bounds.bottom + 6, window.innerHeight - surface.offsetHeight - 12))}px`;
}
export function StoreProducts({ store }: { store: PublicMarketStore }) {
  const listRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opened = () =>
      Array.from(listRoot.current?.querySelectorAll<HTMLDetailsElement>("details[open]") || []);
    const outside = (event: PointerEvent) => {
      for (const menu of opened()) if (!menu.contains(event.target as Node)) menu.open = false;
    };
    const keyboard = (event: KeyboardEvent) => {
      const menu = opened()[0];
      if (menu && shouldDismissOnEscape(event, menu)) {
        event.preventDefault();
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    const reposition = () => {
      for (const menu of opened()) positionProductMenu(menu);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, []);
  const [page, setPage] = useState(1),
    [filter, setFilter] = useState<"all" | "published" | "draft">("all"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [migrating, setMigrating] = useState<{ id: string; title: string }>();
  // Typing settles briefly before the list reloads.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const state = useExpansion(`market-own-products:${store.id}:${page}:${filter}:${search}`, () =>
    market.products(store.id, {
      page,
      pageSize: 20,
      ...(filter === "all" ? {} : { state: filter }),
      ...(search ? { q: search } : {})
    })
  );
  return (
    <>
      <div className="commerce-products-toolbar">
        <div className="commerce-filter-pills" role="group" aria-label="Product Status">
          {(
            [
              ["all", "All"],
              ["published", "Published"],
              ["draft", "Drafts"]
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={filter === value ? "active" : ""}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="commerce-products-search"
          value={query}
          placeholder="Search products"
          aria-label="Search Products"
          onChange={e => setQuery(e.target.value)}
        />
        <Link className="button" to={`/workspace/marketplace/products/new?store=${store.id}`}>
          <Plus size={18} aria-hidden="true" />
          New Product
        </Link>
      </div>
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
              title={
                search || filter !== "all" ? "No Matching Products" : "No Product Drafts Yet"
              }
              body={
                search || filter !== "all"
                  ? "Try another search or status."
                  : "Start with the product, its files and its price. Drafts stay private until published."
              }
            />
          ) : (
            <div className="commerce-studio-products" ref={listRoot}>
              <div className="commerce-studio-product-labels" aria-hidden="true">
                <span>Product</span>
                <span>Price</span>
                <span>Version</span>
                <span>Status</span>
                <span>Actions</span>
              </div>
              {state.data.items.map(product => {
                const image = product.previews.find(preview => preview.kind === "image");
                return (
                  <article className="commerce-studio-product" key={product.id}>
                    {image ? (
                      <ResponsiveMedia
                        mediaId={image.mediaId}
                        media={image.media}
                        src={image.url}
                        alt=""
                        imageWidth={256}
                        sizes="112px"
                      />
                    ) : (
                      <div className="commerce-studio-product-fallback">
                        <Package size={30} />
                      </div>
                    )}
                    <div>
                      <h3>
                        <Link to={`/workspace/marketplace/products/${product.id}`}>
                          {product.title}
                        </Link>
                      </h3>
                      <p>
                        {marketLabel(product.category)}
                        {product.releaseState !== "finished" && ` · ${marketLabel(product.releaseState)}`}
                      </p>
                    </div>
                    <div>
                      <strong>{productPrice(product)}</strong>
                    </div>
                    <span className="commerce-release-label">
                      {product.latestVersion ? `v${product.latestVersion.replace(/^v/i, "")}` : "No Release"}
                    </span>
                    <Badge tone={product.state === "published" ? "commerce-published" : "neutral"}>
                      {marketLabel(product.state)}
                    </Badge>
                    <div className="actions">
                      <Link
                        className="text-link"
                        to={`/workspace/marketplace/products/${product.id}`}
                      >
                        Edit
                      </Link>
                      <Link
                        className="text-link commerce-quiet-link"
                        to={`/workspace/marketplace/products/${product.id}?stage=releases`}
                      >
                        New Release
                      </Link>
                      <details
                        onToggle={event => {
                          if (event.currentTarget.open) positionProductMenu(event.currentTarget);
                        }}
                      >
                        <summary
                          className="icon-button"
                          aria-label={`Actions for ${product.title}`}
                        >
                          <DotsThree size={24} />
                        </summary>
                        <div>
                          <Link to={`/workspace/marketplace/products/${product.id}/preview`}>
                            Preview Listing
                          </Link>
                          <Link
                            to={`/workspace/marketplace-support?store=${store.id}&product=${product.id}`}
                          >
                            Product Support
                          </Link>
                          <button
                            type="button"
                            onClick={event => {
                              event.currentTarget.closest("details")?.removeAttribute("open");
                              setMigrating({ id: product.id, title: product.title });
                            }}
                          >
                            Move Listing
                          </button>
                        </div>
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      </DataState>
      {migrating && (
        <ListingMigrationModal
          sourceKind="product"
          sourceId={migrating.id}
          sourceTitle={migrating.title}
          onClose={() => setMigrating(undefined)}
          onMigrated={() => void state.refresh()}
        />
      )}
    </>
  );
}
export function StoreTeam({
  store,
  onSaved
}: {
  store: PublicMarketStore;
  onSaved: () => Promise<void>;
}) {
  const { data: base } = useApp(),
    [personId, setPersonId] = useState(""),
    [page, setPage] = useState(1),
    task = useTask();
  const state = useExpansion(
    `market-store-staff:${store.id}:${page}`,
    () => market.staffList(store.id, { page, pageSize: 20 }),
    { enabled: store.permission === "owner" }
  );
  const data = mergeView(base, state.data?.related);
  return (
    <section className="panel">
      <h2>Storefront Team</h2>
      <p>
        Managers can edit products and answer support. Financial controls remain with the owner.
      </p>
      {store.permission === "owner" && (
        <form
          className="form-stack"
          onSubmit={e => {
            e.preventDefault();
            void task.run(async () => {
              await market.invite(store.id, personId);
              setPersonId("");
              await onSaved();
            });
          }}
        >
          <Field label="Member" required>
            <PersonSelect
              value={personId}
              onChange={setPersonId}
              exclude={store.ownerId}
              required
            />
          </Field>
          <button className="button subtle" disabled={task.pending}>
            Invite Verified Member
          </button>
        </form>
      )}
      {state.data?.items.map(member => (
        <div className="setting-row" key={member.profileId}>
          <Link className="text-link" to={profilePath(data.profiles.find(p => p.id === member.profileId) || { id: member.profileId })}>
            {data.profiles.find(p => p.id === member.profileId)?.name || member.profileId}
          </Link>
          <Badge>{marketLabel(member.status)}</Badge>
          {store.permission === "owner" && member.status !== "revoked" && (
            <button
              className="text-link"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await market.staff(store.id, member.profileId, "revoke");
                  await onSaved();
                })
              }
            >
              Revoke Access
            </button>
          )}
        </div>
      ))}
      <ErrorBox error={state.error} />
      {state.error && (
        <button type="button" className="text-link" onClick={() => void state.refresh()}>
          Retry Team
        </button>
      )}
      {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      <ErrorBox error={task.error} />
    </section>
  );
}
export function StoreBilling({ store }: { store: PublicMarketStore }) {
  const state = useExpansion(`market-billing:${store.id}`, () => market.billing(store.id));
  const countries = useExpansion(`market-countries:${store.id}`, () => market.countries());
  const readiness = useSellingReadiness("marketplace", true);
  const task = useTask(),
    stripeTask = useTask(),
    [country, setCountry] = useState("");
  const onReturn = useEffectEvent(() => {
    if (document.visibilityState !== "hidden")
      void task.run(async () => {
        await market.paymentStatus(store.id);
        await state.refresh();
        await readiness.refresh();
      });
  });
  useEffect(() => {
    window.addEventListener("focus", onReturn);
    return () => window.removeEventListener("focus", onReturn);
  }, [store.id]);
  const b = state.data;
  const requirements = readiness.data?.requirements || [];
  const agreementReady = requirements.find(item => item.id === "agreement")?.complete === true;
  const identityReady = requirements.find(item => item.id === "identity")?.complete === true;
  const prerequisitesReady = Boolean(readiness.data) && agreementReady && identityReady;
  return (
    <DataState
      loading={state.loading}
      hasData={!!b}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {b && (
        <>
          <section className="panel">
            <div className="section-heading">
              <h2>Payment Account</h2>
              <Badge>{marketLabel(b.store.paymentStatus || "not-started")}</Badge>
            </div>
            <p>{DIRECT_PAYMENTS_NOTE}</p>
            {!b.paidAvailable && (
              <p className="info-box">{b.reason} Free products do not require Stripe onboarding.</p>
            )}
            {b.paidAvailable && readiness.data && !prerequisitesReady && (
              <p className="info-box" role="status">
                Complete{" "}
                {!agreementReady && !identityReady
                  ? "the Marketplace Seller Agreement and identity verification"
                  : !agreementReady
                    ? "the Marketplace Seller Agreement"
                    : "identity verification"}{" "}
                in Paid Selling above before connecting Stripe payouts.
              </p>
            )}
            <Field label="Seller Country">
              <select
                value={country || b.store.country || ""}
                disabled={!!b.store.country && b.store.paymentStatus !== "not-started"}
                onChange={event => setCountry(event.target.value)}
              >
                <option value="">Choose Seller Country</option>
                {countries.data?.map(value => (
                  <option value={value} key={value}>
                    {new Intl.DisplayNames(["en"], { type: "region" }).of(value) || value}
                  </option>
                ))}
              </select>
            </Field>
            <div className="actions">
              <button
                className="button subtle"
                disabled={
                  task.pending ||
                  stripeTask.pending ||
                  readiness.loading ||
                  !b.paidAvailable ||
                  !prerequisitesReady ||
                  (!country && !b.store.country)
                }
                onClick={() =>
                  void stripeTask.run(() =>
                    openStripeWindow(() =>
                      market.onboard(store.id, country || b.store.country || undefined)
                    )
                  )
                }
              >
                {stripeTask.pending ? "Opening Stripe…" : b.store.paymentStatus === "ready" ? (
                  "Update Payment Details"
                ) : (
                  "Continue Setup"
                )}
              </button>
              <button
                className="text-link"
                disabled={task.pending || stripeTask.pending}
                onClick={() =>
                  void task.run(async () => {
                    await market.paymentStatus(store.id);
                    await state.refresh();
                  })
                }
              >
                Refresh Payment Status
              </button>
            </div>
            <ErrorBox error={task.error || stripeTask.error} />
          </section>
          <section className="panel">
            <h2>Membership & Product Capacity</h2>
            <Badge>
              {b.allowance.fullAccess
                ? "Complimentary Full Access"
                : b.allowance.membershipTier.toUpperCase()}
            </Badge>
            <dl className="market-metrics">
              <div>
                <dt>Active Paid Products</dt>
                <dd>
                  {b.allowance.consumed} / {b.allowance.allowance ?? "Unlimited"}
                </dd>
              </div>
              <div>
                <dt>Foundry Platform Fee</dt>
                <dd>{b.allowance.commissionBps / 100}%</dd>
              </div>
            </dl>
            <p>Free products do not use paid-product capacity.</p>
            <Link className="button subtle" to="/workspace/billing">
              Manage Membership
            </Link>
          </section>
        </>
      )}
    </DataState>
  );
}

export function StoreDiscounts({ store }: { store: PublicMarketStore }) {
  const membership = useMembership();
  return membership.data?.features["storefront-promotions"] ? (
    <PremiumStoreDiscounts store={store} />
  ) : (
    <>
      <FeatureGate feature="storefront-promotions">
        <PremiumStoreDiscounts store={store} />
      </FeatureGate>
      <PromotionWithdrawal storeId={store.id} />
    </>
  );
}
function PromotionWithdrawal({ storeId }: { storeId: string }) {
  const state = useExpansion(`promotion-status:${storeId}`, () =>
      request<{ items: { id: string; kind: string; startsAt: string; endsAt: string }[] }>(
        `/marketplace/stores/${storeId}/promotion-status`
      )
    ),
    task = useTask();
  return (
    <DataState
      loading={state.loading}
      hasData={!!state.data}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {state.data?.items.map(row => (
        <div className="setting-row" key={row.id}>
          <span>
            Published {row.kind === "sale" ? "sale" : "discount"} · {row.startsAt.slice(0, 10)} to{" "}
            {row.endsAt.slice(0, 10)}
          </span>
          <button
            className="button subtle small"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await request(
                  `/marketplace/stores/${storeId}/discounts/${row.id}/pause`,
                  "POST",
                  {}
                );
                await state.refresh();
              }, "Promotion paused. Existing orders aren't affected.")
            }
          >
            Pause promotion
          </button>
        </div>
      ))}
      <ErrorBox error={task.error} />
    </DataState>
  );
}
function PremiumStoreDiscounts({ store }: { store: PublicMarketStore }) {
  const [page, setPage] = useState(1),
    [productPage, setProductPage] = useState(1);
  const state = useExpansion(`market-discounts:${store.id}:${page}`, () =>
      market.discounts(store.id, { page, pageSize: 20 })
    ),
    products = useExpansion(`discount-products:${store.id}:${productPage}`, () =>
      market.products(store.id, { page: productPage, pageSize: 20 })
    ),
    task = useTask(),
    [form, setForm] = useState<Omit<MarketDiscount, "id" | "storefrontId" | "uses">>({
      kind: "code",
      code: "",
      percent: 10,
      startsAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      productIds: [],
      maximumUses: null,
      perBuyer: 1,
      active: true
    }),
    [editing, setEditing] = useState<string>();
  return (
    <section className="panel">
      <h2>Promotions</h2>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data?.items.map(d => (
          <div className="setting-row" key={d.id}>
            <span>
              {d.kind === "sale" ? "Scheduled Sale" : d.code} · {d.percent}% · {d.uses} Uses
            </span>
            <span>
              <DateLabel value={d.startsAt} /> – <DateLabel value={d.endsAt} />
            </span>
            <button
              className="text-link"
              onClick={() => {
                setEditing(d.id);
                setForm({
                  kind: d.kind,
                  code: d.code,
                  percent: d.percent,
                  startsAt: d.startsAt,
                  endsAt: d.endsAt,
                  productIds: d.productIds,
                  maximumUses: d.maximumUses,
                  perBuyer: d.perBuyer,
                  active: d.active
                });
              }}
            >
              Edit Discount
            </button>
          </div>
        ))}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      </DataState>
      <form
        className="market-form"
        onSubmit={e => {
          e.preventDefault();
          void task.run(async () => {
            await market.saveDiscount(store.id, form, editing);
            setEditing(undefined);
            await state.refresh();
          }, "Promotion Saved");
        }}
      >
        <h3>{editing ? "Edit Discount" : "Create Discount"}</h3>
        <div className="form-grid">
          <Field label="Discount Type">
            <select
              value={form.kind}
              onChange={e => setForm({ ...form, kind: e.target.value as "code" | "sale" })}
            >
              <option value="code">Discount Code</option>
              <option value="sale">Scheduled Sale</option>
            </select>
          </Field>
          {form.kind === "code" && (
            <Field label="Code" required>
              <input
                value={form.code}
                required
                pattern="[A-Z0-9_-]+"
                onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </Field>
          )}
          <Field label="Percentage" required>
            <input
              type="number"
              min={1}
              max={100}
              step={1}
              value={form.percent}
              onChange={e => setForm({ ...form, percent: Number(e.target.value) })}
            />
          </Field>
          <Field label="Maximum Uses">
            <input
              type="number"
              min={1}
              value={form.maximumUses ?? ""}
              placeholder="Unlimited"
              onChange={e =>
                setForm({
                  ...form,
                  maximumUses: e.target.value ? Number(e.target.value) : null
                })
              }
            />
          </Field>
          <Field label="Uses per Buyer">
            <input
              type="number"
              min={1}
              max={100}
              value={form.perBuyer}
              onChange={e => setForm({ ...form, perBuyer: Number(e.target.value) })}
            />
          </Field>
          <Field label="Starts At">
            <input
              type="datetime-local"
              value={localDateTime(form.startsAt)}
              onChange={e =>
                setForm({
                  ...form,
                  startsAt: new Date(e.target.value).toISOString()
                })
              }
            />
          </Field>
          <Field label="Ends At">
            <input
              type="datetime-local"
              value={localDateTime(form.endsAt)}
              onChange={e =>
                setForm({
                  ...form,
                  endsAt: new Date(e.target.value).toISOString()
                })
              }
            />
          </Field>
        </div>
        <fieldset>
          <legend>Eligible Products · Leave Clear for All</legend>
          {products.data?.items.map(p => (
            <label className="checkbox-label market-consent" key={p.id}>
              <input
                type="checkbox"
                checked={form.productIds.includes(p.id)}
                onChange={e =>
                  setForm({
                    ...form,
                    productIds: e.target.checked
                      ? [...form.productIds, p.id]
                      : form.productIds.filter(id => id !== p.id)
                  })
                }
              />
              {p.title}
            </label>
          ))}
        </fieldset>
        <label className="checkbox-label market-consent">
          <input
            type="checkbox"
            checked={form.active}
            onChange={e => setForm({ ...form, active: e.target.checked })}
          />
          Active
        </label>
        <p className="small muted">
          Codes and sales don&apos;t stack. The largest discount applies automatically. Times are
          in UTC.
        </p>
        <ErrorBox error={products.error} />
        {products.data && (
          <PageNavigation
            {...products.data}
            pending={products.loading}
            onPage={setProductPage}
            label="Product Choices"
          />
        )}
        <ErrorBox error={task.error} />
        <button className="button subtle" disabled={task.pending}>
          Save Discount
        </button>
      </form>
      <StoreGrowthTools
        store={store}
        products={(products.data?.items || []).map(p => ({ id: p.id, title: p.title }))}
      />
    </section>
  );
}
export function StoreTransactions({ store }: { store: PublicMarketStore }) {
  const [page, setPage] = useState(1);
  const state = useExpansion(`market-store-orders:${store.id}:${page}`, () =>
    market.sellerOrders(store.id, { page, pageSize: 20, collection: "orders" })
  );
  return (
    <section className="panel">
      <h2>Orders</h2>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {!state.data?.orders.length ? (
          <p>No product orders yet.</p>
        ) : (
          state.data.orders.map(o => (
            <article className="market-order" key={o.id}>
              <div className="section-heading">
                <h3>{o.lines.map(l => l.title).join(", ")}</h3>
                <Badge>{marketLabel(o.state)}</Badge>
              </div>
              <p>
                {o.total > 0 ? money(o.total) : "Free"} · <DateLabel value={o.createdAt} />
              </p>
              {state.data!.financial && o.total > 0 && (
                <dl className="compact-definition">
                  <div>
                    <dt>Foundry platform fee</dt>
                    <dd>
                      {money(o.commission)} ({o.commissionRate / 100}%)
                    </dd>
                  </div>
                  <div>
                    <dt>Processing Cost</dt>
                    <dd>
                      {o.processingCost === null
                        ? "Pending Provider Confirmation"
                        : money(o.processingCost)}
                    </dd>
                  </div>
                  <div>
                    <dt>Seller Proceeds</dt>
                    <dd>
                      {o.sellerProceeds === null ? "Pending Settlement" : money(o.sellerProceeds)}
                    </dd>
                  </div>
                </dl>
              )}
              <Link className="text-link" to={`/workspace/marketplace-support?order=${o.id}`}>
                {o.total > 0 ? "Order Support & Refunds" : "Order Support"}
              </Link>
            </article>
          ))
        )}
        {state.data?.pages && (
          <PageNavigation
            page={page}
            pageSize={20}
            total={Math.max(0, ...Object.values(state.data.pages).map(value => value.total))}
            pending={state.loading}
            onPage={setPage}
          />
        )}
      </DataState>
    </section>
  );
}
