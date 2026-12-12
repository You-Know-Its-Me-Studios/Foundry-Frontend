import { useEffect, useRef, useState } from "react";
import { trackEvent } from "../app/siteActivity";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { MagnifyingGlass, ShoppingCart, SlidersHorizontal, X } from "@/components/icons";
import { useRelatedData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { usePerson, useWorkspaceSummary } from "../app/state";
import { PageFrame } from "../components/PageFrame";
import {
  BrowseChoices as MultiSelect,
  BrowseFilterSection,
  BrowseQuickFilters,
  type QuickFilter
} from "../components/browse/BrowseFilters";
import {
  BrowseCreatorPrompt,
  BrowseHeader,
  BrowseToolbar,
  FEW_RESULTS
} from "../components/browse/BrowseLayout";
import { ActiveFilters } from "../components/LiveControls";
import { PackageXRayBadge } from "../components/BrandMarks";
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

const category = (value: MarketCategory, label: string): QuickFilter => ({
  label,
  params: { categories: value }
});
/** Entry points into the categories builders here ship most; every category stays in Filters. */
const QUICK_FILTERS: QuickFilter[] = [
  { label: "All", params: {} },
  category("tools-utilities", "Tools"),
  category(CODING_ASSISTANT_CATEGORY, "Agents & MCPs"),
  category("small-games", "Games"),
  category("game-assets", "Game Assets"),
  category("templates-starters", "Templates"),
  { label: "Free", params: { pricing: "free" } }
];

/** Invites builders to list a product. Nothing shows for a member until their storefront count is
 * known, so the link goes to the right place. */
function MarketplaceCreatorPrompt() {
  const person = usePerson(),
    { workspace, workspaceLoading } = useWorkspaceSummary();
  if (person && (workspaceLoading || !workspace)) return null;
  const ownsStore = !!workspace?.ownedStoreCount;
  return (
    <BrowseCreatorPrompt
      title="Sell your own tools and assets"
      body="Listing is free. Package X-Ray inspects every download, and paid sales pay out through Stripe."
      action={
        <Link
          className="button subtle"
          to={ownsStore ? "/workspace/marketplace/products/new" : "/marketplace/sell"}
        >
          {ownsStore ? "List a Product" : "Start Selling"}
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
  // Active filters, as on Projects and People: search, sort and paging are not filters.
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
  // Agent and Windows filters only apply to Coding Assistant Tools; they stay visible while set.
  const codingFilters =
    get("categories").includes(CODING_ASSISTANT_CATEGORY) ||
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

  return (
    <PageFrame className="browse-page commerce-marketplace-page">
      <BrowseHeader
        title="Marketplace"
        body="Package X-Ray inspected dev tools, MCPs, games, and assets. Click Inspect on any listing for live X-Ray and creator payout split."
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
            <Link className="market-cart-link" to="/marketplace/cart">
              <ShoppingCart size={18} />
              Cart
              {cartCount > 0 && <span className="badge">{cartCount}</span>}
            </Link>
          </>
        }
      />

      <div className="market-shell-stack">
        <section
          className="market-integrity-strip"
          aria-label="Package X-Ray and AI disclosure"
        >
          <div className="market-integrity-copy">
            <PackageXRayBadge size="large" />
            <p className="small muted">
              Every archive is statically scanned for outbound hosts, obfuscation, and AI disclosure.
            </p>
          </div>
          <div className="market-integrity-toggles">
            <button
              type="button"
              className={`button subtle small market-toggle-chip${params.get("xrayClean") === "1" ? " selected" : ""}`}
              aria-pressed={params.get("xrayClean") === "1"}
              onClick={() => set("xrayClean", params.get("xrayClean") === "1" ? "" : "1")}
            >
              Package X-Ray Clean
            </button>
            <button
              type="button"
              className={`button subtle small market-toggle-chip${params.get("aiFilter") === "no-ai" ? " selected" : ""}`}
              aria-pressed={params.get("aiFilter") === "no-ai"}
              onClick={() => set("aiFilter", params.get("aiFilter") === "no-ai" ? "" : "no-ai")}
            >
              Human-Made Only
            </button>
          </div>
        </section>

        <BrowseQuickFilters
          label="Quick Categories"
          keys={["categories", "pricing"]}
          options={QUICK_FILTERS}
        />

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

          <div className="browse-filter-heading market-inline-filter-head">
            <button
              type="button"
              className={`button subtle small${filtersOpen || activeCount > 0 ? " selected" : ""}`}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(open => !open)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              Filters {filterCount > 0 && <span className="market-filter-count">{filterCount}</span>}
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

        {filtersOpen && (
          <section className="market-filters-drawer" aria-label="Marketplace filters">
            <div className="market-filters-grid">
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
                    <select value={params.get("rating") || ""} onChange={e => set("rating", e.target.value)}>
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
                  label="AI Disclosure & Code Integrity"
                  count={
                    (params.get("aiFilter") ? 1 : 0) + (params.get("xrayClean") === "1" ? 1 : 0)
                  }
                  open
                >
                  <Field label="AI Authorship (Creator-declared)">
                    <select value={params.get("aiFilter") || ""} onChange={e => set("aiFilter", e.target.value)}>
                      <option value="">All Listings</option>
                      <option value="no-ai">Human-Made Only (No AI)</option>
                      <option value="no-shipped-generated">No Shipped AI-Generated Assets</option>
                      <option value="ai-disclosed">AI Disclosure Verified</option>
                      <option value="includes-ai">Includes AI Involvement</option>
                    </select>
                  </Field>
                  <label className="check-row market-filter-check">
                    <input
                      type="checkbox"
                      checked={params.get("xrayClean") === "1"}
                      onChange={e => set("xrayClean", e.target.checked ? "1" : "")}
                    />
                    <span>Package X-Ray Clean (0 outbound hosts, 0 obfuscation)</span>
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
            xrayClean: "Package X-Ray Clean",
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
