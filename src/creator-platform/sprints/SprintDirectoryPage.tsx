import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../app/state";
import { listCreatorSprints, type CreatorSprintSummary } from "../api";
import { CreatorShell } from "../CreatorShell";
import { CreateSprintForm } from "./CreateSprintForm";
import {
  formatTwoDigit,
  useConditionalClockTick,
  type SprintStatusFilter,
} from "./helpers";
import {
  ActiveSprintsSection,
  FeaturedSprintHero,
  ShippedSprintsSection,
} from "./SprintDirectorySections";

export function MicroSprintDirectoryPage() {
  const { data } = useApp();
  const [items, setItems] = useState<CreatorSprintSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [statusFilter, setStatusFilter] = useState<SprintStatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listCreatorSprints()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sprints."))
      .finally(() => setLoading(false));
  }, []);

  const hasLiveTimers = useMemo(() => {
    const now = Date.now();
    return items.some(
      (s) =>
        s.status === "active" &&
        (Date.parse(s.unlocksAt) > now || (s.activeVote?.closesAt ? Date.parse(s.activeVote.closesAt) > now : false)),
    );
  }, [items]);
  const nowMs = useConditionalClockTick(hasLiveTimers, 60_000);

  const visibleItems = useMemo(() => items.filter((s) => s.status !== "cancelled"), [items]);
  const activeCount = useMemo(() => visibleItems.filter((s) => s.status === "active").length, [visibleItems]);
  const shippedCount = useMemo(() => visibleItems.filter((s) => s.status === "unlocked").length, [visibleItems]);
  const hasFreeCommunity = useMemo(() => visibleItems.some((s) => s.goalCents === 0), [visibleItems]);

  const distinctCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of visibleItems) {
      const clean = s.category.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    }
    return Array.from(seen.values());
  }, [visibleItems]);

  const isFiltered = statusFilter !== "all" || categoryFilter !== "all";

  const featured = useMemo(() => {
    if (isFiltered) return null;
    return visibleItems.find((s) => s.status === "active") ?? null;
  }, [isFiltered, visibleItems]);

  const filtered = useMemo(() => {
    return visibleItems.filter((s) => {
      if (statusFilter === "active" && s.status !== "active") return false;
      if (statusFilter === "shipped" && s.status !== "unlocked") return false;
      if (categoryFilter === "__free__") {
        if (s.goalCents !== 0) return false;
      } else if (categoryFilter !== "all") {
        if (s.category.trim().toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [visibleItems, statusFilter, categoryFilter]);

  const activeGridItems = useMemo(() => {
    const actives = filtered.filter((s) => s.status === "active");
    if (!isFiltered && featured) {
      return actives.filter((s) => s.id !== featured.id);
    }
    return actives;
  }, [filtered, isFiltered, featured]);

  const shippedGridItems = useMemo(() => filtered.filter((s) => s.status === "unlocked"), [filtered]);

  function toggleCategoryFilter(next: string) {
    setCategoryFilter((prev) => (prev.toLowerCase() === next.toLowerCase() ? "all" : next));
  }

  return (
    <CreatorShell surface="sprints" register="editorial">
      <div className="cp-container ms-page">
        <header className="ms-dir-header">
          <div className="ms-dir-header-copy">
            <h1 className="ms-page-title">MICRO-SPRINTS</h1>
            <p className="ms-page-sub">
              Short 5 to 14 day build commitments with daily logs, backer votes, and one concrete deliverable on ship
              day.
            </p>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary ms-start-btn"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "+ Start a sprint"}
            </button>
          )}
        </header>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && <CreateSprintForm onError={setError} />}

        {loading ? (
          <p className="cp-muted">Loading sprints…</p>
        ) : visibleItems.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No micro-sprints running right now.
            </span>
          </div>
        ) : (
          <>
            {/* Filter Bar */}
            <div className="ms-filter-bar">
              <div className="ms-status-tabs" role="tablist" aria-label="Filter sprints by status">
                {(
                  [
                    ["all", "All", visibleItems.length],
                    ["active", "Active", activeCount],
                    ["shipped", "Shipped", shippedCount],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === key}
                    className={`ms-status-tab ${statusFilter === key ? "is-active" : ""}`}
                    onClick={() => setStatusFilter(key)}
                  >
                    <span>{label}</span>
                    <span className="ms-tab-count">{formatTwoDigit(count)}</span>
                  </button>
                ))}
              </div>

              {(distinctCategories.length > 0 || hasFreeCommunity) && (
                <div className="ms-cat-filters" aria-label="Filter sprints by category">
                  <span className="ms-cat-kicker">CATEGORY</span>
                  <div className="ms-cat-chips">
                    {distinctCategories.map((cat) => {
                      const active = categoryFilter.toLowerCase() === cat.toLowerCase();
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          className={`ms-cat-chip ${active ? "is-active" : ""}`}
                          onClick={() => toggleCategoryFilter(cat)}
                        >
                          {cat}
                        </button>
                      );
                    })}
                    {hasFreeCommunity && (
                      <button
                        type="button"
                        aria-pressed={categoryFilter === "__free__"}
                        className={`ms-cat-chip ${categoryFilter === "__free__" ? "is-active" : ""}`}
                        onClick={() => toggleCategoryFilter("__free__")}
                      >
                        Free community
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Featured Sprint Hero */}
            {featured && <FeaturedSprintHero featured={featured} nowMs={nowMs} />}

            {/* Active Sprints Grid */}
            {(activeGridItems.length > 0 || statusFilter === "active") && (
              <ActiveSprintsSection
                items={activeGridItems}
                nowMs={nowMs}
                onResetFilters={() => {
                  setStatusFilter("all");
                  setCategoryFilter("all");
                }}
              />
            )}

            {/* Shipped Sprints Section */}
            {(shippedGridItems.length > 0 || statusFilter === "shipped") && (
              <ShippedSprintsSection items={shippedGridItems} />
            )}
          </>
        )}
      </div>
    </CreatorShell>
  );
}
