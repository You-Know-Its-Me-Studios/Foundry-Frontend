import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../app/state";
import { CreatorShell } from "../CreatorShell";
import { listShowdowns, type CreatorShowdown } from "../api";
import { CreateShowdownForm } from "./CreateShowdownForm";
import {
  CompletedShowdownsSection,
  FeaturedLiveSection,
  UpcomingShowdownsSection,
  VotingShowdownsSection,
} from "./ShowdownDirectorySections";
import { useConditionalClockTick, type DirectoryFilter } from "./helpers";

export function ShowdownDirectoryPage() {
  const { data } = useApp();
  const [items, setItems] = useState<CreatorShowdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<DirectoryFilter>("all");
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listShowdowns()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load showdowns."))
      .finally(() => setLoading(false));
  }, []);

  const liveItems = useMemo(() => items.filter((sd) => sd.status === "live"), [items]);
  const votingItems = useMemo(() => items.filter((sd) => sd.status === "voting"), [items]);
  const scheduledItems = useMemo(() => items.filter((sd) => sd.status === "scheduled"), [items]);
  const completedItems = useMemo(() => items.filter((sd) => sd.status === "completed"), [items]);

  const hasTicking = liveItems.length > 0 || votingItems.length > 0;
  const nowMs = useConditionalClockTick(hasTicking, 1000);

  const featuredLive = liveItems[0] ?? null;
  const secondaryLive = liveItems.slice(1);
  const visibleCompleted =
    filter === "completed" || showAllCompleted ? completedItems : completedItems.slice(0, 6);

  const showLiveSection = (filter === "all" || filter === "live") && liveItems.length > 0;
  const showVotingSection = (filter === "all" || filter === "voting") && votingItems.length > 0;
  const showScheduledSection = (filter === "all" || filter === "scheduled") && scheduledItems.length > 0;
  const showCompletedSection = (filter === "all" || filter === "completed") && completedItems.length > 0;
  const filterHasResults =
    showLiveSection || showVotingSection || showScheduledSection || showCompletedSection;

  return (
    <CreatorShell surface="showdowns" register="theater">
      <div className="cp-container sd-page">
        <header className="sd-dir-header">
          <div className="sd-dir-header-copy">
            <h1 className="cp-display cp-display-xl sd-dir-title">Showdowns</h1>
            <p className="sd-dir-subtitle">
              Up to four indie devs, one theme, one shared clock. Watch playable games get built from scratch, vote the mid-match curveballs, then seal the winner.
            </p>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-sm sd-host-cta"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "+ Host a showdown"}
            </button>
          )}
        </header>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && <CreateShowdownForm onError={setError} />}

        {!loading && items.length > 0 && (
          <div className="sd-filter-row" role="tablist" aria-label="Filter showdowns by status">
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              className={`sd-filter-tab ${filter === "all" ? "is-active" : ""}`}
              onClick={() => setFilter("all")}
            >
              <span>All</span>
              <span className="sd-filter-count cp-mono">{items.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "live"}
              className={`sd-filter-tab ${filter === "live" ? "is-active" : ""}`}
              onClick={() => setFilter("live")}
            >
              {liveItems.length > 0 && <span className="sd-live-sq" aria-hidden="true" />}
              <span>Live</span>
              <span className="sd-filter-count cp-mono">{liveItems.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "voting"}
              className={`sd-filter-tab ${filter === "voting" ? "is-active" : ""}`}
              onClick={() => setFilter("voting")}
            >
              <span>Voting</span>
              <span className="sd-filter-count cp-mono">{votingItems.length}</span>
            </button>
            {scheduledItems.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={filter === "scheduled"}
                className={`sd-filter-tab ${filter === "scheduled" ? "is-active" : ""}`}
                onClick={() => setFilter("scheduled")}
              >
                <span>Up next</span>
                <span className="sd-filter-count cp-mono">{scheduledItems.length}</span>
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={filter === "completed"}
              className={`sd-filter-tab ${filter === "completed" ? "is-active" : ""}`}
              onClick={() => setFilter("completed")}
            >
              <span>Completed</span>
              <span className="sd-filter-count cp-mono">{completedItems.length}</span>
            </button>
          </div>
        )}

        {loading ? (
          <p className="cp-muted">Loading showdowns…</p>
        ) : items.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No showdowns scheduled or live right now.
            </span>
          </div>
        ) : !filterHasResults ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No showdowns in this status right now.
            </span>
            <button type="button" className="cp-btn cp-btn-sm" onClick={() => setFilter("all")}>
              Show all showdowns
            </button>
          </div>
        ) : (
          <div className="sd-sections">
            {showLiveSection && featuredLive && (
              <FeaturedLiveSection
                featuredLive={featuredLive}
                secondaryLive={secondaryLive}
                nowMs={nowMs}
              />
            )}

            {showVotingSection && (
              <VotingShowdownsSection items={votingItems} nowMs={nowMs} />
            )}

            {showScheduledSection && (
              <UpcomingShowdownsSection items={scheduledItems} />
            )}

            {showCompletedSection && (
              <CompletedShowdownsSection
                items={completedItems}
                visibleItems={visibleCompleted}
                filter={filter}
                showAllCompleted={showAllCompleted}
                onToggleShowAll={() => setShowAllCompleted((v) => !v)}
              />
            )}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
