import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import { FoundryVideoPlayer } from "../../video/FoundryVideoPlayer";
import type {
  EpisodicEpisode,
  EpisodicSeries,
  EpisodicSeriesDetail,
  EpisodicSeriesTrackItem,
} from "../api";
import {
  formatDetailedDelta,
  formatDropDate,
  formatDropDateTime,
  resolvePlayHref,
} from "./helpers";
import { SegmentedEpisodeTrack } from "./SegmentedEpisodeTrack";

interface SeriesEpisodesSectionProps {
  detail: EpisodicSeriesDetail;
  series: EpisodicSeries;
  selectedSeason: number;
  setSelectedSeason: (season: number) => void;
  currentSeasonMeta: EpisodicSeries["seasons"][number] | undefined;
  completedCount: number;
  airedCount: number;
  highestCompletedEp: number;
  seasonTrackItems: EpisodicSeriesTrackItem[];
  seasonEpisodes: EpisodicEpisode[];
  airedSeasonEpisodes: EpisodicEpisode[];
  upcomingSeasonEpisodes: EpisodicEpisode[];
  firstUnplayedAiredId: string | null;
  maxSeasonEpNumber: number;
  openVideoEpId: string | null;
  setOpenVideoEpId: React.Dispatch<React.SetStateAction<string | null>>;
  viewerProfileId: string | null | undefined;
  nowMs: number;
  onToggleEpisodePlayed: (episodeId: string, currentlyCompleted: boolean) => void;
  onAirEpisode: (episodeId: string) => void;
}

export function SeriesEpisodesSection({
  detail,
  series,
  selectedSeason,
  setSelectedSeason,
  currentSeasonMeta,
  completedCount,
  airedCount,
  highestCompletedEp,
  seasonTrackItems,
  seasonEpisodes,
  airedSeasonEpisodes,
  upcomingSeasonEpisodes,
  firstUnplayedAiredId,
  maxSeasonEpNumber,
  openVideoEpId,
  setOpenVideoEpId,
  viewerProfileId,
  nowMs,
  onToggleEpisodePlayed,
  onAirEpisode,
}: SeriesEpisodesSectionProps) {
  return (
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

                        {viewerProfileId && (
                          <button
                            type="button"
                            className={`cp-btn cp-btn-sm ${ep.completed ? "we-btn-played" : ""}`}
                            onClick={() => onToggleEpisodePlayed(ep.id, Boolean(ep.completed))}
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
                          onClick={() => onAirEpisode(ep.id)}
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
  );
}
