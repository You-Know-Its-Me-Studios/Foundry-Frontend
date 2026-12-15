import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../app/state";
import { Link } from "../../components/ApplicationNavigation";
import { CreatorShell } from "../CreatorShell";
import { listEpisodicSeries, type EpisodicSeriesSummary } from "../api";
import { CreateSeriesForm } from "./CreateSeriesForm";
import {
  buildFallbackTrack,
  deriveSeriesStatus,
  formatCompactDelta,
  formatShortMonthDay,
  getViewerProgressCopy,
  useConditionalClockTick,
  type SeriesStatusFilter,
} from "./helpers";
import { SegmentedEpisodeTrack } from "./SegmentedEpisodeTrack";
import { SeriesFeaturedCard } from "./SeriesFeaturedCard";

export function EpisodicSeriesDirectoryPage() {
  const { data } = useApp();
  const [items, setItems] = useState<EpisodicSeriesSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [statusFilter, setStatusFilter] = useState<SeriesStatusFilter>("all");
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [featuredVideoOpen, setFeaturedVideoOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listEpisodicSeries()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load series."))
      .finally(() => setLoading(false));
  }, []);

  const hasUpcomingCountdown = useMemo(
    () => items.some((s) => Boolean(s.nextEpisode?.airsAt && Date.parse(s.nextEpisode.airsAt) > Date.now())),
    [items],
  );
  const nowMs = useConditionalClockTick(hasUpcomingCountdown, 1000);

  const distinctGenres = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of items) {
      const trimmed = s.genre.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) seen.set(key, trimmed);
    }
    return Array.from(seen.values());
  }, [items]);

  const isFiltered = statusFilter !== "all" || genreFilter !== "all";

  const featured = useMemo(() => {
    if (isFiltered || items.length === 0) return null;
    const airing = items.find((s) => deriveSeriesStatus(s) === "airing");
    return airing ?? items[0] ?? null;
  }, [isFiltered, items]);

  const filteredSeries = useMemo(() => {
    return items.filter((s) => {
      if (statusFilter !== "all" && deriveSeriesStatus(s) !== statusFilter) return false;
      if (genreFilter !== "all" && s.genre.trim().toLowerCase() !== genreFilter.toLowerCase()) return false;
      return true;
    });
  }, [items, statusFilter, genreFilter]);

  const gridItems = useMemo(() => {
    if (!isFiltered && featured) {
      return filteredSeries.filter((s) => s.id !== featured.id);
    }
    return filteredSeries;
  }, [filteredSeries, isFiltered, featured]);

  return (
    <CreatorShell surface="series" register="series">
      <div className="cp-container we-page">
        <header className="we-dir-header">
          <div className="we-dir-header-copy">
            <h1 className="we-page-title">Weekly Episodes</h1>
            <p className="we-page-sub">
              Playable chapters released like a weekly show. A new episode drops on schedule, and your saves carry into
              the next one.
            </p>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary we-start-btn"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "+ Start a series"}
            </button>
          )}
        </header>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && <CreateSeriesForm onError={setError} />}

        {loading ? (
          <p className="cp-muted">Loading episodic series…</p>
        ) : items.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No weekly series published yet.
            </span>
          </div>
        ) : (
          <>
            {featured && (
              <SeriesFeaturedCard
                featured={featured}
                nowMs={nowMs}
                videoOpen={featuredVideoOpen}
                setVideoOpen={setFeaturedVideoOpen}
              />
            )}

            {(items.length > 1 || isFiltered) && (
              <section className="we-dir-section" aria-label="All series">
                <div className="we-dir-bar">
                  <div className="we-dir-bar-title">
                    <h2>All series</h2>
                    <span className="we-dir-count">
                      {isFiltered
                        ? `${filteredSeries.length} ${filteredSeries.length === 1 ? "match" : "matches"}`
                        : `${items.length} ${items.length === 1 ? "series" : "series"}`}
                    </span>
                  </div>

                  <div className="we-filter-groups">
                    <div className="we-filter-group" role="tablist" aria-label="Filter series by status">
                      {(
                        [
                          ["all", "All"],
                          ["airing", "Airing"],
                          ["premiering", "Premiering"],
                          ["complete", "Complete"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          role="tab"
                          aria-selected={statusFilter === val}
                          className={`we-filter-tab ${statusFilter === val ? "is-active" : ""}`}
                          onClick={() => setStatusFilter(val)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {distinctGenres.length >= 2 && (
                      <div className="we-filter-group" role="tablist" aria-label="Filter series by genre">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={genreFilter === "all"}
                          className={`we-filter-tab ${genreFilter === "all" ? "is-active" : ""}`}
                          onClick={() => setGenreFilter("all")}
                        >
                          All genres
                        </button>
                        {distinctGenres.map((genre) => (
                          <button
                            key={genre}
                            type="button"
                            role="tab"
                            aria-selected={genreFilter.toLowerCase() === genre.toLowerCase()}
                            className={`we-filter-tab ${genreFilter.toLowerCase() === genre.toLowerCase() ? "is-active" : ""}`}
                            onClick={() => setGenreFilter(genre)}
                          >
                            {genre}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {gridItems.length === 0 ? (
                  <div className="cp-empty-row">
                    <span className="cp-muted" style={{ fontSize: 13 }}>
                      No series match the selected filter.
                    </span>
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm"
                      onClick={() => {
                        setStatusFilter("all");
                        setGenreFilter("all");
                      }}
                    >
                      Show all series
                    </button>
                  </div>
                ) : (
                  <div className="we-dir-grid">
                    {gridItems.map((s) => {
                      const status = deriveSeriesStatus(s);
                      const track = buildFallbackTrack(s);
                      const seasonNum =
                        s.seasons.length > 0 ? Math.max(...s.seasons.map((season) => season.number)) : 1;
                      const progress = getViewerProgressCopy(
                        s.airedEpisodeCount,
                        s.viewerCompletedCount ?? 0,
                        s.viewerHighestCompletedEpisodeNumber ?? 0,
                        status,
                      );
                      const nextShort = s.nextEpisode ? formatCompactDelta(s.nextEpisode.airsAt, nowMs) : "";
                      const thumbUrl = s.latestAiredEpisode?.attachedVideo?.thumbnailUrl ?? null;

                      return (
                        <Link
                          key={s.id}
                          to={`/series/${encodeURIComponent(s.slug)}`}
                          className="we-card"
                        >
                          <div className="we-card-top">
                            <div className="we-card-media">
                              {thumbUrl ? (
                                <img src={thumbUrl} alt={s.title} className="we-media-img" />
                              ) : (
                                <div className="we-card-media-placeholder">
                                  <span className="we-card-media-code">
                                    {s.latestAiredEpisode
                                      ? `E${String(s.latestAiredEpisode.episodeNumber).padStart(2, "0")}`
                                      : `S${seasonNum}`}
                                  </span>
                                </div>
                              )}
                              <span className={`we-card-status is-${status}`}>
                                {status === "airing"
                                  ? "■ AIRING"
                                  : status === "complete"
                                    ? "✓ COMPLETE"
                                    : s.nextEpisode
                                      ? `PREMIERES ${formatShortMonthDay(s.nextEpisode.airsAt)}`
                                      : "PREMIERING"}
                              </span>
                              <div className="we-card-media-foot">
                                <span className="we-card-latest">
                                  {s.latestAiredEpisode
                                    ? `E${String(s.latestAiredEpisode.episodeNumber).padStart(2, "0")} · ${s.latestAiredEpisode.title}`
                                    : `Season ${seasonNum} premiere`}
                                </span>
                                {nextShort ? (
                                  <span className="we-card-next-tag">NEXT {nextShort.toUpperCase()}</span>
                                ) : status === "complete" ? (
                                  <span className="we-card-next-tag is-complete">COMPLETE</span>
                                ) : null}
                              </div>
                            </div>

                            <div className="we-card-head-meta">
                              <span className="we-card-kicker">
                                {s.genre} · SEASON {seasonNum}
                              </span>
                              <h3 className="we-card-title">{s.title}</h3>
                              <p className="we-card-creator">
                                {s.creator.name}
                                {s.creatorStudioLabel ? ` · ${s.creatorStudioLabel}` : ""}
                              </p>
                              <p className="we-card-mob-sched">{s.releaseSchedule}</p>
                            </div>
                          </div>

                          <div className="we-card-body">
                            <SegmentedEpisodeTrack items={track} compact />
                            <div className="we-card-progress-row">
                              <span>
                                {s.airedEpisodeCount} of {s.totalEpisodeCount} aired
                              </span>
                              <span className={`we-card-progress-state is-${progress.tone}`}>
                                {progress.label}
                              </span>
                            </div>
                          </div>

                          <div className="we-card-foot">
                            <span className="we-card-foot-sched">
                              {s.releaseSchedule} · ~{s.typicalLengthMinutes} min
                            </span>
                            <span className="we-card-foot-mob-next">
                              {nextShort
                                ? `NEXT IN ${nextShort.toUpperCase()}`
                                : status === "complete"
                                  ? "SEASON COMPLETE"
                                  : `${s.airedEpisodeCount} AIRED`}
                            </span>
                            <span className="we-card-foot-followers">
                              <strong>{s.followerCount.toLocaleString("en-US")}</strong> followers
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </CreatorShell>
  );
}
