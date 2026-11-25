import { useEffect, useRef, useState } from "react";
import { trackEvent } from "../app/siteActivity";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { MagnifyingGlass, ShoppingCart, X } from "@phosphor-icons/react";
import { useRelatedData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { usePerson, useWorkspaceSummary } from "../app/state";
import { PageFrame } from "../components/PageFrame";
import {
  BrowseChoices as MultiSelect,
  BrowseFilterSection
} from "../components/browse/BrowseFilters";
import {
  BrowseHeader,
  BrowseLayout,
  BrowseToolbar,
  BrowseFilterToggle
} from "../components/browse/BrowseLayout";
import { ActiveFilters } from "../components/LiveControls";
import { Field, Empty } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { MarketCard, MarketWishlistButton, marketLabel } from "../components/MarketplaceUI";
import { marketplaceServices as market } from "../services/marketplace";
import {
  CODING_AGENTS,
  CODING_ASSISTANT_CATEGORY,
  MARKET_CATEGORIES,
  WINDOWS_VERSIONS
} from "../domain/marketplace";
import { marketSearchFilters, marketSearchResource } from "../app/pageResources";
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
  // Active filters, as on Projects and People: search, sort and paging are not filters.
  const filterCount = [...params.keys()].filter(key => !["q", "sort", "page"].includes(key) && params.get(key)).length;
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
  // Agent and Windows filters only apply to Coding Assistant Tools; they stay visible while set.
  const codingFilters =
    get("categories").includes(CODING_ASSISTANT_CATEGORY) ||
    !!get("agents").length ||
    !!get("windows").length;
  const cartCount = cart.data?.items.length || 0;
  const page = (n: number) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    setParams(next);
  };
  return (
    <PageFrame className="browse-page commerce-marketplace-page">
      <BrowseHeader
        title="Marketplace"
        body="Games, tools and creative assets delivered through Foundry."
        actions={
          <>
            <Link
              className="button subtle"
              to={!!workspace?.managedStoreCount ? "/workspace/storefront" : "/marketplace/sell"}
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
              {cartCount > 0 && <span className="badge">{cartCount}</span>}
            </Link>
          </>
        }
      />
      <BrowseLayout
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={
          <>
            <div className="browse-filter-heading">
              <h2>Filters {filterCount > 0 && <span>{filterCount}</span>}</h2>
              <button
                className="text-link small"
                onClick={() => setParams({}, { preventScrollReset: true })}
              >
                Reset All
              </button>
            </div>
            <MultiSelect
              label="Categories"
              searchable
              options={MARKET_CATEGORIES.map(c => ({ ...c }))}
              value={get("categories")}
              onChange={v => set("categories", v)}
            />
            <MultiSelect
              label="Price"
              options={["free", "fixed", "pay-what-you-want"].map(value => ({
                value,
                label: marketLabel(value)
              }))}
              value={get("pricing")}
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
            <Field label="Platform / Compatibility">
              <input
                value={params.get("platforms") || ""}
                placeholder="Windows, macOS, Browser"
                onChange={e => set("platforms", e.target.value)}
              />
            </Field>
            <Field label="Minimum Rating">
              <select value={params.get("rating") || ""} onChange={e => set("rating", e.target.value)}>
                <option value="">Any Rating</option>
                {[5, 4, 3, 2, 1].map(stars => (
                  <option key={stars} value={stars}>
                    {stars === 5 ? "5 Stars" : `${stars} Stars & Up`}
                  </option>
                ))}
              </select>
            </Field>
            {codingFilters && (
              <BrowseFilterSection
                label="Coding Assistant Tools"
                count={get("agents").length + get("windows").length}
              >
                <MultiSelect
                  label="Coding Agent"
                  options={CODING_AGENTS.map(agent => ({ ...agent }))}
                  value={get("agents")}
                  onChange={v => set("agents", v)}
                />
                <MultiSelect
                  label="Windows"
                  options={WINDOWS_VERSIONS.map(version => ({ ...version }))}
                  value={get("windows")}
                  onChange={v => set("windows", v)}
                />
              </BrowseFilterSection>
            )}
            <BrowseFilterSection
              label="Price Range"
              count={[params.get("min"), params.get("max")].filter(Boolean).length}
              open={false}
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
              <Field label="Platform / Compatibility">
                <input
                  value={params.get("platforms") || ""}
                  placeholder="Windows, macOS, Browser"
                  onChange={e => set("platforms", e.target.value)}
                />
              </Field>
            </BrowseFilterSection>
          </>
        }
      >
        <BrowseToolbar>
          <label className="browse-search">
            <MagnifyingGlass size={21} aria-hidden="true" />
            <span className="sr-only">Search Marketplace</span>
            <input
              value={params.get("q") || ""}
              placeholder="Products, Platforms or Compatibility"
              onChange={e => set("q", e.target.value)}
            />
            {params.get("q") && (
              <button
                type="button"
                className="icon-button"
                aria-label="Clear Search"
                onClick={() => set("q", "")}
              >
                <X size={17} />
              </button>
            )}
          </label>
          <BrowseFilterToggle
            open={filtersOpen}
            onClick={() => setFiltersOpen(true)}
            count={activeCount}
          />{" "}
          <label className="browse-sort">
            <span>Sort By</span>
            <select value={filters.sort} onChange={e => set("sort", e.target.value)}>
              <option value="recent">Newest Releases</option>
              <option value="title">Title</option>
              <option value="price-low">Price: Low to High</option>
              <option value="rating">Highest Rated</option>
            </select>
          </label>
          {state.data && (
            <p className="browse-result-count" role="status">
              {state.data.total} Product{state.data.total === 1 ? "" : "s"}
            </p>
          )}
        </BrowseToolbar>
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
            windows: "Windows"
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
                title={params.size ? "No Matching Products" : "No Products Published Yet"}
                body={
                  params.size
                    ? "Try fewer filters or another search."
                    : "Published games, tools and assets will appear here."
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
                    <Link className="button subtle" to="/learning">
                      Explore Resources
                    </Link>
                  )
                }
              />
            ) : (
              <div className="browse-grid">
                {state.data?.items.map((p, index) => (
                  <MarketCard
                    variant="gallery"
                    key={p.id}
                    product={p}
                    priority={index < 2}
                    action={
                      <MarketWishlistButton
                        product={p}
                        saved={!!state.data?.wishlistedIds?.includes(p.id)}
                        onSaved={state.refresh}
                      />
                    }
                    creator={creators.data?.profiles.find(profile => profile.id === p.ownerId)}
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
