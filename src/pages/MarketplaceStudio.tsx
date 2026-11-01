import { PageNavigation } from "../components/PageNavigation";
import { PersonSelect } from "../components/PersonSelect";
import { mergeView } from "../app/data";
import { BentoPricing, PricingCard } from "@/components/ui/bento-pricing";
import { Button, buttonVariants } from "@/components/ui/button";
import { StorePayouts } from "../components/StorePayouts";
import { useEffect, useRef, useState, type SetStateAction } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
  useBeforeUnload,
  useBlocker,
} from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { useIdentitySync } from "../app/identity";
import {
  marketplaceServices as market,
  type StoreInput,
  type MarketBilling,
} from "../services/marketplace";
import {
  MARKET_CATEGORIES,
  type MarketAccount,
  type MarketProductInput,
  type MarketProduct,
  type MarketQuote,
  type MarketPlan,
  type MarketRelease,
  type MarketDiscount,
  type PublicMarketStore,
} from "../domain/marketplace";
import {
  PageHead,
  Field,
  Badge,
  Empty,
  ErrorBox,
  Pending,
  DateLabel,
  Confirm,
  Modal,
  UploadField,
  MediaImage,
} from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import {
  MarketCheckout,
  MarketLinks,
  MarketAccess,
  marketLabel,
  money,
  marketFileSize,
} from "../components/MarketplaceUI";
const storeBlank: StoreInput = {
  handle: "",
  name: "",
  description: "",
  brandingUrl: "",
  website: "",
  supportEmail: "",
  supportText: "",
  sellerDisclosure: "",
  revision: 0,
};
function localDateTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
}
export function StartSelling() {
  const person = usePerson(),
    { workspace } = useApp();
  const owned = !!workspace?.ownedStoreCount,
    managed = !!workspace?.managedStoreCount;
  return (
    <div className="container section narrow">
      <PageHead
        eyebrow="Marketplace"
        title="Start Selling"
        body="Distribute your games, tools and creative assets through Foundry."
      />
      <div className="journey-steps">
        <article>
          <h2>Create a Storefront</h2>
          <p>Choose its name and public address. Your draft stays private.</p>
        </article>
        <article>
          <h2>Complete Seller Setup</h2>
          <p>
            Verify your identity and review the Marketplace Seller Agreement.
          </p>
        </article>
        <article>
          <h2>Publish a Product</h2>
          <p>Add previews, license terms and a validated release.</p>
        </article>
      </div>
      <div className="actions">
        <Link
          className="button"
          to={
            owned
              ? "/workspace/storefront"
              : person
                ? "/workspace/storefront?create=true"
                : "/sign-in?next=%2Fworkspace%2Fstorefront%3Fcreate%3Dtrue"
          }
        >
          {owned ? "Your Storefront" : "Create a Storefront"}
        </Link>
        {managed && !owned && (
          <Link className="text-link" to="/workspace/storefront">
            Manage Another Storefront
          </Link>
        )}
        <Link className="text-link" to="/pricing#marketplace-plans">
          Seller Plans & Fees
        </Link>
      </div>
    </div>
  );
}
export function MarketplaceStudio() {
  const identitySync = useIdentitySync();
  const person = usePerson()!,
    [params, setParams] = useSearchParams(),
    state = useExpansion(`market-studio:${person.id}:${params.get("storePage") || 1}:${params.get("store") || ""}`, () => market.account({ page: Math.max(1, Number(params.get("storePage")) || 1), targetId: params.get("store") || undefined })),
    task = useTask();
  useEffect(() => {
    const order = params.get("order");
    if (order)
      void task.run(async () => {
        await market.reconcile(order);
        await state.refresh();
      });
  }, [params.get("order")]);
  const creating =
    params.get("create") === "true" &&
    !(state.data?.storeSummary?.owned);
  const selected = creating
      ? undefined
      : state.data?.selectedStore || state.data?.stores.find((s) => s.id === params.get("store")) ||
        state.data?.stores[0],
    tab =
      params.get("tab") ||
      (selected?.permission === "manager" ? "products" : "setup");
  const select = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next);
  };
  if (
    state.data &&
    !state.data.stores.length && !state.data.selectedStore &&
    params.get("create") !== "true"
  )
    return <StartSelling />;
  return (
    <>
      <PageHead
        eyebrow="Marketplace"
        title={
          selected?.permission === "visitor"
            ? "Storefront Invitations"
            : selected
              ? selected.permission === "manager"
                ? "Manage Storefront"
                : "Your Storefront"
              : "Create a Storefront"
        }
        actions={
          <>
            <Link className="button subtle" to="/marketplace">
              Browse Marketplace
            </Link>
            {selected?.permission === "manager" &&
              !(state.data?.storeSummary?.owned) && (
                <Link className="text-link" to="/marketplace/sell">
                  Start Your Own Storefront
                </Link>
              )}
          </>
        }
      />
      {identitySync.error && (
        <p className="error-box" role="alert">
          {identitySync.error}{" "}
          <button
            className="text-link"
            onClick={() => void identitySync.retry()}
          >
            Retry Status Update
          </button>
        </p>
      )}
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            {state.data.demo && (
              <p className="demo-note">
                Demo Storefront · Simulated Identity and Payments
              </p>
            )}
            {selected && selected.permission !== "visitor" && (
              <div className="section-heading">
                <Badge>
                  {selected.visibility === "private"
                    ? "Draft Storefront"
                    : "Published Storefront"}
                </Badge>
                <Link className="text-link" to={`/stores/${selected.handle}`}>
                  {selected.visibility === "private"
                    ? "Preview Storefront"
                    : "View Storefront"}
                </Link>
              </div>
            )}
            {selected?.visibility === "private" &&
              selected.permission === "owner" && (
                <section className="panel">
                  <h2>Complete Your Seller Setup</h2>
                  <p>
                    Add your storefront details, verify your identity and sign
                    the seller agreement before publishing.
                  </p>
                  <button
                    className="button"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await market.publishStore(selected.id);
                        await state.refresh();
                      })
                    }
                  >
                    Publish Storefront
                  </button>
                </section>
              )}
            {(state.data.pages?.stores?.total || state.data.stores.length) > 1 && (
              <Field label="Manage Storefront">
                <select
                  value={selected?.id || ""}
                  onChange={(e) => select("store", e.target.value)}
                >
                  {[...new Map([...(state.data.selectedStore ? [state.data.selectedStore] : []), ...state.data.stores].map(store => [store.id, store])).values()].map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name} · {marketLabel(s.permission)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {state.data.pages?.stores && <PageNavigation {...state.data.pages.stores} pending={state.loading} onPage={value => select("storePage", String(value))} label="Storefront Choices" />}
            {selected && selected.permission !== "visitor" && (
              <nav className="tab-bar" aria-label="Storefront Management">
                {[
                  "setup",
                  "products",
                  "team",
                  "billing",
                  "payouts",
                  "discounts",
                  "transactions",
                ]
                  .filter(
                    (t) =>
                      !["billing", "setup", "payouts"].includes(t) ||
                      selected.permission === "owner",
                  )
                  .map((t) => (
                    <button
                      key={t}
                      className={tab === t ? "active" : ""}
                      onClick={() => select("tab", t)}
                    >
                      {
                        {
                          setup: "Setup",
                          products: "Products",
                          team: "Team",
                          billing: "Payments & Plan",
                          payouts: "Payouts",
                          discounts: "Discounts",
                          transactions: "Orders & Transactions",
                        }[t]
                      }
                    </button>
                  ))}
              </nav>
            )}
            {(!selected || tab === "setup") && (
              <>
                {(!selected || selected.permission === "owner") && (
                  <StorefrontForm
                    store={
                      selected?.permission === "owner" ? selected : undefined
                    }
                    canCreate={
                      !state.data.storeSummary?.owned
                    }
                    onSaved={async (id) => {
                      await state.refresh();
                      setParams((p) => {
                        const q = new URLSearchParams(p);
                        q.delete("create");
                        q.set("store", id);
                        return q;
                      });
                    }}
                  />
                )}
                {selected?.permission === "owner" && (
                  <SellerIdentity
                    key={person.id}
                    account={state.data}
                    onSaved={() => state.refresh()}
                  />
                )}
              </>
            )}
            {selected?.permission === "manager" &&
              ["setup", "billing"].includes(tab) && (
                <Empty
                  title="Managed by the Storefront Owner"
                  body="Storefront details, seller agreements, payment accounts and subscriptions are controlled by the owner."
                  action={
                    <Link
                      className="button subtle"
                      to={`/workspace/storefront?store=${selected.id}&tab=products`}
                    >
                      Manage Products
                    </Link>
                  }
                />
              )}
            {selected &&
              selected.permission !== "visitor" &&
              tab === "products" && <StoreProducts store={selected} />}{" "}
            {selected &&
              selected.permission !== "visitor" &&
              tab === "team" && (
                <StoreTeam store={selected} onSaved={() => state.refresh()} />
              )}{" "}
            {selected &&
              tab === "billing" &&
              selected.permission === "owner" && (
                <StoreBilling store={selected} />
              )}{" "}
            {selected && tab === "payouts" && selected.permission === "owner" && <StorePayouts key={selected.id} storeId={selected.id} />}
            {selected &&
              selected.permission !== "visitor" &&
              tab === "discounts" && <StoreDiscounts store={selected} />}{" "}
            {selected &&
              selected.permission !== "visitor" &&
              tab === "transactions" && (
                <StoreTransactions store={selected} />
              )}{" "}
            {state.data.stores
              .filter((s) => s.permission === "visitor")
              .map((s) => (
                <section className="panel" key={s.id}>
                  <h2>{s.name}</h2>
                  <p>Storefront Management Invitation</p>
                  <button
                    className="button"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await market.staff(s.id, person.id, "accept");
                        await state.refresh();
                      })
                    }
                  >
                    Accept Invitation
                  </button>
                </section>
              ))}
          </>
        )}
      </DataState>
      <ErrorBox error={task.error} />
    </>
  );
}
export function StorefrontForm({
  store,
  canCreate,
  onSaved,
  onboarding = false,
  initialDraft,
  onDraftChange,
  beforeSave,
}: {
  store?: PublicMarketStore;
  canCreate: boolean;
  onSaved: (id: string) => Promise<void>;
  onboarding?: boolean;
  initialDraft?: { name: string; handle: string };
  onDraftChange?: (value: { name: string; handle: string }) => void;
  beforeSave?: () => Promise<void>;
}) {
  const task = useTask(),
    [form, installForm] = useState<StoreInput>(storeBlank);
  const dirty = useRef(false),
    loadedId = useRef(store?.id);
  const setForm = (value: SetStateAction<StoreInput>) => {
    dirty.current = true;
    installForm(previous => {
      const next = typeof value === "function" ? value(previous) : value;
      return next;
    });
  };
  useEffect(() => { if (dirty.current) onDraftChange?.({ name: form.name, handle: form.handle }); }, [form.name, form.handle]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useBeforeUnload((e) => {
    if (dirty.current) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  useEffect(() => {
    if (loadedId.current === store?.id && dirty.current) return;
    loadedId.current = store?.id;
    dirty.current = false;
    installForm(
      store
        ? {
            handle: store.handle,
            name: store.name,
            description: store.description,
            brandingUrl: store.brandingUrl,
            brandingMediaId: store.brandingMediaId,
            website: store.website,
            supportEmail: store.supportEmail,
            supportText: store.supportText,
            sellerDisclosure: store.sellerDisclosure,
            revision: store.revision,
            ...(onboarding ? initialDraft : {}),
          }
        : { ...storeBlank, ...initialDraft },
    );
  }, [store?.id, store?.revision]);
  if (!store && !canCreate) return null;
  return (
    <>
      <form
        className="panel market-form"
        onSubmit={(e) => {
          e.preventDefault();
          void task.run(async () => {
            await beforeSave?.();
            let s: PublicMarketStore;
            try { s = await market.saveStore(form, store?.id); }
            catch (cause) {
              if (!onboarding || store) throw cause;
              const current = await market.account();
              const committed = current.stores.find(candidate => candidate.permission === "owner" && candidate.handle === form.handle.trim() && candidate.name === form.name.trim());
              if (!committed) throw cause;
              s = committed;
            }
            dirty.current = false;
            await onSaved(s.id);
          });
        }}
      >
        {!onboarding && <h2>
          {store ? "Storefront Details" : "Your Storefront Name and Address"}
        </h2>}
        <div className="form-grid">
          <Field label="Storefront Name" required>
            <input
              value={form.name}
              required
              minLength={2}
              maxLength={100}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="Storefront Handle" required>
            <input
              value={form.handle}
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              minLength={3}
              maxLength={60}
              onChange={(e) =>
                setForm({ ...form, handle: e.target.value.toLowerCase() })
              }
            />
          </Field>
        </div>
        <p className="journey-url">
          Public URL: {window.location.origin}/stores/
          {form.handle || "your-handle"}
        </p>
        {store && !onboarding && (
          <>
            <Field label="Description">
              <textarea
                value={form.description}
                maxLength={3000}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </Field>
            <div className="form-grid">
              <div>
                {form.brandingMediaId && (
                  <MediaImage
                    mediaId={form.brandingMediaId}
                    alt={`${form.name} branding`}
                    className="store-branding"
                  />
                )}
                <UploadField
                  destinationKey={`storefront-branding:${store?.id || "new"}`}
                  imageOnly
                  label="Storefront Branding"
                  onStored={(id) =>
                    setForm((v) => ({ ...v, brandingMediaId: id }))
                  }
                />
                <details>
                  <summary>Use an Image Link</summary>
                  <Field label="Branding Image Link">
                    <input
                      value={form.brandingUrl}
                      type="url"
                      onChange={(e) =>
                        setForm({ ...form, brandingUrl: e.target.value })
                      }
                    />
                  </Field>
                </details>
              </div>
              <Field label="Creator Website">
                <input
                  value={form.website}
                  type="url"
                  placeholder="https://"
                  onChange={(e) =>
                    setForm({ ...form, website: e.target.value })
                  }
                />
              </Field>
              <Field
                label="Public Support Email"
                required={store.visibility !== "private"}
                hint={
                  store.visibility === "private"
                    ? "Required to publish your storefront."
                    : undefined
                }
              >
                <input
                  type="email"
                  value={form.supportEmail}
                  required={store.visibility !== "private"}
                  onChange={(e) =>
                    setForm({ ...form, supportEmail: e.target.value })
                  }
                />
              </Field>
              <Field label="Support Arrangements">
                <input
                  value={form.supportText}
                  maxLength={1500}
                  onChange={(e) =>
                    setForm({ ...form, supportText: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field
              label="Public Seller Disclosures"
              hint="Include the business or trader information required for your selling status. Identity-verification data stays private."
            >
              <textarea
                value={form.sellerDisclosure}
                maxLength={2000}
                onChange={(e) =>
                  setForm({ ...form, sellerDisclosure: e.target.value })
                }
              />
            </Field>
          </>
        )}
        <ErrorBox error={task.error} />
        <button className="button" disabled={task.pending}>
          {task.pending ? (
            <Pending />
          ) : store ? (
            "Save Storefront Changes"
          ) : (
            "Create Storefront"
          )}
        </button>
        {store && !onboarding && (
          <Link className="text-link" to={`/stores/${store.id}`}>
            View Storefront
          </Link>
        )}
      </form>
      {blocker.state === "blocked" && (
        <Confirm
          title="Leave Unsaved Storefront Changes?"
          body="Your changes have not been saved."
          confirmLabel="Leave Without Saving"
          onClose={() => blocker.reset()}
          onConfirm={async () => {
            dirty.current = false;
            blocker.proceed();
          }}
        />
      )}
    </>
  );
}
export function SellerIdentity({
  account,
  onSaved,
  onboarding = false,
}: {
  account: MarketAccount;
  onSaved: () => Promise<void>;
  onboarding?: boolean;
}) {
  const [name, setName] = useState(account.verification.typedName || ""),
    [consent, setConsent] = useState(false),
    task = useTask(),
    { account: sharedAccount } = useApp(),
    v = account.verification,
    verified = account.demo
      ? v.verified
      : sharedAccount?.identityVerified === true,
    eligible = verified && account.sellerEligibility?.allowed !== false;
  useEffect(() => {
    if (!name && v.typedName) setName(v.typedName);
  }, [v.typedName]);
  useEffect(() => {
    setConsent(false);
  }, [account.agreement.digest, sharedAccount?.identityStatus]);
  return (
    <section className="panel market-form">
      {!onboarding && <h2>Seller Identity & Agreement</h2>}
      <Field label="Full Legal Name" required>
        <input
          autoComplete="name"
          value={name}
          maxLength={200}
          onChange={(e) => {
            setName(e.target.value);
            setConsent(false);
          }}
        />
      </Field>
      {!verified && !account.demo && (
        <p>
          <Link
            className="text-link"
            to="/workspace/account?returnTo=%2Fworkspace%2Fstorefront#identity"
          >
            Verify Identity in Account & Sign-In
          </Link>
        </p>
      )}
      <h3>{account.agreement.title}</h3>
      <a className="text-link" href={market.agreementUrl()} download>
        Download Seller Agreement
      </a>
      <p className="small">
        Version {account.agreement.version} · Effective{" "}
        <DateLabel value={account.agreement.effectiveAt} />
      </p>
      <p>
        <Link
          className="text-link"
          to="/marketplace/seller-agreement"
          target="_blank"
          rel="noopener noreferrer"
        >
          Read the Seller Agreement
        </Link>
      </p>
      {account.sellerEligibility?.allowed === false && (
        <p className="info-box" role="status">
          {account.sellerEligibility.reason}
        </p>
      )}
      {!verified && (
        <p className="small">
          Complete identity verification to sign the seller agreement.
        </p>
      )}
      {!account.agreementSigned ? (
        <>
          <label className="checkbox-label market-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              disabled={!eligible || task.pending}
            />
            {account.consent}
          </label>
          <button
            className="button"
            disabled={task.pending || !eligible || !consent || !name.trim()}
            onClick={() =>
              void task.run(async () => {
                await market.sign(name, account.agreement, account.consent);
                setConsent(false);
                await onSaved();
              })
            }
          >
            {task.pending ? <Pending /> : "Sign Seller Agreement"}
          </button>
        </>
      ) : (
        <p className="info-box">Marketplace Seller Agreement Signed</p>
      )}
      {(account.signatures.length > 0 || !!account.pages?.signatures?.total) && <SignatureHistory />}
      <ErrorBox error={task.error} />
    </section>
  );
}
function SignatureHistory() {
  const [open, setOpen] = useState(false), [page, setPage] = useState(1);
  const state = useExpansion(`market-signatures:${page}`, () => market.account({ collection: "signatures", page, pageSize: 20 }), { enabled: open });
  return <details onToggle={event => setOpen(event.currentTarget.open)}><summary>Signed Seller Agreement History</summary>
    <ErrorBox error={state.error} />{state.error && <button type="button" className="text-link" onClick={() => void state.refresh()}>Retry Agreements</button>}
    {state.loading && <p role="status">Loading Agreements...</p>}
    {state.data?.signatures.map(signature => <p key={signature.id}><a className="text-link" href={market.signatureUrl(signature.id)}>Download Version {signature.version}</a> <DateLabel value={signature.signedAt} /></p>)}
    {state.data?.pages?.signatures && <PageNavigation {...state.data.pages.signatures} pending={state.loading} onPage={setPage} />}
  </details>;
}
function StoreProducts({ store }: { store: PublicMarketStore }) {
  const [page, setPage] = useState(1);
  const state = useExpansion(`market-own-products:${store.id}:${page}`, () =>
    market.products(store.id, { page, pageSize: 20 }),
  );
  return (
    <>
      <div className="section-heading">
        <h2>Products</h2>
        <Link
          className="button"
          to={`/workspace/marketplace/products/new?store=${store.id}`}
        >
          Create Product
        </Link>
      </div>
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {!state.data?.items.length ? (
          <Empty
            title="No Product Drafts Yet"
            body="Start with the product, deliverables and license. Add validated release files before publishing a finished product."
          />
        ) : (
          <div className="market-manage-list">
            {state.data.items.map((p) => (
              <article className="panel section-heading" key={p.id}>
                <div>
                  <h3>
                    <Link to={`/workspace/marketplace/products/${p.id}`}>
                      {p.title}
                    </Link>
                  </h3>
                  <p>
                    {marketLabel(p.category)} · {marketLabel(p.releaseState)}
                  </p>
                </div>
                <Badge>{marketLabel(p.state)}</Badge>
                <Link
                  className="button subtle"
                  to={`/workspace/marketplace/products/${p.id}`}
                >
                  Edit Product
                </Link>
              </article>
            ))}
          </div>
        )}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      </DataState>
    </>
  );
}
function StoreTeam({
  store,
  onSaved,
}: {
  store: PublicMarketStore;
  onSaved: () => Promise<void>;
}) {
  const { data: base } = useApp(),
    [personId, setPersonId] = useState(""), [page, setPage] = useState(1),
    task = useTask();
  const state = useExpansion(`market-store-staff:${store.id}:${page}`, () => market.staffList(store.id, { page, pageSize: 20 }), { enabled: store.permission === "owner" });
  const data = mergeView(base, state.data?.related);
  return (
    <section className="panel">
      <h2>Storefront Team</h2>
      <p>
        Managers can edit products and answer support. Financial controls remain
        with the owner.
      </p>
      {store.permission === "owner" && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              await market.invite(store.id, personId);
              setPersonId("");
              await onSaved();
            });
          }}
        >
          <Field label="Member" required><PersonSelect value={personId} onChange={setPersonId} exclude={store.ownerId} required />
          </Field>
          <button className="button subtle" disabled={task.pending}>
            Invite Verified Member
          </button>
        </form>
      )}
      {state.data?.items.map((member) => (
        <div className="setting-row" key={member.profileId}>
          <Link className="text-link" to={`/people/${member.profileId}`}>
            {data.profiles.find((p) => p.id === member.profileId)?.name ||
              member.profileId}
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
      {state.error && <button type="button" className="text-link" onClick={() => void state.refresh()}>Retry Team</button>}
      {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      <ErrorBox error={task.error} />
    </section>
  );
}
function StoreBilling({ store }: { store: PublicMarketStore }) {
  const [historyPage, setHistoryPage] = useState(1), [historyCollection, setHistoryCollection] = useState("orders");
  const state = useExpansion(`market-billing:${store.id}:${historyCollection}:${historyPage}`, () =>
      market.billing(store.id, { page: historyPage, pageSize: 20, collection: historyCollection }),
    ),
    countries = useExpansion(`market-countries:${store.id}`, () =>
      market.countries(),
    ),
    task = useTask(),
    [country, setCountry] = useState(""),
    [quote, setQuote] = useState<MarketQuote>(),
    [quantity, setQuantity] = useState(1),
    [change, setChange] = useState<{
      plan: MarketPlan;
      preview: Awaited<ReturnType<typeof market.planPreview>>;
    }>();
  const b = state.data;
  return (
    <DataState
      loading={state.loading}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {b && (
        <>
          <section className="panel">
            <div className="section-heading">
              <h2>Payment Account</h2>
              <Badge>
                {marketLabel(b.store.paymentStatus || "not-started")}
              </Badge>
            </div>
            {!b.paidAvailable && (
              <p className="info-box">
                {b.reason} Free-only products do not need Stripe onboarding.
              </p>
            )}
            <div className="form-grid">
              <Field label="Seller Country">
                <select
                  value={country || b.store.country || ""}
                  disabled={
                    b.store.paymentStatus !== "not-started" && !!b.store.country
                  }
                  onChange={(e) => setCountry(e.target.value)}
                >
                  <option value="">Choose Seller Country</option>
                  {countries.data?.map((c) => (
                    <option key={c} value={c}>
                      {new Intl.DisplayNames(["en"], { type: "region" }).of(
                        c,
                      ) || c}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="actions">
              <button
                className="button subtle"
                disabled={
                  task.pending ||
                  !b.paidAvailable ||
                  (!country &&
                    !b.store.country &&
                    b.store.paymentStatus === "not-started")
                }
                onClick={() =>
                  void task.run(async () =>
                    window.location.assign(
                      (
                        await market.onboard(
                          store.id,
                          country || b.store.country || undefined,
                        )
                      ).url,
                    ),
                  )
                }
              >
                Continue Stripe Onboarding
              </button>
              <button
                className="text-link"
                disabled={task.pending || !b.paidAvailable}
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
          </section>
          <section className="panel">
            <div className="section-heading">
              <h2>Seller Plan</h2>
              <Badge>
                {b.allowance.fullAccess ? "Full access" : marketLabel(b.allowance.plan)} ·{" "}
                {b.allowance.commissionBps / 100}% Commission
              </Badge>
            </div>
            {b.allowance.fullAccess && (
              <p>Complimentary seller features are included. No seller plan or extra-slot purchase is needed.</p>
            )}
            {b.allowance.fullAccess && b.store.subscriptionStatus && b.store.subscriptionStatus !== "none" && (
              <p>Existing seller subscription: {marketLabel(b.store.plan || b.allowance.plan)} · {marketLabel(b.store.subscriptionStatus || "none")}</p>
            )}
            <dl className="market-metrics">
              <div>
                <dt>{b.allowance.unlimitedReleases ? "Paid-Release Capacity" : "Annual Allowance"}</dt>
                <dd>{b.allowance.allowance ?? "Unlimited"}</dd>
              </div>
              <div>
                <dt>Paid Products Counted</dt>
                <dd>{b.allowance.consumed}</dd>
              </div>
              <div>
                <dt>Unused Purchased Slots</dt>
                <dd>{b.allowance.purchasedUnused}</dd>
              </div>
              {!b.allowance.unlimitedReleases && <div>
                <dt>Next Annual Reset</dt>
                <dd>
                  {b.allowance.resetAt ? (
                    <DateLabel value={b.allowance.resetAt} />
                  ) : (
                    "Begins With First Subscription"
                  )}
                </dd>
              </div>}
            </dl>
            {!b.allowance.fullAccess && <BentoPricing plans={(
              Object.entries(b.plans) as [MarketPlan, MarketBilling["plans"][MarketPlan]][]
            ).sort(([a], [c]) => Number(c === b.allowance.plan) - Number(a === b.allowance.plan)).map(([id, plan]) => ({
              id, titleBadge: plan.name, priceLabel: money(plan.monthly), priceSuffix: plan.monthly > 0 ? "/month" : undefined,
              featured: id === b.allowance.plan, status: id === b.allowance.plan ? "Current Plan" : undefined,
              features: [
                plan.allowance === null ? "Unlimited New Paid Products" : `${plan.allowance} New Paid Products / Subscription Year`,
                `${plan.commissionBps / 100}% Commission on the Entire Paid Catalog`,
              ],
              action: id !== b.allowance.plan ? (
                    <Button variant="outline"
                      disabled={
                        task.pending || (id !== "standard" && !b.paidAvailable)
                      }
                      onClick={() =>
                        void task.run(async () => {
                          if (
                            b.store.subscriptionStatus === "none" ||
                            b.store.subscriptionStatus === "cancelled"
                          ) {
                            if (id !== "standard")
                              setQuote(
                                await market.quote({
                                  storefrontId: store.id,
                                  kind: "seller-plan",
                                  plan: id,
                                }),
                              );
                          } else
                            setChange({
                              plan: id,
                              preview: await market.planPreview(store.id, id),
                            });
                        })
                      }
                    >
                      {id === "standard" ? "Cancel to Standard" : "Choose Plan"}
                    </Button>
              ) : undefined,
            }))} />}
            {b.store.paidThrough && (
              <p>
                {b.store.cancelAtPeriodEnd
                  ? b.allowance.fullAccess ? "Subscription Paid Period Ends" : "Paid Benefits End"
                  : "Next Billing Boundary"}
                : <DateLabel value={b.store.paidThrough} />
              </p>
            )}
            {b.store.pendingPlan && (
              <p>
                {b.store.planChangeStatus === "synced"
                  ? "Scheduled Plan"
                  : b.store.planChangeStatus === "failed"
                    ? "Plan Change Retrying"
                    : "Plan Change Pending"}
                : {marketLabel(b.store.pendingPlan)}
              </p>
            )}
            {!!b.store.processingDebt && (
              <p className="info-box">
                Unrecovered Processing Costs: {money(b.store.processingDebt)}.
                This amount is deducted from future seller proceeds.
              </p>
            )}
            <div className="actions">
              <button
                className="text-link"
                disabled={task.pending || b.store.subscriptionStatus === "none"}
                onClick={() =>
                  void task.run(async () =>
                    window.location.assign((await market.portal(store.id)).url),
                  )
                }
              >
                Payment Method & Invoices
              </button>
              {b.store.subscriptionStatus !== "none" &&
                !b.store.cancelAtPeriodEnd && (
                  <button
                    className="text-link"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () =>
                        setChange({
                          plan: "standard",
                          preview: await market.planPreview(
                            store.id,
                            "standard",
                          ),
                        }),
                      )
                    }
                  >
                    Cancel Seller Subscription
                  </button>
                )}
            </div>
          </section>
          {!b.allowance.fullAccess && <PricingCard titleBadge="Extra Paid-Release Slots" priceLabel={money(b.extraSlotPrice)} priceSuffix="each" features={["One-time purchase", "Unused slots do not expire"]}>
            <Field label="Slot Quantity">
              <input
                type="number"
                min={1}
                max={1000}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </Field>
            <button
              className={buttonVariants({ variant: "outline" })}
              disabled={
                task.pending ||
                !b.paidAvailable ||
                !Number.isInteger(quantity) ||
                quantity < 1
              }
              onClick={() =>
                void task.run(async () =>
                  setQuote(
                    await market.quote({
                      storefrontId: store.id,
                      kind: "extra-slots",
                      slotQuantity: quantity,
                    }),
                  ),
                )
              }
            >
              Review Slot Purchase
            </button>
          </PricingCard>}
          <section className="panel">
            <h2>Seller Billing History</h2>
            {!!b.invoices?.length && (
              <>
                <h3>Subscription Invoices</h3>
                {b.invoices.map((invoice) => (
                  <div className="setting-row" key={invoice.id}>
                    <span>
                      <DateLabel value={invoice.createdAt} />
                    </span>
                    <strong>{money(invoice.total)}</strong>
                    <Badge>{marketLabel(invoice.status)}</Badge>
                    {invoice.url && (
                      <a
                        className="text-link"
                        href={invoice.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Invoice
                      </a>
                    )}
                  </div>
                ))}
                <h3>Checkout History</h3>
              </>
            )}
            {b.orders.length ? (
              b.orders.map((o) => (
                <div className="setting-row" key={o.id}>
                  <span>
                    {o.kind === "seller-plan"
                      ? "Seller Subscription"
                      : "Extra Slots"}{" "}
                    · <DateLabel value={o.createdAt} />
                  </span>
                  <strong>{money(o.total)}</strong>
                  <Badge>{marketLabel(o.state)}</Badge>
                  {o.receiptUrl && (
                    <a
                      className="text-link"
                      href={o.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Receipt
                    </a>
                  )}
                </div>
              ))
            ) : (
              <p>No seller-plan or extra-slot purchases.</p>
            )}
          </section>
          <ErrorBox error={task.error} />
          {quote && (
            <MarketCheckout
              quote={quote}
              paidAvailable={b.paidAvailable}
              onClose={() => setQuote(undefined)}
              onComplete={() => state.refresh()}
            />
          )}{" "}
          {change && (
            <Modal
              title={`Change to ${marketLabel(change.plan)}`}
              onClose={() => setChange(undefined)}
            >
              <p>
                {change.plan === "standard"
                  ? "Cancellation preserves your listings, acquisitions and unused extra slots. Future sales return to 10% commission after paid benefits end."
                  : "The new monthly plan takes effect after the next successful renewal payment. Your original annual reset date and counted releases stay unchanged."}
              </p>
              {b.allowance.fullAccess && <p>Cancelling the subscription does not remove complimentary seller features.</p>}
              {!b.allowance.fullAccess && <p>
                Additional Slots Required: {change.preview.shortfall}
                <br />
                Unused Slots Available: {change.preview.unusedSlotsAvailable}
              </p>}
              {change.preview.slotsToBuy > 0 && (
                <p className="info-box">
                  Purchase {change.preview.slotsToBuy} slots (
                  {money(change.preview.cost)}) before selecting this tier.
                  Cancellation to Standard remains available.
                </p>
              )}
              <ErrorBox error={task.error} />
              <button
                className="button"
                disabled={task.pending || change.preview.slotsToBuy > 0}
                onClick={() =>
                  void task.run(async () => {
                    await market.changePlan(store.id, change.plan);
                    setChange(undefined);
                    await state.refresh();
                  })
                }
              >
                Confirm Plan Change
              </button>
            </Modal>
          )}
        </>
      )}
      {b?.pages && <div className="content-stack">{Object.entries(b.pages).map(([key, info]) => <section key={key}><p className="muted">{marketLabel(key)}</p><PageNavigation {...info} pending={state.loading} onPage={value => { setHistoryCollection(key); setHistoryPage(value); }} /></section>)}</div>}
    </DataState>
  );
}
function StoreDiscounts({ store }: { store: PublicMarketStore }) {
  const [page, setPage] = useState(1), [productPage, setProductPage] = useState(1);
  const state = useExpansion(`market-discounts:${store.id}:${page}`, () =>
      market.discounts(store.id, { page, pageSize: 20 }),
    ),
    products = useExpansion(`discount-products:${store.id}:${productPage}`, () =>
      market.products(store.id, { page: productPage, pageSize: 20 }),
    ),
    task = useTask(),
    [form, setForm] = useState<
      Omit<MarketDiscount, "id" | "storefrontId" | "uses">
    >({
      kind: "code",
      code: "",
      percent: 10,
      startsAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      productIds: [],
      maximumUses: null,
      perBuyer: 1,
      active: true,
    }),
    [editing, setEditing] = useState<string>();
  return (
    <section className="panel">
      <h2>Discount Codes & Scheduled Sales</h2>
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data?.items.map((d) => (
          <div className="setting-row" key={d.id}>
            <span>
              {d.kind === "sale" ? "Scheduled Sale" : d.code} · {d.percent}% ·{" "}
              {d.uses} Uses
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
                  active: d.active,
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
        onSubmit={(e) => {
          e.preventDefault();
          void task.run(async () => {
            await market.saveDiscount(store.id, form, editing);
            setEditing(undefined);
            await state.refresh();
          });
        }}
      >
        <h3>{editing ? "Edit Discount" : "Create Discount"}</h3>
        <div className="form-grid">
          <Field label="Discount Type">
            <select
              value={form.kind}
              onChange={(e) =>
                setForm({ ...form, kind: e.target.value as "code" | "sale" })
              }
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
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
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
              onChange={(e) =>
                setForm({ ...form, percent: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Maximum Uses">
            <input
              type="number"
              min={1}
              value={form.maximumUses ?? ""}
              placeholder="Unlimited"
              onChange={(e) =>
                setForm({
                  ...form,
                  maximumUses: e.target.value ? Number(e.target.value) : null,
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
              onChange={(e) =>
                setForm({ ...form, perBuyer: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Starts At">
            <input
              type="datetime-local"
              value={localDateTime(form.startsAt)}
              onChange={(e) =>
                setForm({
                  ...form,
                  startsAt: new Date(e.target.value).toISOString(),
                })
              }
            />
          </Field>
          <Field label="Ends At">
            <input
              type="datetime-local"
              value={localDateTime(form.endsAt)}
              onChange={(e) =>
                setForm({
                  ...form,
                  endsAt: new Date(e.target.value).toISOString(),
                })
              }
            />
          </Field>
        </div>
        <fieldset>
          <legend>Eligible Products · Leave Clear for All</legend>
          {products.data?.items.map((p) => (
            <label className="checkbox-label market-consent" key={p.id}>
              <input
                type="checkbox"
                checked={form.productIds.includes(p.id)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    productIds: e.target.checked
                      ? [...form.productIds, p.id]
                      : form.productIds.filter((id) => id !== p.id),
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
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
          />
          Active
        </label>
        <p className="small muted">
          Codes and sales do not stack. The greatest eligible single discount
          applies. Times are stored in UTC.
        </p>
        <ErrorBox error={products.error} />
        {products.data && <PageNavigation {...products.data} pending={products.loading} onPage={setProductPage} label="Product Choices" />}
        <ErrorBox error={task.error} />
        <button className="button subtle" disabled={task.pending}>
          Save Discount
        </button>
      </form>
    </section>
  );
}
function StoreTransactions({ store }: { store: PublicMarketStore }) {
  const [page, setPage] = useState(1);
  const state = useExpansion(`market-store-orders:${store.id}:${page}`, () =>
    market.sellerOrders(store.id, { page, pageSize: 20, collection: "orders" }),
  );
  return (
    <section className="panel">
      <h2>Product Orders & Transactions</h2>
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {!state.data?.orders.length ? (
          <p>No product orders yet.</p>
        ) : (
          state.data.orders.map((o) => (
            <article className="market-order" key={o.id}>
              <div className="section-heading">
                <h3>{o.lines.map((l) => l.title).join(", ")}</h3>
                <Badge>{marketLabel(o.state)}</Badge>
              </div>
              <p>
                {money(o.total)} · <DateLabel value={o.createdAt} />
              </p>
              {state.data!.financial && (
                <dl className="compact-definition">
                  <div>
                    <dt>Foundry Commission</dt>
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
                      {o.sellerProceeds === null
                        ? "Pending Settlement"
                        : money(o.sellerProceeds)}
                    </dd>
                  </div>
                </dl>
              )}
              <Link
                className="text-link"
                to={`/workspace/marketplace-support?order=${o.id}`}
              >
                Order Support & Refunds
              </Link>
            </article>
          ))
        )}
        {state.data?.pages && <PageNavigation page={page} pageSize={20} total={Math.max(0, ...Object.values(state.data.pages).map(value => value.total))} pending={state.loading} onPage={setPage} />}
      </DataState>
    </section>
  );
}

const blankProduct = (): MarketProductInput => ({
  revision: 0,
  title: "",
  summary: "",
  description: "",
  category: "tools-utilities",
  releaseState: "finished",
  pricing: "free",
  currency: "usd",
  licenses: [
    {
      id: crypto.randomUUID(),
      kind: "code-commercial",
      price: 0,
      minimum: 0,
      upstreamName: "",
      upstreamText: "",
      attribution: "",
    },
  ],
  updatePolicy: { kind: "purchased-release", majorVersion: "" },
  refundPolicyId: "before-access:1.0",
  deliverables: "",
  compatibility: "",
  platforms: [],
  previews: [],
  documentationUrl: "",
  dependencies: [],
  aiDisclosure: "",
  rightsConfirmed: false,
  ecosystem: "standalone",
  releaseDate: null,
  bundleProductIds: [],
  freePlay: "members",
  demoPlay: "anonymous",
});
export function MarketplaceEditor() {
  const { data: core } = useApp();
  const { id = "new" } = useParams(),
    [params] = useSearchParams(),
    person = usePerson()!,
    state = useExpansion(`market-editor:${id}`, () =>
      id === "new" ? Promise.resolve(null) : market.product(id, true),
    ),
    account = useExpansion(`market-editor-account:${person.id}:${state.data?.product.storefrontId || params.get("store") || ""}`, () =>
      market.account({ targetId: state.data?.product.storefrontId || params.get("store") || undefined }),
    ),
    navigate = useNavigate(),
    task = useTask(),
    [form, setForm] = useState<MarketProductInput>(blankProduct),
    [dirty, setDirty] = useState(false),
    [confirm, setConfirm] = useState<"publish" | "delist" | "abandon">(),
    [date, setDate] = useState(""),
    [reason, setReason] = useState("");
  const shop =
      account.data?.selectedStore || state.data?.store || account.data?.stores.find(
        (s) =>
          s.id === (state.data?.product.storefrontId || params.get("store")),
      ) || account.data?.stores.find((s) => s.permission === "owner"),
    [bundlePage, setBundlePage] = useState(1),
    all = useExpansion(`market-bundle-products:${shop?.id}:${bundlePage}`, () =>
      shop ? market.products(shop.id, { page: bundlePage, pageSize: 20 }) : Promise.resolve(undefined),
      { enabled: !!shop },
    );
  const [policyCollection, setPolicyCollection] = useState<"licenses" | "refunds">("licenses"), [policyPage, setPolicyPage] = useState(1);
  const policyChoices = useExpansion(`market-policy-choices:${policyCollection}:${policyPage}`, () => market.configuration({ collection: policyCollection, page: policyPage, pageSize: 20 }), { enabled: policyPage > 1 });
  const licenseTemplates = [...new Map([...(state.data?.selectedPolicies?.licenses || []), ...(policyChoices.data?.licenses || account.data?.licenses || [])].map(policy => [`${policy.id}@${policy.version}`, policy])).values()];
  const refundPolicies = [...new Map([...(state.data?.selectedPolicies?.refunds || []), ...(policyChoices.data?.refunds || account.data?.refunds || [])].map(policy => [policy.id, policy])).values()];
  useEffect(() => {
    if (state.data && !dirty) {
      const p = state.data.product;
      setForm({
        revision: p.revision,
        title: p.title,
        summary: p.summary,
        description: p.description,
        category: p.category,
        releaseState: p.releaseState,
        pricing: p.pricing,
        currency: "usd",
        licenses: p.licenses,
        updatePolicy: p.updatePolicy,
        refundPolicyId: p.refundPolicyId,
        deliverables: p.deliverables,
        compatibility: p.compatibility,
        platforms: p.platforms,
        previews: p.previews,
        documentationUrl: p.documentationUrl,
        dependencies: p.dependencies,
        aiDisclosure: p.aiDisclosure,
        rightsConfirmed: p.rightsConfirmed,
        ecosystem: p.ecosystem,
        taxCode: p.taxCode || "",
        freePlay: p.freePlay,
        demoPlay: p.demoPlay,
        releaseDate: p.releaseDate,
        bundleProductIds: p.bundleProductIds,
        projectId: p.projectId,
        portfolioId: p.portfolioId,
      });
    }
  }, [state.data?.product.id, state.data?.product.revision]);
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  const change = (value: Partial<MarketProductInput>) => {
    setForm({ ...form, ...value });
    setDirty(true);
  };
  return (
    <>
      <PageHead
        eyebrow="Storefront Products"
        title={
          id === "new"
            ? "Create Product"
            : state.data?.product.title || "Edit Product"
        }
        actions={
          <>
            {id !== "new" && (
              <Link
                className="button subtle"
                to={`/workspace/marketplace/products/${id}/preview`}
              >
                Preview Product
              </Link>
            )}
            <Link
              className="button subtle"
              to={`/workspace/storefront?tab=products${shop ? `&store=${shop.id}` : ""}`}
            >
              Storefront Products
            </Link>
          </>
        }
      />
      <DataState
        loading={state.loading || account.loading}
        error={state.error || account.error}
        retry={() => {
          void state.refresh();
          void account.refresh();
        }}
      >
        {!shop ? (
          <Empty
            title="Create a Storefront First"
            body="A storefront holds your catalog, collaborators and support details."
            action={
              <Link className="button" to="/marketplace/sell">
                Start Selling
              </Link>
            }
          />
        ) : (
          <>
            <form
              className="panel market-form"
              onSubmit={(e) => {
                e.preventDefault();
                void task.run(async () => {
                  const p = await market.saveProduct(
                    shop.id,
                    form,
                    id === "new" ? undefined : id,
                  );
                  setDirty(false);
                  if (id === "new")
                    navigate(`/workspace/marketplace/products/${p.id}`, {
                      replace: true,
                    });
                  else await state.refresh();
                });
              }}
            >
              <h2>Product Details</h2>
              <div className="form-grid">
                <Field label="Category">
                  <select
                    value={form.category}
                    onChange={(e) =>
                      change({
                        category: e.target
                          .value as MarketProductInput["category"],
                      })
                    }
                  >
                    {MARKET_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Release State">
                  <select
                    value={form.releaseState}
                    onChange={(e) =>
                      change({
                        releaseState: e.target
                          .value as MarketProductInput["releaseState"],
                      })
                    }
                  >
                    <option value="finished">Finished</option>
                    <option value="early-access">
                      Early Access · Usable Build
                    </option>
                    <option value="preorder">
                      Preorder · Not Available Yet
                    </option>
                  </select>
                </Field>
              </div>
              <Field label="Product Title" required>
                <input
                  value={form.title}
                  required
                  maxLength={120}
                  onChange={(e) => change({ title: e.target.value })}
                />
              </Field>
              <Field label="Short Description">
                <input
                  value={form.summary}
                  maxLength={280}
                  onChange={(e) => change({ summary: e.target.value })}
                />
              </Field>
              <Field label="Description">
                <textarea
                  value={form.description}
                  rows={6}
                  maxLength={15000}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </Field>
              <Field label="Deliverables">
                <textarea
                  value={form.deliverables}
                  maxLength={5000}
                  onChange={(e) => change({ deliverables: e.target.value })}
                />
              </Field>
              <Field label="Compatibility & Requirements">
                <textarea
                  value={form.compatibility}
                  maxLength={4000}
                  onChange={(e) => change({ compatibility: e.target.value })}
                />
              </Field>
              <div className="form-grid">
                <Field label="Related Project">
                  <select
                    value={form.projectId || ""}
                    onChange={(e) =>
                      change({ projectId: e.target.value || undefined })
                    }
                  >
                    <option value="">No Project Linked</option>
                    {core.projects
                      .filter(
                        (p) =>
                          p.ownerId === shop.ownerId ||
                          core.memberships.some(
                            (m) =>
                              m.projectId === p.id &&
                              m.profileId === shop.ownerId,
                          ),
                      )
                      .map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Related Portfolio Work">
                  <select
                    value={form.portfolioId || ""}
                    onChange={(e) =>
                      change({ portfolioId: e.target.value || undefined })
                    }
                  >
                    <option value="">No Portfolio Entry Linked</option>
                    {core.profiles
                      .find((p) => p.id === shop.ownerId)
                      ?.portfolio.map((w) => (
                        <option value={w.id} key={w.id}>
                          {w.title}
                        </option>
                      ))}
                  </select>
                </Field>
              </div>
              <Field label="Platforms">
                <input
                  value={form.platforms.join(", ")}
                  placeholder="Windows, macOS, Linux, Browser"
                  onChange={(e) =>
                    change({
                      platforms: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </Field>
              {form.releaseState === "preorder" && (
                <Field label="Announced Release Date">
                  <input
                    type="date"
                    value={form.releaseDate?.slice(0, 10) || ""}
                    onChange={(e) =>
                      change({
                        releaseDate: e.target.value
                          ? new Date(
                              e.target.value + "T23:59:59Z",
                            ).toISOString()
                          : null,
                      })
                    }
                  />
                </Field>
              )}
              <div className="form-grid">
                <Field label="Ecosystem">
                  <select
                    value={form.ecosystem}
                    onChange={(e) =>
                      change({
                        ecosystem: e.target
                          .value as MarketProductInput["ecosystem"],
                      })
                    }
                  >
                    <option value="standalone">Standalone Product</option>
                    <option value="independent">Independent Ecosystem</option>
                    <option value="open-source">Open-Source Ecosystem</option>
                    <option value="corporate">
                      Major Corporate Plugin Ecosystem · Outside Launch Scope
                    </option>
                  </select>
                </Field>
                <Field label="Documentation URL">
                  <input
                    type="url"
                    value={form.documentationUrl}
                    onChange={(e) =>
                      change({ documentationUrl: e.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="AI Involvement">
                <textarea
                  value={form.aiDisclosure}
                  maxLength={4000}
                  placeholder="What AI contributed and what you reviewed, changed or created yourself. State if none was used."
                  onChange={(e) => change({ aiDisclosure: e.target.value })}
                />
              </Field>
              <h3>Previews</h3>
              <h3>Dependencies & Notices</h3>
              {form.dependencies.map((dep, i) => (
                <div className="market-editor-row" key={i}>
                  <Field label="Dependency">
                    <input
                      value={dep.name}
                      onChange={(e) =>
                        change({
                          dependencies: form.dependencies.map((v, n) =>
                            n === i ? { ...v, name: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </Field>
                  <Field label="Documentation Link">
                    <input
                      type="url"
                      value={dep.url}
                      onChange={(e) =>
                        change({
                          dependencies: form.dependencies.map((v, n) =>
                            n === i ? { ...v, url: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </Field>
                  <Field label="License / Notice">
                    <textarea
                      value={dep.license}
                      onChange={(e) =>
                        change({
                          dependencies: form.dependencies.map((v, n) =>
                            n === i ? { ...v, license: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </Field>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      change({
                        dependencies: form.dependencies.filter(
                          (_, n) => n !== i,
                        ),
                      })
                    }
                  >
                    Remove Dependency
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="button subtle"
                onClick={() =>
                  change({
                    dependencies: [
                      ...form.dependencies,
                      { name: "", url: "", license: "" },
                    ],
                  })
                }
              >
                Add Dependency
              </button>
              <h3>Product Previews</h3>
              {form.previews.map((p, i) => (
                <div className="market-editor-row" key={i}>
                  <Field label="Preview Type">
                    <select
                      value={p.kind}
                      onChange={(e) =>
                        change({
                          previews: form.previews.map((v, n) =>
                            n === i
                              ? {
                                  ...v,
                                  kind: e.target.value as "image" | "video",
                                }
                              : v,
                          ),
                        })
                      }
                    >
                      <option value="image">Image</option>
                      <option value="video">Video Link</option>
                    </select>
                  </Field>
                  <Field label="Preview URL">
                    <input
                      type="url"
                      value={p.url}
                      onChange={(e) =>
                        change({
                          previews: form.previews.map((v, n) =>
                            n === i ? { ...v, url: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </Field>
                  <Field label="Description / Alt Text">
                    <input
                      value={p.alt}
                      maxLength={250}
                      onChange={(e) =>
                        change({
                          previews: form.previews.map((v, n) =>
                            n === i ? { ...v, alt: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </Field>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      change({
                        previews: form.previews.filter((_, n) => n !== i),
                      })
                    }
                  >
                    Remove Preview
                  </button>
                </div>
              ))}
              <button
                className="button subtle"
                type="button"
                onClick={() =>
                  change({
                    previews: [
                      ...form.previews,
                      { kind: "image", url: "", alt: "" },
                    ],
                  })
                }
              >
                Add Preview
              </button>
              <h3>Price & Licenses</h3>
              <Field
                label="Product Tax Classification"
                hint="Required before paid checkout. Select the actual product and delivery type."
              >
                <select
                  value={form.taxCode || ""}
                  onChange={(e) => change({ taxCode: e.target.value })}
                >
                  <option value="">Not Selected</option>
                  {account.data?.taxCodes.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Pricing">
                <select
                  value={form.pricing}
                  onChange={(e) => {
                    const pricing = e.target
                      .value as MarketProductInput["pricing"];
                    change({
                      pricing,
                      ...(pricing === "free"
                        ? {
                            licenses: form.licenses.map((l) => ({
                              ...l,
                              price: 0,
                              minimum: 0,
                            })),
                          }
                        : {}),
                    });
                  }}
                >
                  <option value="free">Free</option>
                  <option value="fixed">Fixed Price</option>
                  <option value="pay-what-you-want">Pay What You Want</option>
                </select>
              </Field>
              <ErrorBox error={policyChoices.error} />
              {(policyChoices.data?.policyPages?.licenses || account.data?.policyPages?.licenses) && <PageNavigation {...(policyChoices.data?.policyPages?.licenses || account.data!.policyPages!.licenses)} pending={policyChoices.loading} onPage={value => { setPolicyCollection("licenses"); setPolicyPage(value); }} label="License Template Choices" />}
              {form.licenses.map((l, i) => (
                <section className="market-license-editor" key={l.id}>
                  <div className="form-grid">
                    <Field label="License Template">
                      <select
                        value={
                          l.kind === "upstream"
                            ? "upstream"
                            : `${l.kind}@${l.templateVersion || "1.0"}`
                        }
                        onChange={(e) =>
                          change({
                            licenses: form.licenses.map((v, n) =>
                              n === i
                                ? {
                                    ...v,
                                    kind: e.target.value.split(
                                      "@",
                                    )[0] as typeof v.kind,
                                    templateVersion:
                                      e.target.value.split("@")[1],
                                  }
                                : v,
                            ),
                          })
                        }
                      >
                        {licenseTemplates.map((t) => (
                          <option
                            value={`${t.id}@${t.version}`}
                            key={`${t.id}@${t.version}`}
                          >
                            {t.title} · {t.version}
                          </option>
                        ))}
                        <option value="upstream">Upstream License</option>
                      </select>
                    </Field>
                    {form.pricing !== "free" && (
                      <Field
                        label={
                          form.pricing === "fixed"
                            ? "Price (USD)"
                            : "Suggested Price (USD)"
                        }
                      >
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.price / 100}
                          onChange={(e) =>
                            change({
                              licenses: form.licenses.map((v, n) =>
                                n === i
                                  ? {
                                      ...v,
                                      price: Math.round(
                                        Number(e.target.value) * 100,
                                      ),
                                    }
                                  : v,
                              ),
                            })
                          }
                        />
                      </Field>
                    )}
                    {form.pricing === "pay-what-you-want" && (
                      <Field label="Minimum Price (USD)">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.minimum / 100}
                          onChange={(e) =>
                            change({
                              licenses: form.licenses.map((v, n) =>
                                n === i
                                  ? {
                                      ...v,
                                      minimum: Math.round(
                                        Number(e.target.value) * 100,
                                      ),
                                    }
                                  : v,
                              ),
                            })
                          }
                        />
                      </Field>
                    )}
                  </div>
                  {l.kind === "upstream" && (
                    <>
                      <Field label="Upstream License Name">
                        <input
                          value={l.upstreamName}
                          onChange={(e) =>
                            change({
                              licenses: form.licenses.map((v, n) =>
                                n === i
                                  ? { ...v, upstreamName: e.target.value }
                                  : v,
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label="Exact Upstream License">
                        <textarea
                          value={l.upstreamText}
                          rows={5}
                          onChange={(e) =>
                            change({
                              licenses: form.licenses.map((v, n) =>
                                n === i
                                  ? { ...v, upstreamText: e.target.value }
                                  : v,
                              ),
                            })
                          }
                        />
                      </Field>
                    </>
                  )}
                  <Field label="Required Attribution">
                    <textarea
                      value={l.attribution}
                      onChange={(e) =>
                        change({
                          licenses: form.licenses.map((v, n) =>
                            n === i ? { ...v, attribution: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </Field>
                  {form.licenses.length > 1 && (
                    <button
                      className="text-link"
                      type="button"
                      onClick={() =>
                        change({
                          licenses: form.licenses.filter((_, n) => n !== i),
                        })
                      }
                    >
                      Remove License Option
                    </button>
                  )}
                </section>
              ))}
              <button
                className="button subtle"
                type="button"
                onClick={() =>
                  change({
                    licenses: [
                      ...form.licenses,
                      {
                        id: crypto.randomUUID(),
                        kind: "code-commercial",
                        price: 0,
                        minimum: 0,
                        upstreamName: "",
                        upstreamText: "",
                        attribution: "",
                      },
                    ],
                  })
                }
              >
                Add License Option
              </button>
              <div className="form-grid">
                <Field label="Update Entitlement">
                  <select
                    value={form.updatePolicy.kind}
                    onChange={(e) =>
                      change({
                        updatePolicy: {
                          ...form.updatePolicy,
                          kind: e.target
                            .value as MarketProductInput["updatePolicy"]["kind"],
                        },
                      })
                    }
                  >
                    {[
                      "purchased-release",
                      "one-year",
                      "all-updates",
                      "major-version",
                    ].map((v) => (
                      <option value={v} key={v}>
                        {marketLabel(v)}
                      </option>
                    ))}
                  </select>
                </Field>
                {form.updatePolicy.kind === "major-version" && (
                  <Field label="Covered Major Version">
                    <input
                      value={form.updatePolicy.majorVersion}
                      onChange={(e) =>
                        change({
                          updatePolicy: {
                            ...form.updatePolicy,
                            majorVersion: e.target.value,
                          },
                        })
                      }
                    />
                  </Field>
                )}
                <Field label="Refund Policy">
                  <select
                    value={form.refundPolicyId}
                    onChange={(e) => change({ refundPolicyId: e.target.value })}
                  >
                    {refundPolicies.map((r) => (
                      <option value={r.id} key={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {(policyChoices.data?.policyPages?.refunds || account.data?.policyPages?.refunds) && <PageNavigation {...(policyChoices.data?.policyPages?.refunds || account.data!.policyPages!.refunds)} pending={policyChoices.loading} onPage={value => { setPolicyCollection("refunds"); setPolicyPage(value); }} label="Refund Policy Choices" />}
              <details>
                <summary>Selected Refund Policy</summary>
                <p>
                  {
                    refundPolicies.find(
                      (r) => r.id === form.refundPolicyId,
                    )?.text
                  }
                </p>
              </details>
              <fieldset>
                <legend>Same-Storefront Bundle</legend>
                {all.data?.items
                  .filter(
                    (p) =>
                      p.id !== id &&
                      p.state === "published" &&
                      !p.bundleProductIds.length,
                  )
                  .map((p) => (
                    <label className="checkbox-label market-consent" key={p.id}>
                      <input
                        type="checkbox"
                        checked={form.bundleProductIds.includes(p.id)}
                        onChange={(e) =>
                          change({
                            bundleProductIds: e.target.checked
                              ? [...form.bundleProductIds, p.id]
                              : form.bundleProductIds.filter((v) => v !== p.id),
                          })
                        }
                      />
                      {p.title}
                    </label>
                  ))}
                <ErrorBox error={all.error} />
                {all.data && <PageNavigation {...all.data} pending={all.loading} onPage={setBundlePage} label="Bundle Product Choices" />}
              </fieldset>
              <div className="form-grid">
                <Field label="Free Browser Play">
                  <select
                    value={form.freePlay}
                    onChange={(e) =>
                      change({
                        freePlay: e.target.value as "anonymous" | "members",
                      })
                    }
                  >
                    <option value="members">Sign-In Required</option>
                    <option value="anonymous">Anyone Can Play</option>
                  </select>
                </Field>
                <Field label="Playable Demo Access">
                  <select
                    value={form.demoPlay}
                    onChange={(e) =>
                      change({
                        demoPlay: e.target.value as "anonymous" | "members",
                      })
                    }
                  >
                    <option value="anonymous">Anyone Can Play</option>
                    <option value="members">Sign-In Required</option>
                  </select>
                </Field>
              </div>
              <label className="checkbox-label market-consent">
                <input
                  type="checkbox"
                  checked={form.rightsConfirmed}
                  onChange={(e) =>
                    change({ rightsConfirmed: e.target.checked })
                  }
                />
                I Have the Distribution Rights and Have Included Required
                Upstream Licenses and Notices
              </label>
              <ErrorBox error={task.error} />
              <div className="actions">
                <button className="button" disabled={task.pending}>
                  {task.pending ? <Pending /> : "Save Draft"}
                </button>
                {id !== "new" && (
                  <button
                    type="button"
                    className="button subtle"
                    disabled={task.pending || dirty}
                    onClick={() => setConfirm("publish")}
                  >
                    Publish Product
                  </button>
                )}
                {id !== "new" && (
                  <Link
                    className="text-link"
                    to={`/marketplace/products/${id}`}
                  >
                    View Public Listing
                  </Link>
                )}
              </div>
              {dirty && <p className="small muted">Unsaved Changes</p>}
            </form>
            {state.data && (
              <ReleaseManager
                product={state.data.product}
                detail={state.data}
                onSaved={() => state.refresh()}
              />
            )}{" "}
            {state.data?.product.state === "published" && (
              <section className="panel">
                <h2>Listing Status</h2>
                <Link
                  className="text-link"
                  to={`/workspace/editor/campaigns/new?targetKind=product&targetId=${id}&returnTo=${encodeURIComponent(`/workspace/marketplace/products/${id}`)}`}
                >
                  Promote Product
                </Link>
                <div className="actions">
                  <button
                    className="button subtle"
                    onClick={() => setConfirm("delist")}
                  >
                    Delist Product
                  </button>
                  {state.data.product.releaseState === "preorder" && (
                    <button
                      className="text-link"
                      onClick={() => setConfirm("abandon")}
                    >
                      Abandon Preorder
                    </button>
                  )}
                </div>
                {state.data.product.releaseState === "preorder" && (
                  <form
                    className="form-stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void task.run(async () => {
                        await market.productAction(id, "delay", {
                          date: new Date(date + "T23:59:59Z").toISOString(),
                          reason,
                        });
                        await state.refresh();
                      });
                    }}
                  >
                    <h3>Announce a Release Delay</h3>
                    <Field label="New Release Date" required>
                      <input
                        type="date"
                        value={date}
                        required
                        onChange={(e) => setDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Reason" required>
                      <textarea
                        value={reason}
                        required
                        minLength={10}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </Field>
                    <button className="button subtle" disabled={task.pending}>
                      Notify Preorder Buyers
                    </button>
                  </form>
                )}
              </section>
            )}
          </>
        )}
      </DataState>
      {confirm && (
        <Confirm
          title={
            confirm === "publish"
              ? "Publish Product?"
              : confirm === "abandon"
                ? "Abandon This Preorder?"
                : "Delist Product?"
          }
          body={
            confirm === "publish"
              ? shop?.allowance?.fullAccess
                ? "Automated checks must pass. Your full access includes paid releases. A usable full build is required for finished and early-access products."
                : "Automated checks must pass. Paid releases use the applicable annual allowance. A usable full build is required for finished and early-access products."
              : "New acquisitions stop. Existing acquired rights remain; uncharged preorder commitments are cancelled."
          }
          confirmLabel={
            confirm === "publish"
              ? "Publish Product"
              : confirm === "abandon"
                ? "Abandon Preorder"
                : "Delist Product"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={async () => {
            await market.productAction(id, confirm);
            await state.refresh();
          }}
        />
      )}
    </>
  );
}
function ReleaseManager({
  product,
  detail: initialDetail,
  onSaved,
}: {
  product: MarketProduct;
  detail: Awaited<ReturnType<typeof market.product>>;
  onSaved: () => Promise<void>;
}) {
  const [releasePage, setReleasePage] = useState(1), [filePage, setFilePage] = useState(1), [list, setList] = useState<"releases" | "files">("releases");
  const task = useTask(),
    [release, setRelease] = useState<MarketRelease>(),
    [version, setVersion] = useState(""),
    [major, setMajor] = useState("1"),
    [notes, setNotes] = useState(""),
    [when, setWhen] = useState(""),
    [targetState, setTargetState] = useState<"finished" | "early-access">(
      product.releaseState === "early-access" ? "early-access" : "finished",
    ),
    [upload, setUpload] = useState<File>(),
    [extraUploads, setExtraUploads] = useState<File[]>([]),
    [platform, setPlatform] = useState(product.platforms[0] || "Windows"),
    [purpose, setPurpose] = useState<"full" | "demo" | "browser">("full"),
    [progress, setProgress] = useState<number>(),
    [confirm, setConfirm] = useState<{ id: string; scheduled: boolean }>(),
    [preview, setPreview] = useState<{
      id: string;
      name: string;
      purpose: string;
    }>();
  const details = useExpansion(`market-release-manager:${product.id}:${release?.id || ""}:${releasePage}:${filePage}:${list}`, () => market.product(product.id, true, { collection: list, page: list === "files" ? filePage : releasePage, pageSize: 20, targetId: release?.id }), { enabled: !!release || releasePage > 1 });
  const detail = details.data || initialDetail;
  const selected = detail.selectedRelease || detail.releases.find((r) => r.id === release?.id) || release,
    files = detail.files?.filter((f) => f.releaseId === selected?.id) || [];
  return (
    <section className="panel market-form">
      <h2>Releases & Files</h2>
      <ErrorBox error={details.error} />
      {details.error && <button type="button" className="text-link" onClick={() => void details.refresh()}>Retry Release Details</button>}
      <div className="market-manage-list">
        {detail.releases.map((r) => (
          <div className="setting-row" key={r.id}>
            <span>Version {r.version}</span>
            <Badge>{marketLabel(r.state)}</Badge>
            <button
              className="text-link"
              onClick={() => {
                setFilePage(1);
                setList("files");
                setRelease(r);
                setVersion(r.version);
                setMajor(r.majorVersion);
                setNotes(r.changelog);
                setWhen(r.availableAt ? localDateTime(r.availableAt) : "");
                setTargetState(r.productState || "finished");
              }}
            >
              Manage Release
            </button>
          </div>
        ))}
      </div>
      {detail.pages?.releases && <PageNavigation {...detail.pages.releases} pending={details.loading} onPage={value => { setList("releases"); setReleasePage(value); }} label="Release Pages" />}
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void task.run(async () => {
            const r = await market.saveRelease(
              product.id,
              {
                version,
                revision: selected?.revision ?? 0,
                productState: targetState,
                majorVersion: major,
                changelog: notes,
                availableAt: when ? new Date(when).toISOString() : null,
                files: selected?.files || [],
                demoFiles: selected?.demoFiles || [],
              },
              selected?.state === "draft" ? selected.id : undefined,
            );
            setRelease(r);
            await onSaved();
          });
        }}
      >
        <h3>
          {selected?.state === "draft"
            ? "Edit Draft Release"
            : "Create a Release"}
        </h3>
        <div className="form-grid">
          <Field label="Version" required>
            <input
              value={version}
              required
              maxLength={40}
              onChange={(e) => setVersion(e.target.value)}
            />
          </Field>
          <Field label="Major Version" required>
            <input
              value={major}
              required
              maxLength={30}
              onChange={(e) => setMajor(e.target.value)}
            />
          </Field>
          <Field label="Scheduled Availability">
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Changelog" required>
          <textarea
            value={notes}
            minLength={10}
            maxLength={5000}
            required
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <Field label="Product State After Release">
          <select
            value={targetState}
            onChange={(e) =>
              setTargetState(e.target.value as "finished" | "early-access")
            }
          >
            <option value="finished">Finished</option>
            <option value="early-access">Early Access · Usable Build</option>
          </select>
        </Field>
        <button className="button subtle" disabled={task.pending}>
          Save Release Draft
        </button>
        {selected && (
          <button
            className="text-link"
            type="button"
            onClick={() => {
              setRelease(undefined);
              setVersion("");
              setNotes("");
              setWhen("");
            }}
          >
            Start Another Release
          </button>
        )}
      </form>
      {selected?.state === "draft" && (
        <>
          <h3>Upload Release Files</h3>
          <p className="small muted">
            5 GB Total per Downloadable Release · 500 MB Extracted per Browser
            Build
          </p>
          <div className="form-grid" onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={event => { if (event.dataTransfer.files.length) { event.preventDefault(); const files = Array.from(event.dataTransfer.files); setUpload(files[0]); setExtraUploads(files.slice(1)); } }}>
            <Field label="File" required>
              <input
                type="file"
                multiple
                onChange={(e) => { const files = Array.from(e.target.files || []); setUpload(files[0]); setExtraUploads(files.slice(1)); }}
              />
            </Field>
            <Field label="Platform">
              <input
                value={platform}
                maxLength={60}
                onChange={(e) => setPlatform(e.target.value)}
              />
            </Field>
            <Field label="File Purpose">
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as typeof purpose)}
              >
                <option value="full">Full Product Download</option>
                <option value="browser">Full Browser Build · ZIP</option>
                <option value="demo">Optional Demo</option>
              </select>
            </Field>
          </div>
          <button
            className="button subtle"
            disabled={task.pending || !upload || !detail.uploadAvailable}
            onClick={() =>
              void task.run(async () => {
                if (!upload) return;
                await Promise.all([upload, ...extraUploads].map(file => market.upload(
                  product.id,
                  selected.id,
                  file,
                  platform,
                  purpose,
                  setProgress,
                )));
                setUpload(undefined);
                setExtraUploads([]);
                await details.refresh();
                await onSaved();
              })
            }
          >
            Upload Files
          </button>
          {progress !== undefined && (
            <div role="status">
              <progress max={100} value={progress} />
              <span>{progress}% Uploaded</span>
            </div>
          )}
          {!detail.scannerAvailable && (
            <p className="info-box">
              Uploads remain quarantined while the malware scanner is
              unavailable. Unvalidated files cannot be published or delivered.
            </p>
          )}
          {files.map((file) => (
            <article className="market-file" key={file.id}>
              <div className="section-heading">
                <h4>{file.name}</h4>
                <Badge>{marketLabel(file.state)}</Badge>
              </div>
              <p>
                {marketFileSize(file.size)} · {file.platform} ·{" "}
                {file.purpose === "demo"
                  ? "Demo"
                  : file.purpose === "browser"
                    ? "Browser Build"
                    : "Full Product"}
              </p>
              {file.scan.reason && (
                <p className="error-box">{file.scan.reason}</p>
              )}
              {file.state === "clean" && (
                <button className="text-link" onClick={() => setPreview(file)}>
                  Preview Validated File
                </button>
              )}
              <button
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    const r = await market.saveRelease(
                      product.id,
                      {
                        version: selected.version,
                        revision: selected.revision ?? 0,
                        majorVersion: selected.majorVersion,
                        changelog: selected.changelog,
                        availableAt: selected.availableAt,
                        files: selected.files.filter((id) => id !== file.id),
                        demoFiles: selected.demoFiles.filter(
                          (id) => id !== file.id,
                        ),
                      },
                      selected.id,
                    );
                    await market.removeFile(file.id);
                    setRelease(r);
                    await onSaved();
                  })
                }
              >
                Remove from Draft
              </button>
            </article>
          ))}
          <div className="actions">
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() => void task.run(() => onSaved())}
            >
              Refresh Validation
            </button>
            <button
              className="button"
              disabled={task.pending || !selected.files.length}
              onClick={() =>
                setConfirm({
                  id: selected.id,
                  scheduled:
                    !!selected.availableAt &&
                    Date.parse(selected.availableAt) > Date.now(),
                })
              }
            >
              {selected.availableAt &&
              Date.parse(selected.availableAt) > Date.now()
                ? "Schedule Release"
                : "Publish Full Release"}
            </button>
          </div>
        </>
      )}
      {selected && detail.pages?.files && <PageNavigation {...detail.pages.files} pending={details.loading} onPage={value => { setList("files"); setFilePage(value); }} label="Release File Pages" />}
      <ErrorBox error={task.error} />
      {confirm && (
        <Confirm
          title={
            confirm.scheduled
              ? "Schedule This Release?"
              : "Publish This Full Release?"
          }
          body={
            product.releaseState === "preorder"
              ? "This must fulfil the promised product. Publishing the full release begins eligible preorder charging; demos and placeholders cannot fulfil commitments."
              : "Validated files become available to eligible buyers under their purchased update policy."
          }
          confirmLabel={
            confirm.scheduled ? "Schedule Release" : "Publish Full Release"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={async () => {
            await market.publishRelease(confirm.id, confirm.scheduled);
            await onSaved();
          }}
        />
      )}
      {preview && (
        <MarketAccess
          file={preview}
          kind={preview.purpose === "browser" ? "play" : "download"}
          paid={false}
          preview
          onClose={() => setPreview(undefined)}
        />
      )}
    </section>
  );
}
