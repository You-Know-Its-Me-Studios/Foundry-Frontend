import { Storefront } from "@phosphor-icons/react";
import { useEffectEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { useIdentitySync } from "../app/identity";
import { usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { marketLabel } from "../components/MarketplaceUI";
import { PageNavigation } from "../components/PageNavigation";
import { SellingRequirements } from "../components/SellingRequirements";
import { StorePayouts } from "../components/StorePayouts";
import { Badge, Empty, ErrorBox, Field, MediaImage, PageHead } from "../components/ui";
import { marketplaceServices as market } from "../services/marketplace";
import {
  StoreBilling,
  StoreDiscounts,
  StoreProducts,
  StoreTeam,
  StoreTransactions
} from "./MarketplaceStoreManagement";
import { StorefrontForm } from "./SellerSetup";
import { StartSelling } from "./StartSelling";
export function MarketplaceStudio() {
  const identitySync = useIdentitySync();
  const person = usePerson()!,
    [params, setParams] = useSearchParams(),
    state = useExpansion(
      `market-studio:${person.id}:${params.get("storePage") || 1}:${params.get("store") || ""}`,
      () =>
        market.account({
          page: Math.max(1, Number(params.get("storePage")) || 1),
          targetId: params.get("store") || undefined
        })
    ),
    task = useTask();
  const returnedOrder = params.get("order");
  const reconcileOrder = useEffectEvent((order: string) => {
    void task.run(async () => {
      await market.reconcile(order);
      await state.refresh();
    });
  });
  useEffect(() => {
    if (returnedOrder) reconcileOrder(returnedOrder);
  }, [returnedOrder]);
  const creating = params.get("create") === "true" && !state.data?.storeSummary?.owned;
  const selected = creating
      ? undefined
      : state.data?.selectedStore ||
        state.data?.stores.find(s => s.id === params.get("store")) ||
        state.data?.stores[0],
    tab = params.get("tab") || (selected ? "products" : "setup");
  const select = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next);
  };
  if (
    state.data &&
    !state.data.stores.length &&
    !state.data.selectedStore &&
    params.get("create") !== "true"
  )
    return <StartSelling />;
  return (
    <div className="commerce-studio-page">
      <PageHead
        variant="operational"
        title={
          !state.data
            ? "Storefront"
            : selected?.permission === "visitor"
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
            {selected?.permission === "manager" && !state.data?.storeSummary?.owned && (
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
          <button className="text-link" onClick={() => void identitySync.retry()}>
            Retry Status Update
          </button>
        </p>
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            {state.data.demo && (
              <p className="demo-note">Demo Storefront · Simulated Identity and Payments</p>
            )}
            {selected && selected.permission !== "visitor" && (
              <header className="commerce-store-identity">
                <div className="commerce-store-mark">
                  {selected.brandingMediaId ? (
                    <MediaImage
                      mediaId={selected.brandingMediaId}
                      alt={`${selected.name} branding`}
                    />
                  ) : selected.brandingUrl ? (
                    <img src={selected.brandingUrl} alt={`${selected.name} branding`} />
                  ) : (
                    <Storefront size={38} />
                  )}
                </div>
                <div>
                  <h2>
                    {selected.name}{" "}
                    <span className="muted">
                      · {selected.permission === "owner" ? "Owner" : "Manager"}
                    </span>
                    {selected.demo && <Badge>Demo</Badge>}
                  </h2>
                  {selected.visibility === "private" && (
                    <p>Draft Storefront · Complete setup before publishing.</p>
                  )}
                </div>
                <Link className="button subtle" to={`/stores/${selected.handle}`}>
                  {selected.visibility === "private"
                    ? "Preview Storefront"
                    : "View Public Storefront"}
                </Link>
              </header>
            )}
            {selected?.visibility === "private" && selected.permission === "owner" && (
              <section className="panel">
                <h2>Complete Your Seller Setup</h2>
                <p>
                  Add your public storefront and support details before publishing. Identity,
                  seller agreement and payment setup are required only for paid products.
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
                <select value={selected?.id || ""} onChange={e => select("store", e.target.value)}>
                  {[
                    ...new Map(
                      [
                        ...(state.data.selectedStore ? [state.data.selectedStore] : []),
                        ...state.data.stores
                      ].map(store => [store.id, store])
                    ).values()
                  ].map(s => (
                    <option value={s.id} key={s.id}>
                      {s.name} · {marketLabel(s.permission)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {state.data.pages?.stores && (
              <PageNavigation
                {...state.data.pages.stores}
                pending={state.loading}
                onPage={value => select("storePage", String(value))}
                label="Storefront Choices"
              />
            )}
            {selected && selected.permission !== "visitor" && (
              <nav className="tab-bar" aria-label="Storefront Management">
                {["setup", "products", "team", "billing", "payouts", "discounts", "transactions"]
                  .filter(
                    t =>
                      !["billing", "setup", "payouts"].includes(t) ||
                      selected.permission === "owner"
                  )
                  .map(t => (
                    <button
                      key={t}
                      className={tab === t ? "active" : ""}
                      aria-pressed={tab === t}
                      onClick={() => select("tab", t)}
                    >
                      {
                        {
                          setup: "Setup",
                          products: "Products",
                          team: "Team",
                          billing: "Payments & Plan",
                          payouts: "Payouts",
                          discounts: "Discounts & Scheduled Sales",
                          transactions: "Orders & Transactions"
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
                    store={selected?.permission === "owner" ? selected : undefined}
                    canCreate={!state.data.storeSummary?.owned}
                    onSaved={async id => {
                      await state.refresh();
                      setParams(p => {
                        const q = new URLSearchParams(p);
                        q.delete("create");
                        q.set("store", id);
                        return q;
                      });
                    }}
                  />
                )}
                {selected?.permission === "owner" && <PaidSelling />}
              </>
            )}
            {selected?.permission === "manager" && ["setup", "billing"].includes(tab) && (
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
            {selected && selected.permission !== "visitor" && tab === "products" && (
              <StoreProducts store={selected} />
            )}{" "}
            {selected && selected.permission !== "visitor" && tab === "team" && (
              <StoreTeam store={selected} onSaved={() => state.refresh()} />
            )}{" "}
            {selected && tab === "billing" && selected.permission === "owner" && (
              <StoreBilling store={selected} />
            )}{" "}
            {selected && tab === "payouts" && selected.permission === "owner" && (
              <StorePayouts key={selected.id} storeId={selected.id} />
            )}
            {selected && selected.permission !== "visitor" && tab === "discounts" && (
              <StoreDiscounts store={selected} />
            )}{" "}
            {selected && selected.permission !== "visitor" && tab === "transactions" && (
              <StoreTransactions store={selected} />
            )}{" "}
            {state.data.stores
              .filter(s => s.permission === "visitor")
              .map(s => (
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
    </div>
  );
}
/** Free products need nothing more. This opens the same workflow a paid publish would. */
function PaidSelling() {
  const [open, setOpen] = useState(false);
  return (
    <section className="panel market-form">
      <h2>Paid Selling</h2>
      <p>
        Before your first paid product: accept the Marketplace Seller Agreement, verify your
        identity if needed, and set up payments. You can save drafts and publish genuinely free
        products without these paid-selling steps.
      </p>
      <button type="button" className="button subtle" onClick={() => setOpen(true)}>
        Review Selling Requirements
      </button>
      <Link className="text-link" to="/workspace/commercial-onboarding?capabilities=commercial,marketplace&returnTo=%2Fworkspace%2Fstorefront">
        Set Up Commercial Access and Paid Selling Together
      </Link>
      {open && (
        <SellingRequirements
          scope="marketplace"
          close={() => setOpen(false)}
          resume={async () => undefined}
        />
      )}
    </section>
  );
}
