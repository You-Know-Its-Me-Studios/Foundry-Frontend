import type { EpisodicEpisode, EpisodicSeries, EpisodicSeriesDetail } from "../api";
import {
  formatDropDateTime,
  formatShortWeekdayMonthDay,
  getInitials,
  type SeriesLifecycle,
} from "./helpers";

interface SeriesDetailHeroProps {
  detail: EpisodicSeriesDetail;
  series: EpisodicSeries;
  detailStatus: SeriesLifecycle;
  currentSeasonNumber: number;
  heroThumbUrl: string | null;
  latestAiredEpisode: EpisodicEpisode | null;
  airedCount: number;
  totalEpisodeCount: number;
  nextCountdown: { days: string; hours: string; minutes: string; seconds: string };
  viewerProfileId: string | null | undefined;
  showCreatorDrawer: boolean;
  onFollow: () => void;
  onJumpToRecap: () => void;
  onToggleCreatorDrawer: () => void;
}

export function SeriesDetailHero({
  detail,
  series,
  detailStatus,
  currentSeasonNumber,
  heroThumbUrl,
  latestAiredEpisode,
  airedCount,
  totalEpisodeCount,
  nextCountdown,
  viewerProfileId,
  showCreatorDrawer,
  onFollow,
  onJumpToRecap,
  onToggleCreatorDrawer,
}: SeriesDetailHeroProps) {
  return (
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
              ? `■ SEASON ${currentSeasonNumber} · AIRING`
              : detailStatus === "complete"
                ? `✓ SEASON ${currentSeasonNumber} · COMPLETE`
                : `SEASON ${currentSeasonNumber} · PREMIERING`}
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
            onClick={onFollow}
            disabled={!viewerProfileId}
          >
            {detail.viewerFollowing ? "✓ Following" : "+ Follow series"}
          </button>
          <button type="button" className="cp-btn" onClick={onJumpToRecap}>
            Your recap
          </button>
          {detail.isCreator && (
            <button
              type="button"
              className={`cp-btn ${showCreatorDrawer ? "cp-btn-primary" : ""}`}
              onClick={onToggleCreatorDrawer}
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
              {airedCount} of {totalEpisodeCount}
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
                  : `SEASON ${currentSeasonNumber}`}
              </span>
              <span className="we-drop-preview-code">
                {latestAiredEpisode
                  ? String(latestAiredEpisode.episodeNumber).padStart(2, "0")
                  : `S${currentSeasonNumber}`}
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
  );
}
