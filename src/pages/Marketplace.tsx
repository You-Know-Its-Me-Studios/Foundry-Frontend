import { useEffect, useRef, useState } from "react";
import { trackEvent } from "../app/siteActivity";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  Books,
  MagnifyingGlass,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  X
} from "@/components/icons";
import { useRelatedData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { usePerson, useWorkspaceSummary } from "../app/state";
import { PageFrame } from "../components/PageFrame";
import {
  BrowseChoices as MultiSelect,
  BrowseFilterSection
} from "../components/browse/BrowseFilters";
import { BrowseCreatorPrompt, FEW_RESULTS } from "../components/browse/BrowseLayout";
import { ActiveFilters } from "../components/LiveControls";
import { Field, Empty } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { marketLabel } from "../components/MarketplaceUI";
import { MarketplaceDirectory } from "../components/MarketplaceDirectory";
import { PageNavigation } from "../components/PageNavigation";
import { marketplaceServices as market } from "../services/marketplace";
import {
  CODING_AGENTS,
  CODING_ASSISTANT_CATEGORY,
  MARKET_CATEGORIES,
  WINDOWS_VERSIONS,
  type MarketCategory
} from "../domain/marketplace";
import { marketSearchFilters, marketSearchResource } from "../app/pageResources";
import { authenticationPath } from "../domain/application";
import "../foundry-commerce.css";

type CategoryTab = {
  id: string;
  label: string;
  category?: MarketCategory;
  pricing?: "free";
};

const CATEGORY_TABS: readonly CategoryTab[] = [
  { id: "all", label: "All" },
  { id: "tools-utilities", label: "Tools", category: "tools-utilities" },
  { id: "game-assets", label: "Assets", category: "game-assets" },
  { id: "small-games", label: "Games", category: "small-games" },
  { id: CODING_ASSISTANT_CATEGORY, label: "Agents & MCPs", category: CODING_ASSISTANT_CATEGORY },
  { id: "templates-starters", label: "Templates", category: "templates-starters" },
  { id: "audio", label: "Audio", category: "audio" },
  { id: "free", label: "Free", pricing: "free" }
];

function MarketplaceCreatorPrompt() {
  const person = usePerson(),
    { workspace, workspaceLoading } = useWorkspaceSummary();
  if (person && (workspaceLoading || !workspace)) return null;
  const ownsStore = !!workspace?.ownedStoreCount;
  return (
    <BrowseCreatorPrompt
      title="List your tools or assets"
      body="Free to list. Package X-Ray inspects uploaded files, and paid sales pay out through Stripe."
      action={
        <Link
          className="button subtle small"
          to={ownsStore ? "/workspace/marketplace/products/new" : "/marketplace/sell"}
        >
          {ownsStore ? "List a Product" : "Sell on Foundry"}
        </Link>
      }
    />
  );
}

export function Marketplace() {
  const { workspace } = useWorkspaceSummary(),
    person = usePerson();
  const cart = useExpansion(`market-cart-summary:${person?.id}`, () => market.cart(), {
    enabled: !!person
  });
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const get = (key: string) => params.get(key)?.split(",").filter(Boolean) || [];
  const set = (key: string, value: string | string[]) => {
    const next = new URLSearchParams(params),
      text = Array.isArray(value) ? value.join(",") : value;
    if (text) next.set(key, text);
    else next.delete(key);
    next.delete("page");
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const selectCategoryTab = (tab: CategoryTab) => {
    const next = new URLSearchParams(params);
    next.delete("categories");
    next.delete("pricing");
    next.delete("page");
    if (tab.category) next.set("categories", tab.category);
    if (tab.pricing) next.set("pricing", tab.pricing);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const activeCategories = get("categories");
  const activePricing = get("pricing");
  const isTabActive = (tab: CategoryTab) => {
    if (tab.id === "all") return activeCategories.length === 0 && activePricing.length === 0;
    if (tab.category)
      return (
        activeCategories.length === 1 &&
        activeCategories[0] === tab.category &&
        activePricing.length === 0
      );
    if (tab.pricing)
      return (
        activePricing.length === 1 &&
        activePricing[0] === tab.pricing &&
        activeCategories.length === 0
      );
    return false;
  };

  const filterCount = [...params.keys()].filter(
    key => !["q", "sort", "page"].includes(key) && params.get(key)
  ).length;
  const filters = marketSearchFilters(params);
  const search = marketSearchResource(params, person?.id);
  const state = useExpansion(search.key, search.load, search.options);
  const observedSearch = useRef("");
  useEffect(() => {
    if (!params.size) return;
    const key = params.toString();
    if (observedSearch.current === key) return;
    const timer = setTimeout(() => {
      observedSearch.current = key;
      trackEvent("marketplace.searched");
    }, 700);
    return () => clearTimeout(timer);
  }, [params]);
  const creators = useRelatedData({
    profileIds: [...new Set(state.data?.items.map(product => product.ownerId) || [])].join(",")
  });
  const activeCount = [...params]
    .filter(([key]) => !["q", "sort", "page"].includes(key))
    .reduce((count, [, value]) => count + value.split(",").filter(Boolean).length, 0);
  const codingFilters =
    activeCategories.includes(CODING_ASSISTANT_CATEGORY) ||
    !!get("agents").length ||
    !!get("windows").length;
  const cartCount = cart.data?.items.length || 0;
  const creatorPrompt =
    state.data && !state.error && state.data.total < FEW_RESULTS ? <MarketplaceCreatorPrompt /> : null;
  const page = (n: number) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    setParams(next);
  };
  const xrayOnly = params.get("xrayClean") === "1";

  return (
    <PageFrame className="browse-page commerce-marketplace-page">
      <header className="market-compact-header">
        <div className="market-header-copy">
          <p className="market-page-eyebrow">Foundry / Marketplace</p>
          <h1>Marketplace</h1>
          <p>
            Tools, assets, templates, and indie releases. Every package is X-Rayed before download,
            and every listing prints its payout split.
          </p>
        </div>
        <div className="market-header-actions">
          <Link
            className="button subtle small"
            to={workspace?.managedStoreCount ? "/workspace/storefront" : "/marketplace/sell"}
          >
            {workspace?.ownedStoreCount
              ? "Your Storefront"
              : workspace?.managedStoreCount
                ? "Managed Storefronts"
                : "Sell on Foundry"}
          </Link>
          <Link className="button subtle small" to="/workspace/library">
            <Books size={15} aria-hidden="true" />
            Library
          </Link>
          <Link className="button subtle small market-cart-btn" to="/marketplace/cart">
            <ShoppingCart size={15} aria-hidden="true" />
            Cart
            {cartCount > 0 && <span className="market-filter-count">{cartCount}</span>}
          </Link>
        </div>
      </header>

      <div className="market-shell-stack">
        <div className="market-slim-toolbar">
          <div className="market-cat-tabs" role="group" aria-label="Marketplace categories">
            {CATEGORY_TABS.map(tab => {
              const active = isTabActive(tab);
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`market-cat-tab${active ? " is-active" : ""}`}
                  aria-pressed={active}
                  onClick={() => selectCategoryTab(tab)}
                >
                  {tab.label}
                </button>
              );
            })}
            <Link className="market-cat-link" to="/learning/courses">
              Courses
            </Link>
            <Link className="market-cat-link" to="/kits">
              Style Kits
            </Link>
          </div>

          <div className="market-toolbar-controls">
            <label className="market-search-input">
              <MagnifyingGlass size={15} aria-hidden="true" />
              <span className="sr-only">Search Marketplace</span>
              <input
                value={params.get("q") || ""}
                placeholder="Search tools, assets, platforms..."
                onChange={e => set("q", e.target.value)}
              />
              {params.get("q") && (
                <button
                  type="button"
                  className="market-search-clear"
                  aria-label="Clear Search"
                  onClick={() => set("q", "")}
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <button
              type="button"
              className={`market-toggle-pill${xrayOnly ? " is-active" : ""}`}
              aria-pressed={xrayOnly}
              onClick={() => set("xrayClean", xrayOnly ? "" : "1")}
            >
              <ShieldCheck size={14} aria-hidden="true" />
              X-Ray clear only
            </button>

            <div className="browse-filter-heading market-inline-filter-head">
              <button
                type="button"
                className={`market-toggle-pill${filtersOpen || activeCount > 0 ? " is-active" : ""}`}
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen(open => !open)}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                Filters
                {filterCount > 0 && <span className="market-filter-count">{filterCount}</span>}
              </button>
              {filterCount > 0 && (
                <button
                  type="button"
                  className="text-link small"
                  onClick={() => setParams({}, { preventScrollReset: true })}
                >
                  Reset All
                </button>
              )}
            </div>

            <label className="market-sort-select">
              <span className="sr-only">Sort By</span>
              <select
                aria-label="Sort marketplace listings"
                value={filters.sort}
                onChange={e => set("sort", e.target.value)}
              >
                <option value="recent">Newest</option>
                <option value="price-low">Price: Low to High</option>
                <option value="rating">Highest Rated</option>
                <option value="title">Title</option>
              </select>
            </label>

            {state.data && (
              <span className="market-count-readout" role="status">
                {state.data.total} {state.data.total === 1 ? "listing" : "listings"}
              </span>
            )}
          </div>
        </div>

        {filtersOpen && (
          <section className="market-filters-drawer" aria-label="Marketplace filters">
            <div className="market-filters-grid">
              <MultiSelect
                label="Categories"
                searchable
                options={MARKET_CATEGORIES.map(c => ({ ...c }))}
                value={activeCategories}
                onChange={v => set("categories", v)}
              />
              <MultiSelect
                label="Price"
                options={["free", "fixed", "pay-what-you-want"].map(value => ({
                  value,
                  label: marketLabel(value)
                }))}
                value={activePricing}
                onChange={v => set("pricing", v)}
              />
              <MultiSelect
                label="Release State"
                options={["finished", "early-access", "preorder"].map(value => ({
                  value,
                  label: marketLabel(value)
                }))}
                value={get("releases")}
                onChange={v => set("releases", v)}
              />
              <div className="market-filters-col">
                <BrowseFilterSection
                  label="Platform / Compatibility"
                  count={params.get("platforms") ? 1 : 0}
                  open
                >
                  <Field label="Platform / Compatibility" labelHidden>
                    <input
                      value={params.get("platforms") || ""}
                      placeholder="Windows, macOS, Browser"
                      onChange={e => set("platforms", e.target.value)}
                    />
                  </Field>
                </BrowseFilterSection>
                <BrowseFilterSection
                  label="Minimum Rating"
                  count={params.get("rating") ? 1 : 0}
                  open
                >
                  <Field label="Minimum Rating" labelHidden>
                    <select
                      value={params.get("rating") || ""}
                      onChange={e => set("rating", e.target.value)}
                    >
                      <option value="">Any Rating</option>
                      {[5, 4, 3, 2, 1].map(stars => (
                        <option key={stars} value={stars}>
                          {stars === 5 ? "5 Stars" : `${stars} Stars & Up`}
                        </option>
                      ))}
                    </select>
                  </Field>
                </BrowseFilterSection>
                <BrowseFilterSection
                  label="AI Disclosure & X-Ray"
                  count={(params.get("aiFilter") ? 1 : 0) + (xrayOnly ? 1 : 0)}
                  open
                >
                  <Field label="AI disclosure">
                    <select
                      value={params.get("aiFilter") || ""}
                      onChange={e => set("aiFilter", e.target.value)}
                    >
                      <option value="">All Listings</option>
                      <option value="no-ai">No AI Used</option>
                      <option value="no-shipped-generated">No Shipped AI Assets</option>
                      <option value="ai-disclosed">AI Disclosure Listed</option>
                      <option value="includes-ai">Includes AI</option>
                    </select>
                  </Field>
                  <label className="check-row market-filter-check">
                    <input
                      type="checkbox"
                      checked={xrayOnly}
                      onChange={e => set("xrayClean", e.target.checked ? "1" : "")}
                    />
                    <span>X-Ray clear (0 outbound hosts, no obfuscation)</span>
                  </label>
                </BrowseFilterSection>
                <BrowseFilterSection
                  label="Price Range"
                  count={[params.get("min"), params.get("max")].filter(Boolean).length}
                  open={Boolean(params.get("min") || params.get("max"))}
                >
                  <div className="form-grid">
                    <Field label="Minimum Price (USD)">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={params.get("min") || ""}
                        onChange={e => set("min", e.target.value)}
                      />
                    </Field>
                    <Field label="Maximum Price (USD)">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={params.get("max") || ""}
                        onChange={e => set("max", e.target.value)}
                      />
                    </Field>
                  </div>
                </BrowseFilterSection>
                {codingFilters && (
                  <BrowseFilterSection
                    label="Coding Assistant Tools"
                    count={get("agents").length + get("windows").length}
                    open
                  >
                    <MultiSelect
                      label="Coding Agent"
                      options={CODING_AGENTS.map(agent => ({ ...agent }))}
                      value={get("agents")}
                      onChange={v => set("agents", v)}
                    />
                    <MultiSelect
                      label="Windows"
                      sort={false}
                      options={WINDOWS_VERSIONS.map(version => ({ ...version }))}
                      value={get("windows")}
                      onChange={v => set("windows", v)}
                    />
                  </BrowseFilterSection>
                )}
              </div>
            </div>
          </section>
        )}

        <ActiveFilters
          parameterLabels={{
            q: "Search",
            min: "Minimum USD",
            max: "Maximum USD",
            platforms: "Platform",
            pricing: "Price",
            releases: "Release",
            rating: "Minimum Stars",
            agents: "Coding Agent",
            windows: "Windows",
            xrayClean: "X-Ray Clear",
            aiFilter: "AI Policy"
          }}
        />

        <DataState
          loading={state.loading}
          hasData={state.data !== undefined}
          retainContent
          error={state.error}
          retry={() => void state.refresh()}
        >
          {state.data &&
            (!state.data.items.length ? (
              <Empty
                title={params.size ? "No matching listings" : "No listings published yet"}
                body={
                  params.size
                    ? "Remove a filter or try a broader search."
                    : "Published games, tools, and assets appear here."
                }
                action={
                  params.size ? (
                    <button
                      className="button subtle"
                      onClick={() => setParams({}, { preventScrollReset: true })}
                    >
                      Reset Filters
                    </button>
                  ) : (
                    <Link
                      className="button"
                      to={
                        person
                          ? "/workspace/marketplace/products/new"
                          : authenticationPath(
                              "/register",
                              "foundry",
                              "/workspace/marketplace/products/new"
                            )
                      }
                    >
                      Publish a Product
                    </Link>
                  )
                }
              />
            ) : (
              <MarketplaceDirectory
                products={state.data.items}
                creators={creators.data?.profiles || []}
                wishlistedIds={state.data.wishlistedIds || []}
                onSaved={state.refresh}
                after={creatorPrompt}
              />
            ))}
        </DataState>
        {state.data && !state.data.items.length && params.size > 0 && creatorPrompt}
        {state.data && (
          <PageNavigation
            page={state.data.page}
            pageSize={state.data.pageSize}
            total={state.data.total}
            pending={state.loading}
            onPage={page}
            label="Marketplace Pages"
          />
        )}
      </div>
    </PageFrame>
  );
}
