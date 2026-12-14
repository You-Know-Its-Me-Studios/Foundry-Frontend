import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import { getVideoStudioState, type CreatorVideoItem } from "../video/api";
import { CreatorShell, formatCountdownParts } from "./CreatorShell";
import {
  addSeriesEpisode,
  createEpisodicSeries,
  createSeriesPoll,
  getEpisodicSeries,
  listEpisodicSeries,
  postSeriesTheory,
  setEpisodeProgress,
  setTheoryVerdict,
  toggleSeriesFollow,
  toggleTheoryVote,
  updateSeriesEpisode,
  voteSeriesPoll,
  type EpisodicEpisode,
  type EpisodicSeries,
  type EpisodicSeriesDetail,
  type EpisodicSeriesSummary,
  type EpisodicSeriesTrackItem,
  type EpisodicTheory,
} from "./api";

type SeriesLifecycle = "airing" | "premiering" | "complete";
type SeriesStatusFilter = "all" | SeriesLifecycle;
type VerdictFilter = "all" | "holding" | "confirmed" | "sunk";
type MobileDetailTab = "episodes" | "theories" | "poll";

function useConditionalClockTick(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [active, intervalMs]);
  return now;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CR";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function deriveSeriesStatus(s: EpisodicSeriesSummary): SeriesLifecycle {
  const latestSeason = s.seasons[s.seasons.length - 1];
  if (s.airedEpisodeCount === 0) return "premiering";
  if (
    latestSeason?.status === "completed" ||
    (s.totalEpisodeCount > 0 && s.airedEpisodeCount >= s.totalEpisodeCount && !s.nextEpisode)
  ) {
    return "complete";
  }
  return "airing";
}

function deriveDetailStatus(detail: EpisodicSeriesDetail): SeriesLifecycle {
  const airedCount = detail.episodes.filter((e) => e.status === "aired").length;
  const latestSeason = detail.series.seasons[detail.series.seasons.length - 1];
  if (airedCount === 0) return "premiering";
  if (
    latestSeason?.status === "completed" ||
    (detail.episodes.length > 0 && airedCount >= detail.episodes.length && !detail.nextEpisode)
  ) {
    return "complete";
  }
  return "airing";
}

function formatCompactDelta(targetIso: string | null | undefined, nowMs: number): string {
  if (!targetIso) return "";
  const diff = Date.parse(targetIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Soon";
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 10) return `${days}d`;
  if (days >= 1) return `${days}d ${hours}h`;
  if (hours >= 1) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

function formatDetailedDelta(targetIso: string | null | undefined, nowMs: number): string {
  if (!targetIso) return "";
  const diff = Date.parse(targetIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Soon";
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 7) return `in ${days} days`;
  if (days >= 1) return `${days}d ${hours}h ${mins}m`;
  if (hours >= 1) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

function formatDropDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatDropDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const datePart = dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timePart = dt.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
}

function formatShortMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
}

function formatShortWeekdayMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
}

function buildFallbackTrack(s: EpisodicSeriesSummary): EpisodicSeriesTrackItem[] {
  if (s.episodeTrack && s.episodeTrack.length > 0) return s.episodeTrack;
  const count = Math.max(s.totalEpisodeCount, s.airedEpisodeCount);
  if (count <= 0) return [];
  const completedCount = s.viewerCompletedCount ?? 0;
  return Array.from({ length: count }, (_, idx) => ({
    id: `${s.id}_ep_${idx + 1}`,
    seasonNumber: 1,
    episodeNumber: idx + 1,
    status: idx < s.airedEpisodeCount ? "aired" : "scheduled",
    airsAt: s.updatedAt,
    completed: idx < completedCount,
  }));
}

function getViewerProgressCopy(
  airedCount: number,
  completedCount: number,
  highestCompletedEp: number,
  status: SeriesLifecycle,
): { label: string; tone: "done" | "active" | "muted" } {
  if (airedCount === 0) return { label: "Not started", tone: "muted" };
  if (status === "complete" && completedCount >= airedCount) {
    return { label: "Season finished", tone: "done" };
  }
  if (completedCount >= airedCount) {
    return { label: "Caught up", tone: "done" };
  }
  if (highestCompletedEp > 0) {
    return { label: `Through Ep ${highestCompletedEp}`, tone: "active" };
  }
  return { label: "Not started", tone: "muted" };
}

