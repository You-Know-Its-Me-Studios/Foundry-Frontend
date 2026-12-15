import { useParams } from "react-router-dom";
import { useApp } from "../../app/state";
import { Link } from "../../components/ApplicationNavigation";
import { CreatorShell } from "../CreatorShell";
import { ArenaContextBanners } from "./ArenaContextBanners";
import { ArenaHostControls } from "./ArenaHostControls";
import { ArenaLineupTable } from "./ArenaLineupTable";
import { ArenaMatchBeats } from "./ArenaMatchBeats";
import { ArenaRightRail } from "./ArenaRightRail";
import { ArenaStage } from "./ArenaStage";
import { useShowdownArena } from "./useShowdownArena";

export function ShowdownArenaDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const viewerProfileId = data.session.profileId;
  const arena = useShowdownArena(slug);
  const { detail, sd } = arena;

  const handleSelectStation = (slot: 1 | 2 | 3 | 4) => {
    arena.setFocusedSlot(slot);
    arena.setAudioSlot(slot);
  };

  const handleToggleBackingSlot = (slot: 1 | 2 | 3 | 4) => {
    arena.setBackingSlot((prev) => (prev === slot ? null : slot));
  };

  return (
    <CreatorShell surface="showdowns" register="theater">
      <div className="cp-container sd-arena-page">
        {arena.error && <div className="cp-error">{arena.error}</div>}
        {arena.notice && (
          <div className="cp-notice" role="status">
            {arena.notice}
          </div>
        )}

        {!detail || !sd ? (
          <p className="cp-muted">Loading arena…</p>
        ) : (
          <>
            {/* Compact Top Match HUD */}
            <header className="sd-arena-hud">
              <div className="sd-hud-left">
                <Link to="/showdowns" className="sd-hud-back" aria-label="Back to Showdowns">
                  <span aria-hidden="true">&larr;</span>
                  <span className="sd-hud-back-text">Showdowns</span>
                </Link>
                <div className="sd-hud-identity">
                  <div className="sd-hud-title-row">
                    <span className="cp-mono sd-hud-num">#{sd.number}</span>
                    <h1 className="cp-display sd-hud-theme">{sd.theme}</h1>
                    {sd.status === "live" ? (
                      <span className="cp-pill cp-pill-live">
                        <span className="cp-live-dot" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : sd.status === "voting" ? (
                      <span className="cp-pill cp-pill-accent">BUILDS LOCKED</span>
                    ) : sd.status === "completed" ? (
                      <span className="cp-pill sd-pill-winner">FINAL TALLY UNSEALED</span>
                    ) : (
                      <span className="cp-pill">
                        SCHEDULED · {sd.builders.length} CREATORS, {sd.durationMinutes} MIN
                      </span>
                    )}
                  </div>
                  {sd.status === "scheduled" && (
                    <div className="sd-hud-subnote">Waiting for match start.</div>
                  )}
                </div>
              </div>

              <div className="sd-hud-right">
                <div className="sd-hud-clock-group">
                  <span className="sd-hud-clock cp-mono">
                    {sd.status === "completed"
                      ? "00:00"
                      : sd.status === "scheduled"
                        ? `${String(sd.durationMinutes).padStart(2, "0")}:00`
                        : arena.clock.mmss}
                  </span>
                  <span className="sd-hud-clock-label cp-mono">
                    {sd.status === "live"
                      ? "TIME LEFT"
                      : sd.status === "voting"
                        ? "VOTING LEFT"
                        : sd.status === "scheduled"
                          ? "SCHEDULED"
                          : sd.winnerSlot
                            ? `WINNER 0${sd.winnerSlot}`
                            : "COMPLETE"}
                  </span>
                </div>

                {typeof detail.viewerCount === "number" && detail.viewerCount > 0 && (
                  <span className="sd-hud-viewers cp-mono">
                    {detail.viewerCount.toLocaleString("en-US")} watching
                  </span>
                )}

                {arena.canApplyForOpenSlot &&
                  (viewerProfileId ? (
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm sd-hud-apply-btn"
                      onClick={() => arena.setShowApplyForm((v) => !v)}
                    >
                      <span>{arena.showApplyForm ? "Close apply form" : "Apply for open slot"}</span>
                      {!arena.showApplyForm && (
                        <span className="sd-hud-slot-chip cp-mono">STN 0{arena.openSlots[0]}</span>
                      )}
                    </button>
                  ) : (
                    <Link to="/sign-in" className="cp-btn cp-btn-sm">
                      Sign in to apply
                    </Link>
                  ))}

                {arena.viewerApplicant?.status === "pending" && (
                  <span className="cp-pill cp-pill-accent">Application pending</span>
                )}

                {detail.isHost && (
                  <button
                    type="button"
                    className={`cp-btn cp-btn-sm ${arena.hostControlsOpen ? "cp-btn-primary" : ""}`}
                    onClick={() => arena.setHostControlsOpen((v) => !v)}
                  >
                    Host controls
                    {arena.pendingApplicants.length > 0 ? ` (${arena.pendingApplicants.length})` : ""}
                  </button>
                )}
              </div>
            </header>

            <ArenaContextBanners
              sd={sd}
              isHost={detail.isHost}
              viewerProfileId={viewerProfileId}
              viewerBuilder={arena.viewerBuilder}
              viewerApplicant={arena.viewerApplicant}
              openSlots={arena.openSlots}
              canApplyForOpenSlot={arena.canApplyForOpenSlot}
              inviteBusy={arena.inviteBusy}
              showApplyForm={arena.showApplyForm}
              setShowApplyForm={arena.setShowApplyForm}
              applyForm={arena.applyForm}
              setApplyForm={arena.setApplyForm}
              stationAiChoice={arena.stationAiChoice}
              setStationAiChoice={arena.setStationAiChoice}
              stationAiOther={arena.stationAiOther}
              setStationAiOther={arena.setStationAiOther}
              stationAiBusy={arena.stationAiBusy}
              onRespondInvite={arena.handleRespondInvite}
              onUpdateStationAi={arena.handleUpdateStationAi}
              onApplySlot={arena.handleApplySlot}
            />

            {detail.isHost && arena.hostControlsOpen && (
              <ArenaHostControls
                sd={sd}
                activeTwist={arena.activeTwist}
                pendingApplicants={arena.pendingApplicants}
                openSlots={arena.openSlots}
                inviteBusy={arena.inviteBusy}
                inviteForm={arena.inviteForm}
                setInviteForm={arena.setInviteForm}
                onControl={arena.handleControl}
                onReviewApplicant={arena.handleReviewApplicant}
                onHostInvite={arena.handleHostInvite}
              />
            )}

            {/* Main 2-Column Broadcast Arena + Sticky Tabbed Rail */}
            <div className="sd-arena-layout">
              <div className="sd-stage-col">
                <ArenaStage
                  sd={sd}
                  layout={arena.layout}
                  setLayout={arena.setLayout}
                  audioSlot={arena.audioSlot}
                  setAudioSlot={arena.setAudioSlot}
                  setFocusedSlot={arena.setFocusedSlot}
                  allSlots={arena.allSlots}
                  activeBuilders={arena.activeBuilders}
                  focusedBuilder={arena.focusedBuilder}
                  sideSlots={arena.sideSlots}
                  liveStationCount={arena.liveStationCount}
                  replayStationCount={arena.replayStationCount}
                  canApplyForOpenSlot={arena.canApplyForOpenSlot}
                  viewerProfileId={viewerProfileId}
                  onShowApplyForm={() => arena.setShowApplyForm(true)}
                />

                {/* Desktop Match Beats + Lineup (Mobile moves these to the Lineup tab) */}
                <div className="sd-desktop-below-stage">
                  <ArenaMatchBeats
                    sd={sd}
                    elapsed={arena.elapsed}
                    nowMs={arena.nowMs}
                    compact={false}
                  />
                  <ArenaLineupTable
                    sd={sd}
                    detail={detail}
                    allSlots={arena.allSlots}
                    focusedBuilder={arena.focusedBuilder}
                    canApplyForOpenSlot={arena.canApplyForOpenSlot}
                    viewerProfileId={viewerProfileId}
                    backingSlot={arena.backingSlot}
                    interactionBusy={arena.interactionBusy}
                    onShowApplyForm={() => arena.setShowApplyForm(true)}
                    onSelectStation={handleSelectStation}
                    onToggleBackingSlot={handleToggleBackingSlot}
                    onBackStation={arena.handleBackStation}
                  />
                </div>
              </div>

              <ArenaRightRail
                sd={sd}
                detail={detail}
                railTab={arena.railTab}
                setRailTab={arena.setRailTab}
                voteTabLabel={arena.voteTabLabel}
                activeTwist={arena.activeTwist}
                lockedTwists={arena.lockedTwists}
                twistClock={arena.twistClock}
                clockMmss={arena.clock.mmss}
                hasPinnedBallot={arena.hasPinnedBallot}
                activeBuilders={arena.activeBuilders}
                allSlots={arena.allSlots}
                focusedBuilder={arena.focusedBuilder}
                elapsed={arena.elapsed}
                nowMs={arena.nowMs}
                viewerProfileId={viewerProfileId}
                canApplyForOpenSlot={arena.canApplyForOpenSlot}
                backingSlot={arena.backingSlot}
                interactionBusy={arena.interactionBusy}
                chatBody={arena.chatBody}
                setChatBody={arena.setChatBody}
                twistPitch={arena.twistPitch}
                setTwistPitch={arena.setTwistPitch}
                onVoteTwist={arena.handleVoteTwist}
                onFinalVote={arena.handleFinalVote}
                onPitchTwist={arena.handlePitchTwist}
                onSuperPitchTwist={arena.handleSuperPitchTwist}
                onChat={arena.handleChat}
                onShowApplyForm={() => arena.setShowApplyForm(true)}
                onSelectStation={handleSelectStation}
                onToggleBackingSlot={handleToggleBackingSlot}
                onBackStation={arena.handleBackStation}
              />
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
