import { Link } from "../../components/ApplicationNavigation";
import { CreatorSupportActions } from "../../video/CreatorSupportControls";
import { FoundryVideoPlayer } from "../../video/FoundryVideoPlayer";
import { CreatorShell } from "../CreatorShell";
import { formatElapsed, formatStackLine, initialsFor } from "./helpers";
import { StreamChatPanel } from "./StreamChatPanel";
import { StreamCheckpointsStrip } from "./StreamCheckpointsStrip";
import { StreamHostControls } from "./StreamHostControls";
import { StreamPitchQueue } from "./StreamPitchQueue";
import { useStreamDetail } from "./useStreamDetail";

export function CreatorStreamDetailPage() {
  const {
    detail,
    stream,
    signedIn,
    nowMs,
    railTab,
    setRailTab,
    mobileTab,
    setMobileTab,
    sort,
    setSort,
    pitchesOnlyChat,
    setPitchesOnlyChat,
    pitchInput,
    setPitchInput,
    chatInput,
    setChatInput,
    shipSummary,
    setShipSummary,
    hostAiTool,
    setHostAiTool,
    hostAiOther,
    setHostAiOther,
    aiSaving,
    showHostControls,
    setShowHostControls,
    error,
    setError,
    notice,
    setNotice,
    boostingPitchId,
    setBoostingPitchId,
    boostBusy,
    seekTarget,
    playerSectionRef,
    visibleMessages,
    canBoostPitches,
    pitchVoteMap,
    topPitch,
    shippedChrono,
    nextCheckpointNum,
    load,
    handleJumpToChapter,
    handleBoostPitch,
    handleSubmitPitch,
    handleSendChat,
    handleVote,
    handleActivatePitch,
    handleShip,
    handleEndStream,
    handleUpdateAiTool,
    handleTurnOffAi,
    openPitchQueue,
  } = useStreamDetail();

  const pitchQueueElement = detail ? (
    <StreamPitchQueue
      detail={detail}
      signedIn={signedIn}
      sort={sort}
      onSortChange={setSort}
      nowMs={nowMs}
      canBoostPitches={canBoostPitches}
      boostingPitchId={boostingPitchId}
      onToggleBoostingPitch={(pitchId) =>
        setBoostingPitchId((prev) => (prev === pitchId ? null : pitchId))
      }
      boostBusy={boostBusy}
      pitchInput={pitchInput}
      onPitchInputChange={setPitchInput}
      onVote={handleVote}
      onActivatePitch={handleActivatePitch}
      onBoostPitch={handleBoostPitch}
      onSubmitPitch={handleSubmitPitch}
    />
  ) : null;

  const chatPanelElement = detail ? (
    <StreamChatPanel
      signedIn={signedIn}
      pitchesOnlyChat={pitchesOnlyChat}
      onPitchesOnlyChatChange={setPitchesOnlyChat}
      topPitch={topPitch}
      pitchCount={detail.pitches.length}
      visibleMessages={visibleMessages}
      pitchVoteMap={pitchVoteMap}
      chatInput={chatInput}
      onChatInputChange={setChatInput}
      onVote={handleVote}
      onOpenPitchQueue={openPitchQueue}
      onSendChat={handleSendChat}
    />
  ) : null;

  const checkpointsStripElement = detail ? (
    <StreamCheckpointsStrip
      detail={detail}
      shippedChrono={shippedChrono}
      nextCheckpointNum={nextCheckpointNum}
      onJumpToChapter={handleJumpToChapter}
    />
  ) : null;

  return (
    <CreatorShell
      surface="live"
      register="theater"
      rightSlot={
        detail?.isHost ? (
          <button
            type="button"
            className="cp-btn cp-btn-sm"
            onClick={() => setShowHostControls((v) => !v)}
          >
            {showHostControls ? "Hide host controls" : "Host controls"}
          </button>
        ) : null
      }
    >
      <div className="cp-container cwm-room-page">
        {error && <div className="cp-error">{error}</div>}
        {notice && <div className="cp-notice">{notice}</div>}

        {!detail || !stream ? (
          <p className="cp-muted">Loading stream room…</p>
        ) : (
          <>
            {/* Compact Broadcast Top Bar */}
            <div className="cwm-room-topbar">
              <div className="cwm-room-topbar-left">
                <Link to="/live" className="cp-back-link">
                  &larr; Code with Me
                </Link>
                <span className="cwm-topbar-sep">/</span>
                <span className="cwm-topbar-project">{stream.projectTitle}</span>
                {stream.status === "live" ? (
                  <span className="cwm-badge-live">LIVE</span>
                ) : (
                  <span className="cp-pill">{stream.status}</span>
                )}
                {(detail.viewerCount ?? 0) > 0 && (
                  <span className="cp-mono cwm-subtle">
                    {(detail.viewerCount ?? 0).toLocaleString("en-US")} watching
                  </span>
                )}
                {stream.status === "live" && (
                  <span className="cp-mono cwm-subtle">
                    {formatElapsed(stream.startedAt, nowMs)} / {stream.dayDurationHours}h session
                  </span>
                )}
              </div>
              {stream.status === "ended" && stream.replayVideoId && (
                <Link to={`/watch/${encodeURIComponent(stream.replayVideoId)}`} className="cp-btn cp-btn-sm">
                  Open replay watch page
                </Link>
              )}
            </div>

            {/* Host Controls Drawer (host only) */}
            {detail.isHost && showHostControls && (
              <StreamHostControls
                detail={detail}
                shipSummary={shipSummary}
                onShipSummaryChange={setShipSummary}
                hostAiTool={hostAiTool}
                onHostAiToolChange={setHostAiTool}
                hostAiOther={hostAiOther}
                onHostAiOtherChange={setHostAiOther}
                aiSaving={aiSaving}
                onShip={handleShip}
                onClearActivePitch={() => handleActivatePitch(null)}
                onEndStream={handleEndStream}
                onUpdateAiTool={handleUpdateAiTool}
                onTurnOffAi={handleTurnOffAi}
              />
            )}

            {/* Main Theater Split: Left Broadcast + Checkpoints + Info | Right Full-Height Tabbed Rail */}
            <div className="cwm-room-layout">
              <div className="cwm-room-stage" ref={playerSectionRef}>
                <FoundryVideoPlayer
                  src={
                    stream.status === "live"
                      ? stream.livePlaybackUrl
                      : stream.status === "ended"
                        ? stream.replayPlaybackUrl
                        : null
                  }
                  poster={stream.status === "ended" ? stream.replayThumbnailUrl : null}
                  title={`${stream.projectTitle} stream`}
                  isLive={stream.status === "live"}
                  seekToSeconds={stream.status === "ended" ? seekTarget?.seconds ?? null : null}
                  seekRequestId={seekTarget?.reqId ?? 0}
                  emptyTitle={stream.status === "ended" ? "Stream ended" : "Waiting for broadcast signal"}
                  emptyDescription={
                    stream.status === "ended"
                      ? stream.replayVideoId
                        ? "Replay is processing and will play here once ready."
                        : "This broadcast has ended."
                      : detail.isHost
                        ? "Start streaming in OBS using your stream key in Workspace -> My Channel. This room switches live automatically when your signal connects."
                        : "The host has opened this room and will go live as soon as their broadcast connects."
                  }
                />

                {/* Sleek Dark NOW BUILDING Bar directly beneath player */}
                <section className="cwm-now-bar" aria-live="polite">
                  <div className="cwm-now-bar-left">
                    <div className="cwm-now-bar-badges">
                      <span className="cwm-badge-gold">
                        NOW BUILDING · #{String(nextCheckpointNum).padStart(2, "0")}
                      </span>
                      {detail.activePitch && (
                        <span className="cp-mono cwm-subtle">
                          pitched by @{detail.activePitch.authorHandle} · ^ {detail.activePitch.voteCount} votes
                        </span>
                      )}
                    </div>
                    <h2 className="cwm-now-bar-title">
                      {detail.activePitch
                        ? detail.activePitch.body
                        : "Waiting for the host to pick the next chat pitch"}
                    </h2>
                  </div>
                </section>

                {/* Desktop Checkpoints + Stream Identity Strip */}
                <div className="cwm-room-desktop-below">
                  {checkpointsStripElement}

                  <section className="cwm-identity-strip" aria-label="Stream details">
                    <div className="cwm-identity-main">
                      <Link
                        to={`/channel/${encodeURIComponent(detail.host.handle)}`}
                        className="cwm-avatar cwm-avatar-lg"
                      >
                        {detail.host.avatar ? (
                          <img src={detail.host.avatar} alt="" className="cwm-avatar-img" />
                        ) : (
                          initialsFor(detail.host.name)
                        )}
                      </Link>
                      <div className="cwm-identity-copy">
                        <h1 className="cp-display cwm-room-title">{stream.title}</h1>
                        <div className="cwm-identity-sub">
                          <Link
                            to={`/channel/${encodeURIComponent(detail.host.handle)}`}
                            className="cwm-creator-link"
                          >
                            {detail.host.name}
                          </Link>{" "}
                          <span className="cp-mono cwm-subtle">
                            @{detail.host.handle} · {stream.projectTitle}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="cwm-identity-right">
                      <div className="cwm-stack-cols">
                        <div className="cwm-stack-col">
                          <span className="cwm-stack-label">Engine</span>
                          <strong className="cp-mono">{stream.engine}</strong>
                        </div>
                        {stream.aiTool && (
                          <div className="cwm-stack-col">
                            <span className="cwm-stack-label">AI</span>
                            <strong className="cp-mono">{stream.aiTool}</strong>
                          </div>
                        )}
                        {stream.artTool && (
                          <div className="cwm-stack-col">
                            <span className="cwm-stack-label">Art</span>
                            <strong className="cp-mono">{stream.artTool}</strong>
                          </div>
                        )}
                      </div>
                      <CreatorSupportActions
                        creatorHandle={detail.host.handle}
                        creatorName={detail.host.name}
                        targetKind="stream"
                        targetId={stream.slug}
                        streamSlug={stream.slug}
                        isOwner={detail.isHost}
                        signedIn={signedIn}
                        support={detail.support}
                        onUpdated={load}
                        onNotice={setNotice}
                        onError={setError}
                      />
                    </div>
                  </section>
                </div>

                {/* Mobile 3-Tab Interaction Drawer (Chat | Queue | Checkpoints) */}
                <div className="cwm-room-mobile-drawer">
                  <div className="cwm-mobile-tabs" role="tablist" aria-label="Stream panels">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === "chat"}
                      className={`cwm-mobile-tab ${mobileTab === "chat" ? "is-active" : ""}`}
                      onClick={() => setMobileTab("chat")}
                    >
                      Chat <span className="cp-mono">{detail.messages.length}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === "pitches"}
                      className={`cwm-mobile-tab ${mobileTab === "pitches" ? "is-active" : ""}`}
                      onClick={() => setMobileTab("pitches")}
                    >
                      Queue <span className="cp-mono">{detail.pitches.length}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === "checkpoints"}
                      className={`cwm-mobile-tab ${mobileTab === "checkpoints" ? "is-active" : ""}`}
                      onClick={() => setMobileTab("checkpoints")}
                    >
                      Checkpoints <span className="cp-mono">{detail.shipped.length}</span>
                    </button>
                  </div>

                  {mobileTab === "pitches" && pitchQueueElement}
                  {mobileTab === "chat" && chatPanelElement}
                  {mobileTab === "checkpoints" && (
                    <div className="cwm-mobile-checkpoints-wrap">
                      {checkpointsStripElement}
                      <div className="cwm-mobile-info-card">
                        <strong className="cwm-stream-title">{stream.title}</strong>
                        <span className="cp-mono cwm-subtle">
                          @{detail.host.handle} · {formatStackLine(stream.engine, stream.aiTool, stream.artTool)}
                        </span>
                        <CreatorSupportActions
                          creatorHandle={detail.host.handle}
                          creatorName={detail.host.name}
                          targetKind="stream"
                          targetId={stream.slug}
                          streamSlug={stream.slug}
                          isOwner={detail.isHost}
                          signedIn={signedIn}
                          support={detail.support}
                          onUpdated={load}
                          onNotice={setNotice}
                          onError={setError}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop Full-Height Right Rail: Non-competing Live Chat | Pitch Board tabs */}
              <aside className="cwm-room-rail" aria-label="Live chat and pitch board">
                <div className="cwm-rail-tabs" role="tablist" aria-label="Stream interaction panel">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "chat"}
                    className={`cwm-rail-tab ${railTab === "chat" ? "is-active" : ""}`}
                    onClick={() => setRailTab("chat")}
                  >
                    <span>Live Chat</span>
                    <span className="cp-mono cwm-rail-tab-count">{detail.messages.length}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "pitches"}
                    className={`cwm-rail-tab ${railTab === "pitches" ? "is-active" : ""}`}
                    onClick={() => setRailTab("pitches")}
                  >
                    <span>Pitch Board</span>
                    <span className="cp-mono cwm-rail-tab-count">{detail.pitches.length}</span>
                  </button>
                </div>

                {railTab === "chat" ? chatPanelElement : pitchQueueElement}
              </aside>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