function SegmentedEpisodeTrack({
  items,
  showLabels = false,
  compact = false,
}: {
  items: EpisodicSeriesTrackItem[];
  showLabels?: boolean;
  compact?: boolean;
}) {
  if (items.length === 0) return null;
  const firstScheduledId = items.find((ep) => ep.status === "scheduled")?.id ?? null;
  const firstUnplayedAiredId = items.find((ep) => ep.status === "aired" && !ep.completed)?.id ?? null;
  const renderLabels = showLabels && items.length <= 7;

  return (
    <div className={`we-seg-wrap ${compact ? "is-compact" : ""}`}>
      <div
        className="we-seg-bar"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((ep) => {
          const stateClass = ep.completed
            ? "is-played"
            : ep.status === "aired"
              ? ep.id === firstUnplayedAiredId
                ? "is-new"
                : "is-aired"
              : ep.id === firstScheduledId
                ? "is-next"
                : "is-future";
          return (
            <span
              key={ep.id}
              className={`we-seg-unit ${stateClass}`}
              title={`E${String(ep.episodeNumber).padStart(2, "0")} (${ep.completed ? "Played" : ep.status === "aired" ? "Aired" : "Upcoming"})`}
            />
          );
        })}
      </div>
      {renderLabels && (
        <div
          className="we-seg-labels"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((ep) => {
            const epTag = `E${String(ep.episodeNumber).padStart(2, "0")}`;
            const isNext = ep.id === firstScheduledId;
            const isNew = ep.status === "aired" && !ep.completed && ep.id === firstUnplayedAiredId;
            const statusText = ep.completed
              ? "PLAYED"
              : ep.status === "aired"
                ? isNew
                  ? "NEW"
                  : "AIRED"
                : formatShortMonthDay(ep.airsAt) || "SOON";
            return (
              <span
                key={ep.id}
                className={`we-seg-label ${ep.completed ? "is-played" : isNew ? "is-new" : isNext ? "is-next" : ""}`}
              >
                {epTag} · {statusText}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function resolvePlayHref(ep: EpisodicEpisode, series: EpisodicSeries): string | null {
  if (ep.playUrl) return ep.playUrl;
  if (series.glintGameSlug) return `/play/${encodeURIComponent(series.glintGameSlug)}`;
  return null;
}

export function EpisodicSeriesDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<EpisodicSeriesSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [statusFilter, setStatusFilter] = useState<SeriesStatusFilter>("all");
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [featuredVideoOpen, setFeaturedVideoOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    tagline: "",
    description: "",
    genre: "",
    releaseSchedule: "",
    typicalLengthMinutes: "",
    accentColor: "#fcc800",
  });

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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await createEpisodicSeries({
        title: form.title,
        tagline: form.tagline,
        description: form.description,
        genre: form.genre,
        releaseSchedule: form.releaseSchedule,
        typicalLengthMinutes: Number(form.typicalLengthMinutes) || 30,
        accentColor: form.accentColor,
      });
      navigate(`/series/${encodeURIComponent(res.series.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create series.");
    }
  }

  const featuredStatus = featured ? deriveSeriesStatus(featured) : "airing";
  const featuredTrack = featured ? buildFallbackTrack(featured) : [];
  const featuredCountdown = formatCountdownParts(featured?.nextEpisode?.airsAt ?? null, nowMs);
  const featuredProgress = featured
    ? getViewerProgressCopy(
        featured.airedEpisodeCount,
        featured.viewerCompletedCount ?? 0,
        featured.viewerHighestCompletedEpisodeNumber ?? 0,
        featuredStatus,
      )
    : null;
  const featuredSeasonNum =
    featured && featured.seasons.length > 0
      ? Math.max(...featured.seasons.map((season) => season.number))
      : 1;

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

        {showCreate && (
          <form className="cp-card cp-card-accent we-create-form" onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Create an Episodic Game Series
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Series title</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter series title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Genre</label>
                <input
                  className="cp-input"
                  required
                  placeholder="e.g. Mystery, RPG, Sci-Fi"
                  value={form.genre}
                  onChange={(e) => setForm({ ...form, genre: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Weekly drop schedule</label>
                <input
                  className="cp-input"
                  required
                  placeholder="e.g. Fridays, 6:00 PM EST"
                  value={form.releaseSchedule}
                  onChange={(e) => setForm({ ...form, releaseSchedule: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Typical episode length (min)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={5}
                  max={180}
                  placeholder="5 to 180"
                  value={form.typicalLengthMinutes}
                  onChange={(e) => setForm({ ...form, typicalLengthMinutes: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Show accent color</label>
                <input
                  className="cp-input"
                  type="color"
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">Tagline</label>
              <input
                className="cp-input"
                required
                placeholder="Enter a short one-line hook"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>
            <div className="cp-field">
              <label className="cp-label">Premise</label>
              <textarea
                className="cp-textarea"
                required
                placeholder="Describe the ongoing story and what players come back for every week."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Create series
            </button>
          </form>
        )}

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
              <section className="we-featured" aria-label={`Featured series: ${featured.title}`}>
                <div className="we-featured-mob-bar">
                  <span className="we-featured-kicker">FEATURED THIS WEEK</span>
                  <span className={`we-status-pill is-${featuredStatus}`}>
                    {featuredStatus === "airing"
                      ? "■ AIRING"
                      : featuredStatus === "complete"
                        ? "✓ COMPLETE"
                        : featured.nextEpisode
                          ? `PREMIERES ${formatShortMonthDay(featured.nextEpisode.airsAt)}`
                          : "PREMIERING"}
                  </span>
                </div>

                <div className="we-featured-grid">
                  {/* Left: real episode video preview + segmented season track */}
                  <div className="we-featured-left">
                    <div className="we-featured-media">
                      {featuredVideoOpen && featured.latestAiredEpisode?.attachedVideo?.playbackUrl ? (
                        <div className="we-inline-player">
                          <div className="we-inline-player-top">
                            <span className="we-playing-tag">
                              ■ PLAYING · E{String(featured.latestAiredEpisode.episodeNumber).padStart(2, "0")}
                            </span>
                            <button
                              type="button"
                              className="we-inline-close"
                              aria-label="Close episode preview"
                              onClick={() => setFeaturedVideoOpen(false)}
                            >
                              ×
                            </button>
                          </div>
                          <FoundryVideoPlayer
                            src={featured.latestAiredEpisode.attachedVideo.playbackUrl}
                            poster={featured.latestAiredEpisode.attachedVideo.thumbnailUrl}
                            title={featured.latestAiredEpisode.title}
                          />
                        </div>
                      ) : featured.latestAiredEpisode?.attachedVideo?.playbackUrl ? (
                        <button
                          type="button"
                          className="we-media-trigger"
                          aria-label={`Play latest episode video: ${featured.latestAiredEpisode.title}`}
                          onClick={() => setFeaturedVideoOpen(true)}
                        >
                          {featured.latestAiredEpisode.attachedVideo.thumbnailUrl ? (
                            <img
                              src={featured.latestAiredEpisode.attachedVideo.thumbnailUrl}
                              alt={featured.latestAiredEpisode.title}
                              className="we-media-img"
                            />
                          ) : (
                            <div className="we-media-placeholder">
                              <span className="we-media-ep-watermark">
                                {String(featured.latestAiredEpisode.episodeNumber).padStart(2, "0")}
                              </span>
                            </div>
                          )}
                          <span className="we-media-top-badge">
                            LATEST · E{String(featured.latestAiredEpisode.episodeNumber).padStart(2, "0")}
                          </span>
                          <span className="we-play-square" aria-hidden="true">
                            ▶
                          </span>
                          <span className="we-media-caption">
                            <strong>{featured.latestAiredEpisode.title}</strong>
                            <span>{featured.latestAiredEpisode.durationMinutes} min</span>
                          </span>
                        </button>
                      ) : (
                        <Link
                          to={`/series/${encodeURIComponent(featured.slug)}`}
                          className="we-media-placeholder we-media-link"
                        >
                          <span className="we-media-top-badge">
                            {featured.latestAiredEpisode
                              ? `LATEST · E${String(featured.latestAiredEpisode.episodeNumber).padStart(2, "0")}`
                              : `SEASON ${featuredSeasonNum}`}
                          </span>
                          <span className="we-media-ep-watermark">
                            {featured.latestAiredEpisode
                              ? String(featured.latestAiredEpisode.episodeNumber).padStart(2, "0")
                              : `S${featuredSeasonNum}`}
                          </span>
                          {featured.latestAiredEpisode && (
                            <span className="we-media-caption">
                              <strong>{featured.latestAiredEpisode.title}</strong>
                              <span>{featured.latestAiredEpisode.durationMinutes} min</span>
                            </span>
                          )}
                        </Link>
                      )}
                    </div>

                    {featuredTrack.length > 0 && (
                      <div className="we-track-panel">
                        <div className="we-track-meta">
                          <span>
                            SEASON {featuredSeasonNum} · {featured.airedEpisodeCount} OF {featured.totalEpisodeCount}{" "}
                            AIRED
                          </span>
                          {featuredProgress && (
                            <span className={`we-track-progress is-${featuredProgress.tone}`}>
                              {featuredProgress.label.toUpperCase()}
                            </span>
                          )}
                        </div>
                        <SegmentedEpisodeTrack items={featuredTrack} showLabels />
                      </div>
                    )}
                  </div>

                  {/* Right: Series identity */}
                  <div className="we-featured-right">
                    <div className="we-featured-desk-bar">
                      <span className="we-featured-kicker">FEATURED THIS WEEK</span>
                      <span className={`we-status-pill is-${featuredStatus}`}>
                        {featuredStatus === "airing"
                          ? "■ AIRING"
                          : featuredStatus === "complete"
                            ? "✓ COMPLETE"
                            : featured.nextEpisode
                              ? `PREMIERES ${formatShortMonthDay(featured.nextEpisode.airsAt)}`
                              : "PREMIERING"}
                      </span>
                    </div>

                    <div className="we-genre-row">
                      <span className="we-genre-tag">{featured.genre}</span>
                    </div>

                    <h2 className="we-featured-title">
                      <Link to={`/series/${encodeURIComponent(featured.slug)}`}>{featured.title}</Link>
                    </h2>

                    <p className="we-featured-tagline">{featured.tagline}</p>
                    <p className="we-featured-desc">{featured.description}</p>

                    <div className="we-creator-row">
                      <div className="we-creator-id">
                        <span className="we-monogram" aria-hidden="true">
                          {getInitials(featured.creator.name)}
                        </span>
                        <span className="we-creator-text">
                          <strong>{featured.creator.name}</strong>
                          {featured.creatorStudioLabel ? ` · ${featured.creatorStudioLabel}` : ""}
                        </span>
                      </div>
                      <span className="we-followers-mono">
                        <strong>{featured.followerCount.toLocaleString("en-US")}</strong> followers
                      </span>
                    </div>

                    <div className="we-meta-pills">
                      <span className="we-meta-pill">{featured.releaseSchedule}</span>
                      <span className="we-meta-pill">~{featured.typicalLengthMinutes} min</span>
                      <span className={`we-meta-pill ${featured.savesCarryOver ? "is-saves" : ""}`}>
                        {featured.savesCarryOver ? "✓ SAVES CARRY OVER" : "STANDALONE CHAPTERS"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Drop Strip */}
                <div className="we-featured-foot">
                  {featured.nextEpisode ? (
                    <>
                      <div className="we-foot-drop">
                        <span className="we-foot-kicker">NEXT DROP</span>
                        <div className="we-foot-ep">
                          <span className="we-ep-code">
                            E{String(featured.nextEpisode.episodeNumber).padStart(2, "0")}
                          </span>
                          <strong>{featured.nextEpisode.title}</strong>
                        </div>
                        <span className="we-foot-date">{formatDropDateTime(featured.nextEpisode.airsAt)}</span>
                      </div>

                      <div className="we-foot-clock" aria-label="Countdown to next episode">
                        <div className="we-clock-unit">
                          <strong>{featuredCountdown.days}</strong>
                          <span>DAYS</span>
                        </div>
                        <span className="we-clock-sep" aria-hidden="true">
                          :
                        </span>
                        <div className="we-clock-unit">
                          <strong>{featuredCountdown.hours}</strong>
                          <span>HRS</span>
                        </div>
                        <span className="we-clock-sep" aria-hidden="true">
                          :
                        </span>
                        <div className="we-clock-unit">
                          <strong>{featuredCountdown.minutes}</strong>
                          <span>MIN</span>
                        </div>
                        <span className="we-clock-sep" aria-hidden="true">
                          :
                        </span>
                        <div className="we-clock-unit is-sec">
                          <strong>{featuredCountdown.seconds}</strong>
                          <span>SEC</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="we-foot-drop">
                      <span className="we-foot-kicker">
                        {featuredStatus === "complete" ? "SEASON COMPLETE" : "ALL AIRED CHAPTERS"}
                      </span>
                      <div className="we-foot-ep">
                        <strong>
                          {featured.airedEpisodeCount} of {featured.totalEpisodeCount} episodes ready to play
                        </strong>
                      </div>
                    </div>
                  )}

                  <Link
                    to={`/series/${encodeURIComponent(featured.slug)}`}
                    className="cp-btn cp-btn-primary we-foot-cta"
                  >
                    Open series &rarr;
                  </Link>
                </div>
              </section>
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

export function EpisodicSeriesDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<EpisodicSeriesDetail | null>(null);
  const [revealSpoilers, setRevealSpoilers] = useState(false);
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>("all");
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [mobileTab, setMobileTab] = useState<MobileDetailTab>("episodes");
  const [showCreatorDrawer, setShowCreatorDrawer] = useState(false);
  const [showTheoryComposer, setShowTheoryComposer] = useState(false);
  const [studioVideos, setStudioVideos] = useState<CreatorVideoItem[]>([]);
  const [openVideoEpId, setOpenVideoEpId] = useState<string | null>(null);
  const [editingVerdictId, setEditingVerdictId] = useState<string | null>(null);
  const [verdictDraft, setVerdictDraft] = useState<{
    verdict: "holding" | "confirmed" | "sunk";
    creatorReply: string;
  }>({ verdict: "confirmed", creatorReply: "" });
  const [theoryForm, setTheoryForm] = useState({
    title: "",
    body: "",
    spoilerThroughEpisode: "1",
    evidenceEpisodes: [1] as number[],
  });
  const [epForm, setEpForm] = useState({
    seasonNumber: "1",
    episodeNumber: "1",
    title: "",
    synopsis: "",
    durationMinutes: "30",
    airsAt: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 16),
    status: "aired" as "aired" | "scheduled",
    cliffhangerTeaser: "",
    recapSummary: "",
    videoId: "",
    withholdTitleUntilPreviousAirs: false,
  });
  const [pollForm, setPollForm] = useState({
    episodeNumber: "1",
    prompt: "",
    question: "",
    options: "",
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getEpisodicSeries(slug, { revealSpoilers, verdict: verdictFilter })
      .then((res) => {
        setDetail(res);
        const defaultEp = Math.max(1, res.viewerProgress.highestCompletedEpisodeNumber || 1);
        setTheoryForm((prev) => ({
          ...prev,
          spoilerThroughEpisode: String(defaultEp),
          evidenceEpisodes: prev.evidenceEpisodes.length > 0 ? prev.evidenceEpisodes : [defaultEp],
        }));
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load series."));
  }, [slug, revealSpoilers, verdictFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!detail?.isCreator || !showCreatorDrawer || typeof getVideoStudioState !== "function") return;
    getVideoStudioState()
      .then((res) =>
        setStudioVideos(
          (res.videos || []).filter((v) => v.status !== "removed" && v.visibility !== "private"),
        ),
      )
      .catch(() => undefined);
  }, [detail?.isCreator, showCreatorDrawer]);

  const shouldTickClock = useMemo(() => {
    const nextAirs = detail?.nextEpisode?.airsAt ? Date.parse(detail.nextEpisode.airsAt) : 0;
    const pollCloses = detail?.activePoll?.closesAt ? Date.parse(detail.activePoll.closesAt) : 0;
    const now = Date.now();
    return nextAirs > now || pollCloses > now;
  }, [detail?.nextEpisode?.airsAt, detail?.activePoll?.closesAt]);

  const nowMs = useConditionalClockTick(shouldTickClock, 1000);

  async function handleFollow() {
    setError(null);
    try {
      await toggleSeriesFollow(slug);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update follow.");
    }
  }

  async function handleToggleEpisodePlayed(episodeId: string, currentlyCompleted: boolean) {
    setError(null);
    try {
      await setEpisodeProgress(slug, episodeId, !currentlyCompleted);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save episode progress.");
    }
  }

  async function handleAirEpisode(episodeId: string) {
    setError(null);
    try {
      await updateSeriesEpisode(slug, episodeId, { status: "aired" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish episode.");
    }
  }

  async function handleAddEpisode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await addSeriesEpisode(slug, {
        seasonNumber: Number(epForm.seasonNumber) || 1,
        episodeNumber: Number(epForm.episodeNumber) || 1,
        title: epForm.title,
        synopsis: epForm.synopsis,
        durationMinutes: Number(epForm.durationMinutes) || 30,
        airsAt: new Date(epForm.airsAt).toISOString(),
        status: epForm.status,
        cliffhangerTeaser: epForm.cliffhangerTeaser,
        recapSummary: epForm.recapSummary,
        videoId: epForm.videoId || null,
        withholdTitleUntilPreviousAirs: epForm.withholdTitleUntilPreviousAirs,
      });
      setEpForm((prev) => ({
        ...prev,
        episodeNumber: String((Number(prev.episodeNumber) || 1) + 1),
        title: "",
        synopsis: "",
        cliffhangerTeaser: "",
        recapSummary: "",
        videoId: "",
      }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add episode.");
    }
  }

  async function handleCreatePoll(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const options = pollForm.options
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await createSeriesPoll(slug, {
        episodeNumber: Number(pollForm.episodeNumber) || 1,
        prompt: pollForm.prompt,
        question: pollForm.question,
        options,
      });
      setPollForm({ episodeNumber: "1", prompt: "", question: "", options: "" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create cliffhanger poll.");
    }
  }

  async function handlePostTheory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const spoilerEp = Math.max(1, Number(theoryForm.spoilerThroughEpisode) || 1);
    const evidence =
      theoryForm.evidenceEpisodes.length > 0 ? theoryForm.evidenceEpisodes : [spoilerEp];
    try {
      await postSeriesTheory(slug, {
        title: theoryForm.title,
        body: theoryForm.body,
        spoilerThroughEpisode: spoilerEp,
        evidenceEpisodes: evidence,
      });
      setTheoryForm((prev) => ({ ...prev, title: "", body: "" }));
      setShowTheoryComposer(false);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not post theory.");
    }
  }

  async function handleTheoryVote(theoryId: string) {
    setError(null);
    try {
      await toggleTheoryVote(slug, theoryId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not upvote theory.");
    }
  }

  function openVerdictEditor(t: EpisodicTheory) {
    if (editingVerdictId === t.id) {
      setEditingVerdictId(null);
      return;
    }
    setEditingVerdictId(t.id);
    setVerdictDraft({
      verdict: t.verdict,
      creatorReply: t.creatorReply ?? "",
    });
  }

  async function handleSaveVerdict(e: React.FormEvent, theoryId: string) {
    e.preventDefault();
    setError(null);
    try {
      const airedCountNow = detail?.episodes.filter((ep) => ep.status === "aired").length || 1;
      await setTheoryVerdict(slug, theoryId, {
        verdict: verdictDraft.verdict,
        verdictEpisode: airedCountNow,
        creatorReply: verdictDraft.creatorReply.trim() || null,
      });
      setEditingVerdictId(null);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update verdict.");
    }
  }

  async function handlePollVote(pollId: string, optionId: string) {
    setError(null);
    try {
      await voteSeriesPoll(slug, pollId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not cast poll vote.");
    }
  }

  function jumpToRecap() {
    setMobileTab("poll");
    window.requestAnimationFrame(() => {
      document.getElementById("recap")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  function toggleEvidenceEp(epNum: number) {
    setTheoryForm((prev) => {
      const has = prev.evidenceEpisodes.includes(epNum);
      const next = has
        ? prev.evidenceEpisodes.filter((n) => n !== epNum)
        : [...prev.evidenceEpisodes, epNum].sort((a, b) => a - b);
      const maxEp = next.length > 0 ? Math.max(...next) : Number(prev.spoilerThroughEpisode) || 1;
      return {
        ...prev,
        evidenceEpisodes: next,
        spoilerThroughEpisode: String(Math.max(Number(prev.spoilerThroughEpisode) || 1, maxEp)),
      };
    });
  }

  const series = detail?.series;
  const allEpisodes = detail?.episodes ?? [];
  const seasonEpisodes = allEpisodes.filter((e) => e.seasonNumber === selectedSeason);
  const airedSeasonEpisodes = seasonEpisodes.filter((e) => e.status === "aired");
  const upcomingSeasonEpisodes = seasonEpisodes.filter((e) => e.status === "scheduled");
  const airedEpisodesAll = allEpisodes.filter((e) => e.status === "aired");
  const airedCount = airedEpisodesAll.length;
  const completedCount = detail?.viewerProgress.completedEpisodeIds.length ?? 0;
  const highestCompletedEp = detail?.viewerProgress.highestCompletedEpisodeNumber ?? 0;
  const nextCountdown = formatCountdownParts(detail?.nextEpisode?.airsAt ?? null, nowMs);
  const shieldEnabled = Boolean(detail?.spoilerShield.active);
  const detailStatus = detail ? deriveDetailStatus(detail) : "airing";
  const latestAiredEpisode = airedEpisodesAll.length > 0 ? airedEpisodesAll[airedEpisodesAll.length - 1]! : null;
  const firstUnplayedAiredId = airedSeasonEpisodes.find((e) => !e.completed)?.id ?? null;
  const maxSeasonEpNumber = seasonEpisodes.reduce((max, e) => Math.max(max, e.episodeNumber), 0);

  const seasonTrackItems: EpisodicSeriesTrackItem[] = seasonEpisodes.map((ep) => ({
    id: ep.id,
    seasonNumber: ep.seasonNumber,
    episodeNumber: ep.episodeNumber,
    status: ep.status,
    airsAt: ep.airsAt,
    completed: Boolean(ep.completed),
  }));

  const theoryCounts = detail?.theoryCounts ?? {
    all: detail?.theories.length ?? 0,
    holding: (detail?.theories ?? []).filter((t) => t.verdict === "holding").length,
    confirmed: (detail?.theories ?? []).filter((t) => t.verdict === "confirmed").length,
    sunk: (detail?.theories ?? []).filter((t) => t.verdict === "sunk").length,
  };

  const heroThumbUrl = latestAiredEpisode?.attachedVideo?.thumbnailUrl ?? null;
  const currentSeasonMeta = series?.seasons.find((s) => s.number === selectedSeason) ?? series?.seasons[0];

  return (
    <CreatorShell surface="series" register="series" accentColor={series?.accentColor}>
      <div className="cp-container we-page">
        {error && <div className="cp-error">{error}</div>}
        {!detail || !series ? (
          <p className="cp-muted">Loading series…</p>
        ) : (
          <>
            <div className="we-back-bar">
              <Link to="/series" className="cp-back-link">
                &larr; All series
              </Link>
            </div>

            {/* Detail Top Hero Split */}
            <section className="we-detail-hero">
              <div className="we-detail-main">
                {heroThumbUrl && (
                  <div className="we-detail-mob-banner">
                    <img src={heroThumbUrl} alt={series.title} className="we-media-img" />
                  </div>
                )}

                <div className="we-detail-badges">
                  <span className="we-genre-tag">{series.genre}</span>
                  <span className={`we-status-pill is-${detailStatus}`}>
                    {detailStatus === "airing"
                      ? `■ SEASON ${currentSeasonMeta?.number ?? 1} · AIRING`
                      : detailStatus === "complete"
                        ? `✓ SEASON ${currentSeasonMeta?.number ?? 1} · COMPLETE`
                        : `SEASON ${currentSeasonMeta?.number ?? 1} · PREMIERING`}
                  </span>
                </div>

                <h1 className="we-detail-title">{series.title}</h1>
                <p className="we-detail-tagline">{series.tagline}</p>
                <p className="we-detail-desc">{series.description}</p>

                <div className="we-detail-creator">
                  <span className="we-monogram" aria-hidden="true">
                    {getInitials(detail.creator.name)}
                  </span>
                  <span className="we-creator-text">
                    Created by <strong>{detail.creator.name}</strong>
                    {series.creatorStudioLabel ? ` · ${series.creatorStudioLabel}` : ""}
                  </span>
                </div>

                <div className="we-detail-actions">
                  <button
                    type="button"
                    className={`cp-btn ${detail.viewerFollowing ? "we-btn-following" : "cp-btn-primary"}`}
                    onClick={handleFollow}
                    disabled={!data.session.profileId}
                  >
                    {detail.viewerFollowing ? "✓ Following" : "+ Follow series"}
                  </button>
                  <button type="button" className="cp-btn" onClick={jumpToRecap}>
                    Your recap
                  </button>
                  {detail.isCreator && (
                    <button
                      type="button"
                      className={`cp-btn ${showCreatorDrawer ? "cp-btn-primary" : ""}`}
                      onClick={() => setShowCreatorDrawer((v) => !v)}
                    >
                      {showCreatorDrawer ? "Close studio" : "Creator studio"}
                    </button>
                  )}
                  <span className="we-followers-mono we-detail-followers">
                    <strong>{series.followerCount.toLocaleString("en-US")}</strong> followers
                  </span>
                </div>

                <div className="we-spec-strip">
                  <div className="we-spec-cell">
                    <span className="we-spec-label">RELEASES</span>
                    <strong>{series.releaseSchedule}</strong>
                  </div>
                  <div className="we-spec-cell">
                    <span className="we-spec-label">TYPICAL LENGTH</span>
                    <strong className="cp-mono">~{series.typicalLengthMinutes} min</strong>
                  </div>
                  <div className="we-spec-cell">
                    <span className="we-spec-label">AIRED</span>
                    <strong className="cp-mono">
                      {airedCount} of {allEpisodes.length}
                    </strong>
                  </div>
                  <div className="we-spec-cell">
                    <span className="we-spec-label">SAVES</span>
                    <strong className={series.savesCarryOver ? "we-text-ok" : ""}>
                      {series.savesCarryOver ? "✓ Carry over" : "Standalone"}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Right Column: Preview frame + Next Episode Drop */}
              <aside className="we-detail-drop">
                <div className="we-drop-preview">
                  {heroThumbUrl ? (
                    <img src={heroThumbUrl} alt={latestAiredEpisode?.title ?? series.title} className="we-media-img" />
                  ) : (
                    <div className="we-drop-preview-placeholder">
                      <span className="we-drop-preview-kicker">
                        {latestAiredEpisode
                          ? `LATEST · E${String(latestAiredEpisode.episodeNumber).padStart(2, "0")}`
                          : `SEASON ${currentSeasonMeta?.number ?? 1}`}
                      </span>
                      <span className="we-drop-preview-code">
                        {latestAiredEpisode
                          ? String(latestAiredEpisode.episodeNumber).padStart(2, "0")
                          : `S${currentSeasonMeta?.number ?? 1}`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="we-drop-body">
                  {detail.nextEpisode ? (
                    <>
                      <div className="we-drop-top">
                        <span className="we-drop-kicker">NEXT EPISODE DROP</span>
                        <span className="we-drop-shortdate">{formatShortWeekdayMonthDay(detail.nextEpisode.airsAt)}</span>
                      </div>
                      <h2 className="we-drop-title">
                        <span className="we-ep-code">
                          E{String(detail.nextEpisode.episodeNumber).padStart(2, "0")}
                        </span>
                        <span>{detail.nextEpisode.title}</span>
                      </h2>

                      <div className="we-drop-clock" aria-label="Countdown to next episode">
                        <div className="we-drop-clock-cell">
                          <strong>{nextCountdown.days}</strong>
                          <span>DAYS</span>
                        </div>
                        <div className="we-drop-clock-cell">
                          <strong>{nextCountdown.hours}</strong>
                          <span>HRS</span>
                        </div>
                        <div className="we-drop-clock-cell">
                          <strong>{nextCountdown.minutes}</strong>
                          <span>MIN</span>
                        </div>
                        <div className="we-drop-clock-cell is-sec">
                          <strong>{nextCountdown.seconds}</strong>
                          <span>SEC</span>
                        </div>
                      </div>

                      <div className="we-drop-sub">Drops {formatDropDateTime(detail.nextEpisode.airsAt)}</div>

                      {detail.nextEpisode.cliffhangerTeaser && (
                        <div className="we-cliffhanger-box">
                          <span className="we-cliffhanger-kicker">CLIFFHANGER</span>
                          <p>&ldquo;{detail.nextEpisode.cliffhangerTeaser}&rdquo;</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="we-drop-empty">
                      <span className="we-drop-kicker">SEASON STATUS</span>
                      <p>
                        All announced episodes have aired. Follow to get notified when the next chapter is scheduled.
                      </p>
                    </div>
                  )}
                </div>
              </aside>
            </section>

            {/* Creator Studio Drawer */}
            {detail.isCreator && showCreatorDrawer && (
              <div className="cp-grid-2 we-studio-drawer">
                <form className="cp-card cp-card-accent" onSubmit={handleAddEpisode}>
                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Add Episode
                  </h2>
                  <div className="cp-form-grid">
                    <div className="cp-field">
                      <label className="cp-label">Season</label>
                      <input
                        className="cp-input"
                        type="number"
                        min={1}
                        value={epForm.seasonNumber}
                        onChange={(e) => setEpForm({ ...epForm, seasonNumber: e.target.value })}
                      />
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Episode #</label>
                      <input
                        className="cp-input"
                        type="number"
                        min={1}
                        value={epForm.episodeNumber}
                        onChange={(e) => setEpForm({ ...epForm, episodeNumber: e.target.value })}
                      />
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Status</label>
                      <select
                        className="cp-select"
                        value={epForm.status}
                        onChange={(e) => setEpForm({ ...epForm, status: e.target.value as "aired" | "scheduled" })}
                      >
                        <option value="aired">Aired (live now)</option>
                        <option value="scheduled">Scheduled (upcoming)</option>
                      </select>
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Air date/time</label>
                      <input
                        className="cp-input"
                        type="datetime-local"
                        value={epForm.airsAt}
                        onChange={(e) => setEpForm({ ...epForm, airsAt: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Episode title</label>
                    <input
                      className="cp-input"
                      required
                      value={epForm.title}
                      onChange={(e) => setEpForm({ ...epForm, title: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Synopsis</label>
                    <textarea
                      className="cp-textarea"
                      required
                      value={epForm.synopsis}
                      onChange={(e) => setEpForm({ ...epForm, synopsis: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Cliffhanger teaser (optional)</label>
                    <input
                      className="cp-input"
                      value={epForm.cliffhangerTeaser}
                      onChange={(e) => setEpForm({ ...epForm, cliffhangerTeaser: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Recap line (optional)</label>
                    <input
                      className="cp-input"
                      value={epForm.recapSummary}
                      onChange={(e) => setEpForm({ ...epForm, recapSummary: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Attach Foundry video / devlog (optional)</label>
                    <select
                      className="cp-select"
                      value={epForm.videoId}
                      onChange={(e) => setEpForm({ ...epForm, videoId: e.target.value })}
                    >
                      <option value="">No attached video</option>
                      {studioVideos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title} ({v.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="cp-field">
                    <label className="cp-row" style={{ cursor: "pointer", fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={epForm.withholdTitleUntilPreviousAirs}
                        onChange={(e) => setEpForm({ ...epForm, withholdTitleUntilPreviousAirs: e.target.checked })}
                      />
                      Withhold episode title until the previous episode airs
                    </label>
                  </div>
                  <button type="submit" className="cp-btn cp-btn-primary">
                    Save episode
                  </button>
                </form>

                <form className="cp-card" onSubmit={handleCreatePoll}>
                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Open Cliffhanger Poll
                  </h2>
                  <div className="cp-field">
                    <label className="cp-label">After Episode #</label>
                    <input
                      className="cp-input"
                      type="number"
                      min={1}
                      value={pollForm.episodeNumber}
                      onChange={(e) => setPollForm({ ...pollForm, episodeNumber: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Cliffhanger beat</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="A light comes on in the lighthouse."
                      value={pollForm.prompt}
                      onChange={(e) => setPollForm({ ...pollForm, prompt: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Question</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="Who lit it? Vote before Friday."
                      value={pollForm.question}
                      onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Choices (comma separated)</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="Option one, Option two, Option three"
                      value={pollForm.options}
                      onChange={(e) => setPollForm({ ...pollForm, options: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="cp-btn cp-btn-primary">
                    Publish poll
                  </button>
                </form>
              </div>
            )}

            {/* Mobile 3-Tab Switcher (hidden on desktop) */}
            <nav className="we-mobile-tabs" role="tablist" aria-label="Series sections">
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "episodes"}
                className={`we-mobile-tab ${mobileTab === "episodes" ? "is-active" : ""}`}
                onClick={() => setMobileTab("episodes")}
              >
                Episodes
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "theories"}
                className={`we-mobile-tab ${mobileTab === "theories" ? "is-active" : ""}`}
                onClick={() => setMobileTab("theories")}
              >
                Theories
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "poll"}
                className={`we-mobile-tab ${mobileTab === "poll" ? "is-active" : ""}`}
                onClick={() => setMobileTab("poll")}
              >
                <span>Poll &amp; Recap</span>
                {detail.activePoll?.status === "open" && <span className="we-tab-dot" aria-hidden="true" />}
              </button>
            </nav>

            <div className="we-detail-sections" data-mobile-tab={mobileTab}>
              {/* Episodes Section */}
              <section className="we-episodes-section" aria-label="Episodes">
                <div className="we-section-head">
                  <div className="we-section-head-left">
                    <h2>Episodes</h2>
                    <div className="we-season-wrap">
                      <span className="we-season-label">SEASON</span>
                      {series.seasons.length > 1 ? (
                        <select
                          aria-label="Select season"
                          className="we-season-select"
                          value={selectedSeason}
                          onChange={(e) => setSelectedSeason(Number(e.target.value))}
                        >
                          {series.seasons.map((season) => (
                            <option key={season.number} value={season.number}>
                              Season {season.number} · {season.status[0]!.toUpperCase() + season.status.slice(1)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="we-season-pill">
                          Season {currentSeasonMeta?.number ?? 1} ·{" "}
                          {currentSeasonMeta?.status
                            ? currentSeasonMeta.status[0]!.toUpperCase() + currentSeasonMeta.status.slice(1)
                            : "Airing"}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="we-progress-summary">
                    <span className="we-progress-kicker">YOUR PROGRESS</span>
                    <strong>
                      {completedCount} of {airedCount} aired · Through Ep {highestCompletedEp}
                    </strong>
                  </div>
                </div>

                {seasonTrackItems.length > 0 && (
                  <div className="we-detail-track">
                    <SegmentedEpisodeTrack items={seasonTrackItems} showLabels />
                  </div>
                )}

                {seasonEpisodes.length === 0 ? (
                  <div className="cp-empty-row">
                    <span className="cp-muted" style={{ fontSize: 13 }}>
                      No episodes added to this season yet.
                    </span>
                  </div>
                ) : (
                  <>
                    {airedSeasonEpisodes.length > 0 && (
                      <div className="we-ep-grid">
                        {airedSeasonEpisodes.map((ep) => {
                          const isPlaying = openVideoEpId === ep.id && Boolean(ep.attachedVideo?.playbackUrl);
                          const hasVideo = Boolean(ep.attachedVideo?.playbackUrl);
                          const playHref = resolvePlayHref(ep, series);
                          const isNew = !ep.completed && ep.id === firstUnplayedAiredId;
                          const epCode = `E${String(ep.episodeNumber).padStart(2, "0")}`;

                          return (
                            <article key={ep.id} className={`we-ep-card ${isNew ? "is-new" : ""}`}>
                              <div className="we-ep-media">
                                {isPlaying && ep.attachedVideo?.playbackUrl ? (
                                  <div className="we-inline-player">
                                    <div className="we-inline-player-top">
                                      <span className="we-playing-tag">■ PLAYING · {epCode}</span>
                                      <button
                                        type="button"
                                        className="we-inline-close"
                                        aria-label={`Close video for ${ep.title}`}
                                        onClick={() => setOpenVideoEpId(null)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                    <FoundryVideoPlayer
                                      src={ep.attachedVideo.playbackUrl}
                                      poster={ep.attachedVideo.thumbnailUrl}
                                      title={ep.attachedVideo.title}
                                    />
                                  </div>
                                ) : hasVideo && ep.attachedVideo ? (
                                  <button
                                    type="button"
                                    className="we-media-trigger"
                                    aria-label={`Play video for ${ep.title}`}
                                    onClick={() => setOpenVideoEpId(ep.id)}
                                  >
                                    {ep.attachedVideo.thumbnailUrl ? (
                                      <img
                                        src={ep.attachedVideo.thumbnailUrl}
                                        alt={ep.title}
                                        className="we-media-img"
                                      />
                                    ) : (
                                      <div className="we-ep-novideo">
                                        <span className="we-ep-watermark">
                                          {String(ep.episodeNumber).padStart(2, "0")}
                                        </span>
                                      </div>
                                    )}
                                    <span className="we-play-square" aria-hidden="true">
                                      ▶
                                    </span>
                                    <span className="we-video-tag">VIDEO</span>
                                  </button>
                                ) : (
                                  <div className="we-ep-novideo">
                                    <span className="we-ep-novideo-tag">
                                      {playHref ? "PLAYABLE CHAPTER · NO VIDEO" : "EPISODE CHAPTER · NO VIDEO"}
                                    </span>
                                    <span className="we-ep-watermark">
                                      {String(ep.episodeNumber).padStart(2, "0")}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="we-ep-body">
                                <div className="we-ep-meta-top">
                                  <span className="we-ep-code-muted">{epCode}</span>
                                  {ep.completed ? (
                                    <span className="we-ep-state is-played">PLAYED</span>
                                  ) : isNew ? (
                                    <span className="we-ep-state is-new">NEW</span>
                                  ) : (
                                    <span className="we-ep-state">AIRED</span>
                                  )}
                                </div>

                                <h3 className="we-ep-title">{ep.title}</h3>
                                <p className="we-ep-synopsis">{ep.synopsis}</p>

                                <div className="we-ep-date-row">
                                  <span>
                                    Aired {formatDropDate(ep.airsAt)} · {ep.durationMinutes} min
                                  </span>
                                  {isPlaying && ep.attachedVideo && (
                                    <Link
                                      to={`/watch/${encodeURIComponent(ep.attachedVideo.id)}`}
                                      className="we-watch-link"
                                    >
                                      Watch page &rarr;
                                    </Link>
                                  )}
                                </div>

                                <div className="we-ep-actions">
                                  {playHref ? (
                                    /^https?:\/\//i.test(playHref) ? (
                                      <a
                                        href={playHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className={`cp-btn cp-btn-sm ${isNew ? "cp-btn-primary" : ""}`}
                                      >
                                        Play chapter
                                      </a>
                                    ) : (
                                      <Link
                                        to={playHref}
                                        className={`cp-btn cp-btn-sm ${isNew ? "cp-btn-primary" : ""}`}
                                      >
                                        Play chapter
                                      </Link>
                                    )
                                  ) : hasVideo ? (
                                    <button
                                      type="button"
                                      className={`cp-btn cp-btn-sm ${isNew && !isPlaying ? "cp-btn-primary" : ""}`}
                                      onClick={() => setOpenVideoEpId((prev) => (prev === ep.id ? null : ep.id))}
                                    >
                                      {isPlaying ? "Close video" : "Watch video"}
                                    </button>
                                  ) : null}

                                  {data.session.profileId && (
                                    <button
                                      type="button"
                                      className={`cp-btn cp-btn-sm ${ep.completed ? "we-btn-played" : ""}`}
                                      onClick={() => handleToggleEpisodePlayed(ep.id, Boolean(ep.completed))}
                                    >
                                      {ep.completed ? "✓ Played" : "Mark played"}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}

                    {upcomingSeasonEpisodes.length > 0 && (
                      <div className="we-upcoming-grid">
                        {upcomingSeasonEpisodes.map((ep, idx) => {
                          const isNext = detail.nextEpisode?.id === ep.id || idx === 0;
                          const isWithheld =
                            !detail.isCreator &&
                            ep.withholdTitleUntilPreviousAirs &&
                            ep.title.toLowerCase().includes("withheld");
                          const isFinale =
                            !isNext &&
                            seasonEpisodes.length >= 3 &&
                            ep.episodeNumber === maxSeasonEpNumber;
                          const epCode = `E${String(ep.episodeNumber).padStart(2, "0")}`;

                          return (
                            <div
                              key={ep.id}
                              className={`we-upcoming-card ${isNext ? "is-next" : ""} ${isWithheld ? "is-withheld" : ""}`}
                            >
                              <div className={`we-upcoming-code ${isNext ? "is-next" : ""}`}>{epCode}</div>
                              <div className="we-upcoming-info">
                                <span className={`we-upcoming-kicker ${isNext ? "is-next" : ""}`}>
                                  {isNext ? "UP NEXT" : isFinale ? "SEASON FINALE" : "UPCOMING"} ·{" "}
                                  {formatDropDateTime(ep.airsAt).toUpperCase()}
                                </span>
                                <strong className={`we-upcoming-title ${isWithheld ? "is-withheld" : ""}`}>
                                  {isWithheld ? `🔒 ${ep.title}` : ep.title}
                                </strong>
                              </div>
                              <div className="we-upcoming-right">
                                {isNext && <span className="we-upcoming-drops-kicker">DROPS IN</span>}
                                <span className={`we-upcoming-delta ${isNext ? "is-next" : ""}`}>
                                  {formatDetailedDelta(ep.airsAt, nowMs)}
                                </span>
                                {detail.isCreator && (
                                  <button
                                    type="button"
                                    className="cp-btn cp-btn-primary cp-btn-sm"
                                    onClick={() => handleAirEpisode(ep.id)}
                                  >
                                    Air now
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* Between Episodes Divider (Desktop) */}
              <div className="we-between-divider" aria-hidden="true">
                <span>BETWEEN EPISODES</span>
                <span>
                  {latestAiredEpisode
                    ? `E${String(latestAiredEpisode.episodeNumber).padStart(2, "0")} AIRED`
                    : "PREMIERE"}
                  {detail.nextEpisode
                    ? ` · E${String(detail.nextEpisode.episodeNumber).padStart(2, "0")} IN ${formatDetailedDelta(detail.nextEpisode.airsAt, nowMs).toUpperCase()}`
                    : ""}
                </span>
              </div>

              {/* Community Split: Theory Board + Right Rail (Cliffhanger Poll & Your Recap) */}
              <div className="we-community-grid">
                {/* Left: Theory Board */}
                <section className="we-theories-col" aria-label="Theory Board">
                  <div className="we-theories-head">
                    <div className="we-theories-head-title">
                      <h2>Theory Board</h2>
                      <span className="we-dir-count">
                        {theoryCounts.all} {theoryCounts.all === 1 ? "theory" : "theories"}
                      </span>
                    </div>
                    {data.session.profileId && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-primary cp-btn-sm"
                        onClick={() => setShowTheoryComposer((v) => !v)}
                      >
                        {showTheoryComposer ? "Cancel" : "+ Submit a theory"}
                      </button>
                    )}
                  </div>

                  {/* Spoiler Shield Bar */}
                  <div className="we-shield-bar">
                    <div className="we-shield-copy">
                      <span className="we-shield-title">
                        Spoiler Shield: <strong>{shieldEnabled ? "On" : "Off"}</strong>
                      </span>
                      <span className="we-shield-meta">
                        {detail.isCreator
                          ? "Creator view · all theories visible"
                          : shieldEnabled
                            ? `Shielding past Ep ${detail.spoilerShield.throughEpisode} · ${detail.spoilerShield.hiddenCount} hidden`
                            : "Showing all episodes"}
                      </span>
                    </div>
                    {!detail.isCreator && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={shieldEnabled}
                        aria-label="Toggle Spoiler Shield"
                        className="cp-switch"
                        onClick={() => setRevealSpoilers((v) => !v)}
                      >
                        <span className="cp-switch-track">
                          <span className="cp-switch-thumb" />
                        </span>
                        <span>{shieldEnabled ? "On" : "Off"}</span>
                      </button>
                    )}
                  </div>

                  {/* Collapsible Theory Composer */}
                  {showTheoryComposer && data.session.profileId && (
                    <form className="cp-card cp-card-accent we-theory-composer" onSubmit={handlePostTheory}>
                      <div className="cp-field">
                        <label className="cp-label">Headline</label>
                        <input
                          className="cp-input"
                          required
                          placeholder="What do you think happened?"
                          value={theoryForm.title}
                          onChange={(e) => setTheoryForm({ ...theoryForm, title: e.target.value })}
                        />
                      </div>
                      <div className="cp-field">
                        <label className="cp-label">Evidence &amp; theory</label>
                        <textarea
                          className="cp-textarea"
                          required
                          placeholder="Cite clues from the episodes you played…"
                          value={theoryForm.body}
                          onChange={(e) => setTheoryForm({ ...theoryForm, body: e.target.value })}
                        />
                      </div>
                      {airedEpisodesAll.length > 0 && (
                        <div className="cp-field">
                          <label className="cp-label">Evidence episodes</label>
                          <div className="we-evidence-picker">
                            {airedEpisodesAll.map((ep) => {
                              const picked = theoryForm.evidenceEpisodes.includes(ep.episodeNumber);
                              return (
                                <button
                                  key={ep.id}
                                  type="button"
                                  className={`we-evidence-chip ${picked ? "is-picked" : ""}`}
                                  onClick={() => toggleEvidenceEp(ep.episodeNumber)}
                                >
                                  E{String(ep.episodeNumber).padStart(2, "0")}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      <div className="cp-row-between">
                        <label className="cp-row" style={{ fontSize: 12.5 }}>
                          <span className="cp-muted">Spoilers through Ep</span>
                          <input
                            className="cp-input"
                            style={{ width: 64, padding: "5px 8px" }}
                            type="number"
                            min={1}
                            max={100}
                            value={theoryForm.spoilerThroughEpisode}
                            onChange={(e) => setTheoryForm({ ...theoryForm, spoilerThroughEpisode: e.target.value })}
                          />
                        </label>
                        <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                          Post theory
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Verdict Filter Tabs */}
                  <div className="we-verdict-tabs" role="tablist" aria-label="Filter theories by verdict">
                    {(
                      [
                        ["all", "All", theoryCounts.all],
                        ["holding", "Holding", theoryCounts.holding],
                        ["confirmed", "Confirmed", theoryCounts.confirmed],
                        ["sunk", "Sunk", theoryCounts.sunk],
                      ] as const
                    ).map(([tab, label, count]) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={verdictFilter === tab}
                        className={`we-verdict-tab ${verdictFilter === tab ? "is-active" : ""}`}
                        onClick={() => setVerdictFilter(tab)}
                      >
                        <span>{label}</span>
                        <span className="we-verdict-count">{count}</span>
                      </button>
                    ))}
                  </div>

                  {/* Theory Cards Grid */}
                  {detail.theories.length > 0 ? (
                    <div className="we-theory-grid">
                      {detail.theories.map((t) => (
                        <article key={t.id} className="we-theory-card">
                          <div className="we-theory-top">
                            <span className={`we-verdict-badge is-${t.verdict}`}>
                              {t.verdict === "confirmed"
                                ? "✓ CONFIRMED"
                                : t.verdict === "sunk"
                                  ? "↓ SUNK"
                                  : "· HOLDING"}
                            </span>
                            <span className="we-theory-ep">THROUGH EP {t.spoilerThroughEpisode}</span>
                          </div>

                          <h3 className="we-theory-title">{t.title}</h3>
                          <p className="we-theory-body">{t.body}</p>

                          {t.evidenceEpisodes.length > 0 && (
                            <div className="we-evidence-row">
                              <span className="we-evidence-label">EVIDENCE</span>
                              {t.evidenceEpisodes.map((epNum) => (
                                <span key={epNum} className="we-evidence-tag">
                                  E{String(epNum).padStart(2, "0")}
                                </span>
                              ))}
                            </div>
                          )}

                          {t.creatorReply && (
                            <div className="we-creator-reply">
                              <div className="we-creator-reply-head">
                                <strong>@{detail.creator.handle}</strong>
                                <span className="we-creator-badge">CREATOR</span>
                              </div>
                              <p>&ldquo;{t.creatorReply}&rdquo;</p>
                            </div>
                          )}

                          {detail.isCreator && editingVerdictId === t.id && (
                            <form className="we-verdict-editor" onSubmit={(e) => handleSaveVerdict(e, t.id)}>
                              <div className="we-verdict-editor-choices">
                                {(["holding", "confirmed", "sunk"] as const).map((v) => (
                                  <button
                                    key={v}
                                    type="button"
                                    className={`cp-btn cp-btn-sm ${verdictDraft.verdict === v ? "cp-btn-primary" : ""}`}
                                    onClick={() => setVerdictDraft((prev) => ({ ...prev, verdict: v }))}
                                  >
                                    {v[0]!.toUpperCase() + v.slice(1)}
                                  </button>
                                ))}
                              </div>
                              <input
                                className="cp-input"
                                placeholder="Optional creator note (shown on the card)"
                                value={verdictDraft.creatorReply}
                                onChange={(e) => setVerdictDraft((prev) => ({ ...prev, creatorReply: e.target.value }))}
                              />
                              <div className="cp-row">
                                <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                                  Save verdict
                                </button>
                                <button
                                  type="button"
                                  className="cp-btn cp-btn-sm"
                                  onClick={() => setEditingVerdictId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}

                          <div className="we-theory-foot">
                            <div className="we-theory-foot-left">
                              <button
                                type="button"
                                className={`we-upvote-btn ${t.viewerVoted ? "is-voted" : ""}`}
                                onClick={() => handleTheoryVote(t.id)}
                                disabled={!data.session.profileId}
                              >
                                <span aria-hidden="true">▲</span>
                                <span>{t.voteCount.toLocaleString("en-US")}</span>
                              </button>
                              <span className="we-theory-author">@{t.authorHandle}</span>
                            </div>

                            {detail.isCreator && (
                              <button
                                type="button"
                                className="cp-btn cp-btn-sm cp-btn-ghost"
                                onClick={() => openVerdictEditor(t)}
                              >
                                {editingVerdictId === t.id ? "Close" : "Verdict"}
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : detail.spoilerShield.hiddenCount === 0 ? (
                    <div className="we-empty-card">
                      {verdictFilter === "all"
                        ? "No theories submitted yet."
                        : `No ${verdictFilter} theories visible yet.`}
                    </div>
                  ) : null}

                  {/* Shielded Theories Banner */}
                  {detail.spoilerShield.hiddenCount > 0 && (
                    <div className="we-shield-notice">
                      <div className="we-shield-notice-copy">
                        <strong>
                          {detail.spoilerShield.hiddenCount}{" "}
                          {detail.spoilerShield.hiddenCount === 1 ? "theory" : "theories"} past Ep{" "}
                          {detail.spoilerShield.throughEpisode}{" "}
                          {detail.spoilerShield.hiddenCount === 1 ? "is" : "are"} shielded
                        </strong>
                        <span>
                          Tagged past your progress. Mark the episode played to unlock it, or reveal now.
                        </span>
                      </div>
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm"
                        onClick={() => setRevealSpoilers(true)}
                      >
                        Reveal anyway
                      </button>
                    </div>
                  )}
                </section>

                {/* Right Rail: Cliffhanger Poll + Spoiler-safe Your Recap */}
                <aside className="we-community-rail" aria-label="Poll and recap">
                  {detail.activePoll && (
                    <section className="we-poll-card">
                      <div className="we-poll-head">
                        <span className="we-poll-kicker">CLIFFHANGER POLL</span>
                        <span className="we-poll-close-time">
                          {detail.activePoll.closesAt
                            ? `CLOSES IN ${formatDetailedDelta(detail.activePoll.closesAt, nowMs).toUpperCase()}`
                            : `EPISODE ${detail.activePoll.episodeNumber}`}
                        </span>
                      </div>

                      <h3 className="we-poll-question">{detail.activePoll.question}</h3>
                      {detail.activePoll.prompt &&
                        detail.activePoll.prompt.trim().toLowerCase() !==
                          detail.activePoll.question.trim().toLowerCase() && (
                          <p className="we-poll-prompt">{detail.activePoll.prompt}</p>
                        )}

                      <div className="we-poll-options">
                        {detail.activePoll.options.map((opt) => {
                          const count = detail.activePoll!.counts[opt.id] ?? 0;
                          const pct = detail.activePoll!.totalVotes
                            ? Math.round((count / detail.activePoll!.totalVotes) * 100)
                            : 0;
                          const selected = detail.activePoll!.viewerOptionId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className={`cp-poll-option ${selected ? "is-selected" : ""}`}
                              onClick={() => handlePollVote(detail.activePoll!.id, opt.id)}
                              disabled={!data.session.profileId || detail.activePoll!.status !== "open"}
                            >
                              <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                              <div className="cp-poll-option-body">
                                <span>{opt.label}</span>
                                <strong className="cp-mono">{pct}%</strong>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="we-poll-foot">
                        <span>{detail.activePoll.totalVotes.toLocaleString("en-US")} votes</span>
                        <span>
                          {!data.session.profileId
                            ? "Sign in to vote."
                            : detail.activePoll.viewerOptionId
                              ? "Vote recorded."
                              : "Choose one to vote."}
                        </span>
                      </div>
                    </section>
                  )}

                  <section id="recap" className="we-recap-card">
                    <div className="we-recap-head">
                      <span className="we-recap-kicker">YOUR RECAP</span>
                      <span className="we-recap-scope">
                        {detail.isCreator || !shieldEnabled
                          ? "All aired · unlocked"
                          : `Through Ep ${highestCompletedEp} · spoiler-safe`}
                      </span>
                    </div>

                    {detail.recapItems.length > 0 ? (
                      <div className="we-recap-list">
                        {detail.recapItems.map((item) => (
                          <div key={item.episodeNumber} className="we-recap-item">
                            <div className="we-recap-item-head">
                              <span className="we-ep-code">E{String(item.episodeNumber).padStart(2, "0")}</span>
                              <strong>{item.title}</strong>
                            </div>
                            <p>{item.summary}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      !detail.nextLockedRecap && (
                        <p className="we-recap-empty">
                          Mark aired episodes played above to unlock your spoiler-safe chapter recap.
                        </p>
                      )
                    )}

                    {detail.nextLockedRecap && (
                      <div className="we-recap-locked">
                        <span aria-hidden="true">🔒</span>
                        <span>
                          <strong>
                            E{String(detail.nextLockedRecap.episodeNumber).padStart(2, "0")}{" "}
                            {detail.nextLockedRecap.title}
                          </strong>{" "}
                          · mark it played to unlock this recap.
                        </span>
                      </div>
                    )}
                  </section>
                </aside>
              </div>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
