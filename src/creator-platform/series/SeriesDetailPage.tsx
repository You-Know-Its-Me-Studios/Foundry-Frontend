import { useParams } from "react-router-dom";
import { useApp } from "../../app/state";
import { Link } from "../../components/ApplicationNavigation";
import { CreatorShell } from "../CreatorShell";
import { formatDetailedDelta } from "./helpers";
import { SeriesCommunityRail } from "./SeriesCommunityRail";
import { SeriesCreatorDrawer } from "./SeriesCreatorDrawer";
import { SeriesDetailHero } from "./SeriesDetailHero";
import { SeriesEpisodesSection } from "./SeriesEpisodesSection";
import { SeriesTheoryBoard } from "./SeriesTheoryBoard";
import { useSeriesDetail } from "./useSeriesDetail";

export function EpisodicSeriesDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const viewerProfileId = data.session.profileId;
  const ctrl = useSeriesDetail(slug);
  const { detail, series } = ctrl;

  return (
    <CreatorShell surface="series" register="series" accentColor={series?.accentColor}>
      <div className="cp-container we-page">
        {ctrl.error && <div className="cp-error">{ctrl.error}</div>}
        {!detail || !series ? (
          <p className="cp-muted">Loading series…</p>
        ) : (
          <>
            <div className="we-back-bar">
              <Link to="/series" className="cp-back-link">
                &larr; All series
              </Link>
            </div>

            <SeriesDetailHero
              detail={detail}
              series={series}
              detailStatus={ctrl.detailStatus}
              currentSeasonNumber={ctrl.currentSeasonMeta?.number ?? 1}
              heroThumbUrl={ctrl.heroThumbUrl}
              latestAiredEpisode={ctrl.latestAiredEpisode}
              airedCount={ctrl.airedCount}
              totalEpisodeCount={ctrl.allEpisodes.length}
              nextCountdown={ctrl.nextCountdown}
              viewerProfileId={viewerProfileId}
              showCreatorDrawer={ctrl.showCreatorDrawer}
              onFollow={ctrl.handleFollow}
              onJumpToRecap={ctrl.jumpToRecap}
              onToggleCreatorDrawer={() => ctrl.setShowCreatorDrawer((v) => !v)}
            />

            {detail.isCreator && ctrl.showCreatorDrawer && (
              <SeriesCreatorDrawer
                epForm={ctrl.epForm}
                setEpForm={ctrl.setEpForm}
                pollForm={ctrl.pollForm}
                setPollForm={ctrl.setPollForm}
                studioVideos={ctrl.studioVideos}
                onAddEpisode={ctrl.handleAddEpisode}
                onCreatePoll={ctrl.handleCreatePoll}
              />
            )}

            {/* Mobile 3-Tab Switcher (hidden on desktop) */}
            <nav className="we-mobile-tabs" role="tablist" aria-label="Series sections">
              <button
                type="button"
                role="tab"
                aria-selected={ctrl.mobileTab === "episodes"}
                className={`we-mobile-tab ${ctrl.mobileTab === "episodes" ? "is-active" : ""}`}
                onClick={() => ctrl.setMobileTab("episodes")}
              >
                Episodes
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={ctrl.mobileTab === "theories"}
                className={`we-mobile-tab ${ctrl.mobileTab === "theories" ? "is-active" : ""}`}
                onClick={() => ctrl.setMobileTab("theories")}
              >
                Theories
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={ctrl.mobileTab === "poll"}
                className={`we-mobile-tab ${ctrl.mobileTab === "poll" ? "is-active" : ""}`}
                onClick={() => ctrl.setMobileTab("poll")}
              >
                <span>Poll &amp; Recap</span>
                {detail.activePoll?.status === "open" && <span className="we-tab-dot" aria-hidden="true" />}
              </button>
            </nav>

            <div className="we-detail-sections" data-mobile-tab={ctrl.mobileTab}>
              <SeriesEpisodesSection
                detail={detail}
                series={series}
                selectedSeason={ctrl.selectedSeason}
                setSelectedSeason={ctrl.setSelectedSeason}
                currentSeasonMeta={ctrl.currentSeasonMeta}
                completedCount={ctrl.completedCount}
                airedCount={ctrl.airedCount}
                highestCompletedEp={ctrl.highestCompletedEp}
                seasonTrackItems={ctrl.seasonTrackItems}
                seasonEpisodes={ctrl.seasonEpisodes}
                airedSeasonEpisodes={ctrl.airedSeasonEpisodes}
                upcomingSeasonEpisodes={ctrl.upcomingSeasonEpisodes}
                firstUnplayedAiredId={ctrl.firstUnplayedAiredId}
                maxSeasonEpNumber={ctrl.maxSeasonEpNumber}
                openVideoEpId={ctrl.openVideoEpId}
                setOpenVideoEpId={ctrl.setOpenVideoEpId}
                viewerProfileId={viewerProfileId}
                nowMs={ctrl.nowMs}
                onToggleEpisodePlayed={ctrl.handleToggleEpisodePlayed}
                onAirEpisode={ctrl.handleAirEpisode}
              />

              {/* Between Episodes Divider (Desktop) */}
              <div className="we-between-divider" aria-hidden="true">
                <span>BETWEEN EPISODES</span>
                <span>
                  {ctrl.latestAiredEpisode
                    ? `E${String(ctrl.latestAiredEpisode.episodeNumber).padStart(2, "0")} AIRED`
                    : "PREMIERE"}
                  {detail.nextEpisode
                    ? ` · E${String(detail.nextEpisode.episodeNumber).padStart(2, "0")} IN ${formatDetailedDelta(detail.nextEpisode.airsAt, ctrl.nowMs).toUpperCase()}`
                    : ""}
                </span>
              </div>

              {/* Community Split: Theory Board + Right Rail (Cliffhanger Poll & Your Recap) */}
              <div className="we-community-grid">
                <SeriesTheoryBoard
                  detail={detail}
                  viewerProfileId={viewerProfileId}
                  shieldEnabled={ctrl.shieldEnabled}
                  setRevealSpoilers={ctrl.setRevealSpoilers}
                  verdictFilter={ctrl.verdictFilter}
                  setVerdictFilter={ctrl.setVerdictFilter}
                  theoryCounts={ctrl.theoryCounts}
                  showTheoryComposer={ctrl.showTheoryComposer}
                  setShowTheoryComposer={ctrl.setShowTheoryComposer}
                  theoryForm={ctrl.theoryForm}
                  setTheoryForm={ctrl.setTheoryForm}
                  airedEpisodesAll={ctrl.airedEpisodesAll}
                  editingVerdictId={ctrl.editingVerdictId}
                  setEditingVerdictId={ctrl.setEditingVerdictId}
                  verdictDraft={ctrl.verdictDraft}
                  setVerdictDraft={ctrl.setVerdictDraft}
                  onToggleEvidenceEp={ctrl.toggleEvidenceEp}
                  onPostTheory={ctrl.handlePostTheory}
                  onTheoryVote={ctrl.handleTheoryVote}
                  onOpenVerdictEditor={ctrl.openVerdictEditor}
                  onSaveVerdict={ctrl.handleSaveVerdict}
                />

                <SeriesCommunityRail
                  detail={detail}
                  viewerProfileId={viewerProfileId}
                  shieldEnabled={ctrl.shieldEnabled}
                  highestCompletedEp={ctrl.highestCompletedEp}
                  nowMs={ctrl.nowMs}
                  onPollVote={ctrl.handlePollVote}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
