import { Link } from "../../components/ApplicationNavigation";
import { FoundryVideoPlayer } from "../../video/FoundryVideoPlayer";
import { formatCountdownParts } from "../CreatorShell";
import type { EpisodicSeriesSummary } from "../api";
import {
  buildFallbackTrack,
  deriveSeriesStatus,
  formatDropDateTime,
  formatShortMonthDay,
  getInitials,
  getViewerProgressCopy,
} from "./helpers";
import { SegmentedEpisodeTrack } from "./SegmentedEpisodeTrack";

interface SeriesFeaturedCardProps {
  featured: EpisodicSeriesSummary;
  nowMs: number;
  videoOpen: boolean;
  setVideoOpen: (open: boolean) => void;
}

export function SeriesFeaturedCard({
  featured,
  nowMs,
  videoOpen,
  setVideoOpen,
}: SeriesFeaturedCardProps) {
  const featuredStatus = deriveSeriesStatus(featured);
  const featuredTrack = buildFallbackTrack(featured);
  const featuredCountdown = formatCountdownParts(featured.nextEpisode?.airsAt ?? null, nowMs);
  const featuredProgress = getViewerProgressCopy(
    featured.airedEpisodeCount,
    featured.viewerCompletedCount ?? 0,
    featured.viewerHighestCompletedEpisodeNumber ?? 0,
    featuredStatus,
  );
  const featuredSeasonNum =
    featured.seasons.length > 0
      ? Math.max(...featured.seasons.map((season) => season.number))
      : 1;

  return (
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
            {videoOpen && featured.latestAiredEpisode?.attachedVideo?.playbackUrl ? (
              <div className="we-inline-player">
                <div className="we-inline-player-top">
                  <span className="we-playing-tag">
                    ■ PLAYING · E{String(featured.latestAiredEpisode.episodeNumber).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    className="we-inline-close"
                    aria-label="Close episode preview"
                    onClick={() => setVideoOpen(false)}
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
                onClick={() => setVideoOpen(true)}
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
                <span className={`we-track-progress is-${featuredProgress.tone}`}>
                  {featuredProgress.label.toUpperCase()}
                </span>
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
  );
}
