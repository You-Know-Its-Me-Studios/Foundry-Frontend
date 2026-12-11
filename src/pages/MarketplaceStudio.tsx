import { useEffectEvent, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { useIdentitySync } from "../app/identity";
import { usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { marketLabel } from "../components/MarketplaceUI";
import { PageNavigation } from "../components/PageNavigation";
import { SellingRequirements } from "../components/SellingRequirements";
import { tool } from "../components/MembershipTools";
import { Badge, ErrorBox, Field, MediaImage, PageHead } from "../components/ui";
import { LoadingIcon, PublishingOverlay } from "../components/loading/Loaders";
import { storeInitials, type PublicMarketStore } from "../domain/marketplace";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import "./foundry-creator.css";
import { glintUrl } from "../domain/origins";
import { marketplaceServices as market } from "../services/marketplace";
import {
  StoreBilling,
  StoreDiscounts,
  StoreProducts,
  StoreTeam,
  StoreTransactions
} from "./MarketplaceStoreManagement";
import {
  STOREFRONT_SETTINGS_FORM,
  StorefrontForm,
  storefrontReadiness,
  type StorefrontFormControl
} from "./SellerSetup";
import { CourseCatalog } from "../courses/CourseCatalog";
import { StartSelling } from "./StartSelling";
import { CreatorResourcesSection } from "./WorkHub";

type StudioTab = "products" | "courses" | "resources" | "orders" | "promotions" | "settings";
type SettingsSection = "branding" | "support" | "payouts" | "team";
const TABS: [StudioTab, string][] = [
  ["products", "Products"],
  ["courses", "Courses"],
  ["resources", "Resources"],
  ["orders", "Orders"],
  ["promotions", "Promotions"],
  ["settings", "Store Settings"]
];
const SECTIONS: [SettingsSection, string][] = [
  ["branding", "Branding & Profile"],
  ["support", "Support & Disclosures"],
  ["payouts", "Payouts & Legal"],
  ["team", "Team"]
];
/** Links from before the four-tab layout open the matching tab and settings section. */
const LEGACY_TABS: Record<string, [StudioTab, SettingsSection?]> = {
  setup: ["settings", "branding"],
  billing: ["settings", "payouts"],
  team: ["settings", "team"],
  discounts: ["promotions"],
  transactions: ["orders"]
};

/** The owner's storefront delete, on the Settings tab. The server refuses when anything has sold. */
function DeleteStorefront({ store, onDeleted }: { store: PublicMarketStore; onDeleted: () => Promise<unknown> }) {
  const task = useTask();
  const [confirming, setConfirming] = useState(false);
  return (
    <section className="panel store-delete">
      <div className="store-delete-row">
        <div>
          <h2>Delete Storefront</h2>
          <p className="muted">
            Permanently deletes this storefront along with all its products and Glint games. If
            anyone has bought or claimed an item, this storefront can't be deleted; delist its
            products instead.
          </p>
          <a className="text-link" href={glintUrl("/studio")} target="_blank" rel="noopener noreferrer">
            Review your games in Glint Studio
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <div className="actions">
          {confirming ? (
            <>
              <button
                type="button"
                className="button danger small store-delete-confirm"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await market.deleteStore(store.id);
                    await onDeleted();
                  })
                }
              >
                Delete {store.name} for Good
              </button>
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending}
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="button danger small store-delete-confirm"
              onClick={() => setConfirming(true)}
            >
              Delete Storefront
            </button>
          )}
        </div>
      </div>
      <ErrorBox error={task.error} />
    </section>
  );
}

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
    task = useTask(),
    publishing = useTask();
  const settingsForm = useRef<StorefrontFormControl | null>(null);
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
  const legacy = LEGACY_TABS[params.get("tab") || ""];
  useEffect(() => {
    if (!legacy) return;
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        next.set("tab", legacy[0]);
        if (legacy[1]) next.set("section", legacy[1]);
        return next;
      },
      { replace: true }
    );
  }, [legacy, setParams]);
  const creating = params.get("create") === "true" && !state.data?.storeSummary?.owned;
  const selected = creating
    ? undefined
    : state.data?.selectedStore ||
      state.data?.stores.find(s => s.id === params.get("store")) ||
      state.data?.stores[0];
  const owner = selected?.permission === "owner";
  const requested = (legacy?.[0] || params.get("tab")) as StudioTab;
  const tab: StudioTab = TABS.some(([key]) => key === requested) ? requested : "products";
  const storeTabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = storeTabsRef.current;
    const active = strip?.querySelector<HTMLElement>("button.active");
    if (!strip || !active) return;
    // Scroll only the horizontal tab strip; avoid vertical scrollIntoView clipping header actions on mobile.
    const bounds = strip.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < bounds.left) strip.scrollLeft += item.left - bounds.left;
    else if (item.right > bounds.right) strip.scrollLeft += item.right - bounds.right;
  }, [tab, selected?.id]);
  // Managers work on products, orders, promotions and the team; the rest is the owner's.
  const sections = SECTIONS.filter(([key]) => owner || key === "team");
  const requestedSection = (legacy?.[1] || params.get("section")) as SettingsSection;
  const section = sections.some(([key]) => key === requestedSection)
    ? requestedSection
    : sections[0][0];
  const open = (next: StudioTab, nextSection?: SettingsSection, focus?: string) =>
    setParams(previous => {
      const query = new URLSearchParams(previous);
      query.set("tab", next);
      query.delete("section");
      query.delete("focus");
      if (nextSection) query.set("section", nextSection);
      if (focus) query.set("focus", focus);
      return query;
    });
  const publish = () =>
    void publishing.run(async () => {
      if (!selected) return;
      await settingsForm.current?.saveIfDirty();
      await market.publishStore(selected.id);
      await state.refresh();
    }, "Storefront Published");
  const managing = !!selected && selected.permission !== "visitor";
  const visibleTabs = managing
    ? TABS
    : TABS.filter(([key]) => key === "products" || key === "courses" || key === "resources");
  const activeTab: StudioTab = visibleTabs.some(([key]) => key === tab) ? tab : "products";
  const showStartSelling = Boolean(
    state.data &&
      !state.data.stores.length &&
      !state.data.selectedStore &&
      !creating &&
      activeTab === "products"
  );
  return (
    <div className="commerce-studio-page">
      <PageHead
        variant="operational"
        title={
          !state.data
            ? "My Store"
            : selected?.permission === "visitor" && activeTab === "products"
              ? "Storefront Invitations"
              : creating && activeTab === "products"
                ? "Create a Storefront"
                : "My Store"
        }
        actions={
          <>
            <Link className="text-link commerce-quiet-link" to="/marketplace">
              Browse Marketplace
            </Link>
            <a
              className="text-link commerce-quiet-link"
              href={glintUrl("/studio")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Glint Studio <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            {selected?.permission === "manager" && !state.data?.storeSummary?.owned && (
              <Link className="text-link" to="/marketplace/sell">
                Start Your Own Storefront
              </Link>
            )}
            {managing && owner && activeTab === "settings" && (
              <div className="store-settings-actions">
                <span className="small muted">
                  {selected.visibility === "private" ? "Draft Storefront" : "Live Storefront"}
                </span>
                {selected.visibility === "private" ? (
                  <button
                    className="button subtle"
                    type="submit"
                    form={STOREFRONT_SETTINGS_FORM}
                    disabled={publishing.pending}
                  >
                    Save Draft
                  </button>
                ) : (
                  <button className="button" type="submit" form={STOREFRONT_SETTINGS_FORM}>
                    Save Changes
                  </button>
                )}
              </div>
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
      <StoreInlineBasicStats />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            {managing && <StoreHeader store={selected} />}
            {managing && owner && selected.visibility === "private" && (
              <DraftReadiness
                store={selected}
                pending={publishing.pending}
                error={publishing.error}
                publish={publish}
                openField={(nextSection, field) => open("settings", nextSection, field)}
              />
            )}
            {(state.data.pages?.stores?.total || state.data.stores.length) > 1 && (
              <Field label="Manage Storefront">
                <select
                  value={selected?.id || ""}
                  onChange={e =>
                    setParams(previous => {
                      const query = new URLSearchParams(previous);
                      query.set("store", e.target.value);
                      return query;
                    })
                  }
                >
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
                onPage={value =>
                  setParams(previous => {
                    const query = new URLSearchParams(previous);
                    query.set("storePage", String(value));
                    return query;
                  })
                }
                label="Storefront Choices"
              />
            )}
            <nav ref={storeTabsRef} className="tab-bar" aria-label="My Store">
              {visibleTabs.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={activeTab === key ? "active" : ""}
                  aria-current={activeTab === key ? "page" : undefined}
                  onClick={() => open(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
            {showStartSelling && <StartSelling />}
            {!selected && creating && activeTab === "products" && (
              <StorefrontForm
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
            {managing && activeTab === "products" && <StoreProducts store={selected} />}
            {activeTab === "courses" && <CourseCatalog mine embedded />}
            {activeTab === "resources" && <CreatorResourcesSection />}
            {managing && activeTab === "orders" && <StoreTransactions store={selected} />}
            {managing && activeTab === "promotions" && <StoreDiscounts store={selected} />}
            {managing && activeTab === "settings" && (
              <div className="store-settings">
                <nav className="commerce-filter-pills" aria-label="Store Settings">
                  {sections.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={section === key ? "active" : ""}
                      aria-current={section === key ? "page" : undefined}
                      onClick={() => open("settings", key)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                {owner && section === "payouts" && <PaidSelling />}
                {owner && (
                  <StorefrontForm
                    store={selected}
                    canCreate={false}
                    section={section}
                    focusField={params.get("focus") || undefined}
                    controller={settingsForm}
                    onSaved={async () => {
                      await state.refresh();
                    }}
                  />
                )}
                {owner && section === "payouts" && <StoreBilling store={selected} />}
                {section === "team" && (
                  <StoreTeam store={selected} onSaved={() => state.refresh()} />
                )}
                {owner && (
                  <DeleteStorefront
                    store={selected}
                    onDeleted={async () => {
                      // A store chosen in the address would be read again and is gone, so the
                      // address drops it (which loads fresh data); otherwise the list refreshes.
                      if (params.get("store"))
                        setParams(
                          previous => {
                            const next = new URLSearchParams(previous);
                            for (const key of ["store", "tab", "section"]) next.delete(key);
                            return next;
                          },
                          { replace: true }
                        );
                      else await state.refresh();
                    }}
                  />
                )}
              </div>
            )}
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
      <PublishingOverlay active={publishing.pending} label="Publishing storefront…" />
    </div>
  );
}
/** The store's square logo (or initials), name, status, address and main actions. */
function StoreHeader({ store }: { store: PublicMarketStore }) {
  const draft = store.visibility === "private";
  return (
    <header className="commerce-store-identity">
      <div className="commerce-store-mark">
        {store.logoMediaId ? (
          <MediaImage mediaId={store.logoMediaId} alt={`${store.name} logo`} />
        ) : (
          <span className="store-monogram" aria-hidden="true">
            {storeInitials(store.name)}
          </span>
        )}
      </div>
      <div className="studio-store-title">
        <h2>
          {store.name}
          <Badge tone={draft ? "neutral" : "commerce-published"}>{draft ? "Draft" : "Live"}</Badge>
          {store.permission === "manager" && <span className="muted">· Manager</span>}
          {store.demo && <Badge>Sample</Badge>}
        </h2>
        <p className="store-handle">/stores/{store.handle}</p>
        {store.description && <p className="studio-store-description">{store.description}</p>}
      </div>
      <div className="actions">
        <Link className="button subtle" to={`/stores/${store.handle}`}>
          {draft ? "Preview Storefront" : "View Public Storefront"}
        </Link>
      </div>
    </header>
  );
}
/** Shown to the owner until the storefront is published. Each missing requirement opens
 * the setting that completes it; publishing saves pending settings first. */
function DraftReadiness({
  store,
  pending,
  error,
  publish,
  openField
}: {
  store: PublicMarketStore;
  pending: boolean;
  error?: Error;
  publish: () => void;
  openField: (section: "branding" | "support", field: string) => void;
}) {
  const items = storefrontReadiness(store);
  return (
    <section className="store-readiness" aria-labelledby="store-readiness-title">
      <div className="store-readiness-copy">
        <h2 id="store-readiness-title">Publish Your Storefront</h2>
        <p className="small muted">
          Complete these to go live. Paid products also need Payouts & Legal.
        </p>
      </div>
      <ul className="store-readiness-pills">
        {items.map(item => (
          <li key={item.field}>
            <button
              type="button"
              data-complete={item.complete}
              onClick={() => openField(item.section, item.field)}
            >
              <span aria-hidden="true">{item.complete ? "✓" : "○"}</span> {item.label}
              <span className="sr-only">{item.complete ? ", complete" : ", not complete"}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="store-readiness-action">
        <button className="button" type="button" disabled={pending} onClick={publish}>
          {pending ? (
            <>
              <LoadingIcon size={16} />
              Publishing…
            </>
          ) : (
            "Save & Publish Storefront"
          )}
        </button>
        <ErrorBox error={error} variant="inline" />
      </div>
    </section>
  );
}
/** Free basic inline stats strip shown directly in My Store for every creator. */
function StoreInlineBasicStats() {
  const stats = useExpansion("store-inline-basic-summary", () =>
    tool<{
      totals: {
        storefrontViews: number;
        productViews: number;
        courseViews: number;
        downloads: number;
        followers: number;
      };
    }>("/basic-summary")
  );
  const t = stats.data?.totals;
  if (!t) return null;
  return (
    <section
      className="panel"
      aria-label="Store basic stats"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px 20px",
        padding: "12px 16px",
        marginBottom: 16
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px", fontSize: 13.5 }}>
        <span>
          <strong>{(t.storefrontViews + t.productViews + t.courseViews).toLocaleString()}</strong>{" "}
          <span className="muted">Store &amp; course views</span>
        </span>
        <span>
          <strong>{t.downloads.toLocaleString()}</strong>{" "}
          <span className="muted">Downloads</span>
        </span>
        <span>
          <strong>{t.followers.toLocaleString()}</strong>{" "}
          <span className="muted">Followers</span>
        </span>
      </div>
      <Link className="text-link small" to="/workspace/analytics">
        366-Day Trends &amp; Tax CSVs <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

/** Free products need nothing more. This opens the unified payout workflow a paid publish would. */
function PaidSelling() {
  const [open, setOpen] = useState(false);
  return (
    <section className="panel market-form">
      <h2>Unified Creator Payouts</h2>
      <p>
        Accept the Creator Payout Agreement, complete free Didit identity verification, and connect
        one Stripe Connect account for Marketplace, Courses, Glint, and Testing. Drafts and free
        products skip this step.
      </p>
      <button type="button" className="button subtle" onClick={() => setOpen(true)}>
        Review Selling Requirements
      </button>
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
