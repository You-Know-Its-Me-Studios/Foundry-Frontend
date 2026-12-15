import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import { FoundryVideoPlayer } from "../../video/FoundryVideoPlayer";
import type { CreatorShowdown, ShowdownBuilder } from "../api";
import {
  builderInitials,
  stationPlaybackSrc,
  stationStatusLabel,
  type StationSlotEntry,
} from "./helpers";
import type { ArenaLayout } from "./useShowdownArena";

interface ArenaStageProps {
  sd: CreatorShowdown;
  layout: ArenaLayout;
  setLayout: (layout: ArenaLayout) => void;
  audioSlot: number | "muted";
  setAudioSlot: (slot: number | "muted") => void;
  setFocusedSlot: (slot: number) => void;
  allSlots: StationSlotEntry[];
  activeBuilders: ShowdownBuilder[];
  focusedBuilder: ShowdownBuilder | null;
  sideSlots: StationSlotEntry[];
  liveStationCount: number;
  replayStationCount: number;
  canApplyForOpenSlot: boolean;
  viewerProfileId: string | null | undefined;
  onShowApplyForm: () => void;
}

export function ArenaStage({
  sd,
  layout,
  setLayout,
  audioSlot,
  setAudioSlot,
  setFocusedSlot,
  allSlots,
  activeBuilders,
  focusedBuilder,
  sideSlots,
  liveStationCount,
  replayStationCount,
  canApplyForOpenSlot,
  viewerProfileId,
  onShowApplyForm,
}: ArenaStageProps) {
  return (
    <>
      {/* Stage Controls Bar */}
      <div className="sd-stage-controls">
        <div className="sd-stage-controls-left">
          <div className="sd-seg-group" role="group" aria-label="Stage layout">
            <button
              type="button"
              className={`sd-seg-btn ${layout === "focus" ? "is-active" : ""}`}
              onClick={() => setLayout("focus")}
            >
              Focus
            </button>
            <button
              type="button"
              className={`sd-seg-btn ${layout === "all" ? "is-active" : ""}`}
              onClick={() => setLayout("all")}
            >
              Quad
            </button>
          </div>

          <div className="sd-audio-group" role="group" aria-label="Audio station">
            <span className="cp-mono sd-subtle-text sd-audio-label">AUDIO</span>
            {allSlots.map(({ slot, builder }) => {
              if (!builder) {
                return (
                  <span
                    key={slot}
                    className="sd-audio-btn is-empty cp-mono"
                    title={`Station 0${slot} open`}
                  >
                    0{slot}
                  </span>
                );
              }
              const isActiveAudio = audioSlot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  className={`sd-audio-btn cp-mono ${isActiveAudio ? "is-active" : ""}`}
                  aria-pressed={isActiveAudio}
                  aria-label={`Audio Station 0${slot} ${builder.name}`}
                  title={`Station 0${slot} ${builder.name} (${builder.gameTitle})`}
                  onClick={() => {
                    setAudioSlot(slot);
                    setFocusedSlot(slot);
                  }}
                >
                  0{slot}
                </button>
              );
            })}
            <button
              type="button"
              className={`sd-audio-mute-btn ${audioSlot === "muted" ? "is-active" : ""}`}
              aria-pressed={audioSlot === "muted"}
              onClick={() => setAudioSlot("muted")}
            >
              Mute all
            </button>
          </div>
        </div>

        <span className="cp-mono sd-subtle-text sd-stage-live-count">
          {sd.status === "live"
            ? `${liveStationCount} OF ${activeBuilders.length} STATIONS LIVE`
            : sd.status === "voting" || sd.status === "completed"
              ? `${replayStationCount} OF ${activeBuilders.length} REPLAYS READY`
              : `${activeBuilders.length} OF 4 STATIONS`}
        </span>
      </div>

      {/* Broadcast Stage (Focus or Quad) */}
      {layout === "focus" && focusedBuilder ? (
        <div className="sd-focus-stage">
          <div className="sd-primary-station">
            <div className="sd-primary-video">
              {stationPlaybackSrc(focusedBuilder) ? (
                <FoundryVideoPlayer
                  src={stationPlaybackSrc(focusedBuilder)}
                  poster={
                    focusedBuilder.liveStatus === "live"
                      ? null
                      : focusedBuilder.replayThumbnailUrl
                  }
                  title={`Station 0${focusedBuilder.slot} ${focusedBuilder.name}`}
                  isLive={focusedBuilder.liveStatus === "live"}
                  muted={audioSlot !== focusedBuilder.slot}
                  autoPlay={focusedBuilder.liveStatus === "live"}
                />
              ) : (
                <div className="sd-standby-stage">
                  <div className="sd-standby-head">
                    <span className="sd-stn-chip cp-mono">0{focusedBuilder.slot}</span>
                    <span className="sd-badge-dark cp-mono">
                      {stationStatusLabel(focusedBuilder, sd)}
                    </span>
                  </div>
                  <div className="sd-standby-center">
                    <div className="cp-display cp-display-lg">{focusedBuilder.gameTitle}</div>
                    <p className="cp-muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                      {focusedBuilder.gamePitch}
                    </p>
                    <p className="cp-mono sd-subtle-text" style={{ margin: "10px 0 0", fontSize: 11.5 }}>
                      {focusedBuilder.inviteStatus === "invited"
                        ? `Waiting for @${focusedBuilder.handle} to accept their Showdown invite`
                        : sd.status === "scheduled"
                          ? `Scheduled station for @${focusedBuilder.handle}`
                          : `Waiting for @${focusedBuilder.handle} to route OBS to this Showdown via Channel Studio`}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="sd-focused-bar">
              <div className="sd-focused-bar-left">
                <span className="sd-initials cp-mono">{builderInitials(focusedBuilder.name)}</span>
                <div className="sd-focused-meta">
                  <div className="sd-focused-title-row">
                    <span className="cp-mono sd-accent-text">0{focusedBuilder.slot}</span>
                    <strong className="sd-focused-game">{focusedBuilder.gameTitle}</strong>
                    {sd.status === "completed" && sd.winnerSlot === focusedBuilder.slot && (
                      <span className="sd-badge-winner cp-mono">WINNER</span>
                    )}
                  </div>
                  <div className="sd-focused-desc">
                    <span>{focusedBuilder.name}</span>{" "}
                    <Link
                      to={`/channel/${encodeURIComponent(focusedBuilder.handle)}`}
                      className="cp-mono sd-handle-link"
                    >
                      @{focusedBuilder.handle}
                    </Link>
                    {focusedBuilder.gamePitch ? ` · ${focusedBuilder.gamePitch}` : ""}
                  </div>
                </div>
              </div>

              <div className="sd-focused-bar-right">
                <div className="sd-focused-tags">
                  <span className="cp-tag">{focusedBuilder.engine}</span>
                  {focusedBuilder.aiStack.map((tool) => (
                    <span key={tool} className="cp-tag">
                      {tool}
                    </span>
                  ))}
                </div>
                <div className="sd-focused-actions">
                  <button
                    type="button"
                    className={`sd-audio-pill cp-mono ${
                      audioSlot === focusedBuilder.slot ? "is-on" : ""
                    }`}
                    onClick={() =>
                      setAudioSlot(audioSlot === focusedBuilder.slot ? "muted" : focusedBuilder.slot)
                    }
                  >
                    {audioSlot === focusedBuilder.slot ? "AUDIO ON" : "MUTED"}
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-sm sd-mobile-quad-btn"
                    onClick={() => setLayout("all")}
                  >
                    Quad
                  </button>
                  {focusedBuilder.replayVideoId && focusedBuilder.liveStatus !== "live" && (
                    <Link
                      to={`/watch/${encodeURIComponent(focusedBuilder.replayVideoId)}`}
                      className="cp-btn cp-btn-sm"
                    >
                      Open replay
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Side Station Stack */}
          <div className="sd-side-stations">
            {sideSlots.map(({ slot, builder }) => {
              if (!builder) {
                return (
                  <button
                    key={slot}
                    type="button"
                    className="sd-side-tile is-open"
                    disabled={!canApplyForOpenSlot || !viewerProfileId}
                    onClick={onShowApplyForm}
                  >
                    <div className="sd-side-open-box">
                      <span className="sd-stn-chip cp-mono">0{slot}</span>
                      <div className="cp-mono sd-side-open-label">STANDBY</div>
                      <div className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                        No feed yet
                      </div>
                    </div>
                    <div className="sd-side-foot">
                      <div className="cp-mono sd-subtle-text">open station</div>
                      <div className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                        {canApplyForOpenSlot ? "APPLY FOR SLOT" : "AWAITING A BUILDER"}
                      </div>
                    </div>
                  </button>
                );
              }
              const src = stationPlaybackSrc(builder);
              const isLive = builder.liveStatus === "live";
              return (
                <button
                  key={slot}
                  type="button"
                  className={`sd-side-tile ${audioSlot === slot ? "is-active" : ""}`}
                  onClick={() => {
                    setFocusedSlot(slot);
                    setAudioSlot(slot);
                  }}
                >
                  <div className="sd-side-media">
                    {src && isLive ? (
                      <FoundryVideoPlayer
                        src={src}
                        title={`Station 0${slot} ${builder.name} preview`}
                        isLive
                        muted
                        autoPlay
                        controls={false}
                      />
                    ) : builder.replayThumbnailUrl ? (
                      <img
                        src={builder.replayThumbnailUrl}
                        alt={`Station 0${slot} ${builder.gameTitle}`}
                        className="sd-thumb-img"
                        loading="lazy"
                      />
                    ) : (
                      <div className="sd-side-placeholder">
                        <span className="cp-mono sd-subtle-text">{stationStatusLabel(builder, sd)}</span>
                      </div>
                    )}
                    <span className="sd-side-slot-overlay cp-mono">0{slot}</span>
                  </div>
                  <div className="sd-side-foot">
                    <div className="sd-side-foot-row">
                      <span className="cp-mono sd-subtle-text">@{builder.handle}</span>
                      {isLive && <span className="sd-live-sq" aria-hidden="true" />}
                    </div>
                    <div className="sd-side-game">{builder.gameTitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="cp-arena-allfour sd-quad-stage">
          {allSlots.map(({ slot, builder }) => {
            if (!builder) {
              return (
                <div key={slot} className="sd-quad-cell is-open">
                  <div className="sd-quad-open-body">
                    <span className="sd-open-plus" aria-hidden="true">+</span>
                    <div className="cp-mono sd-open-title">STATION 0{slot} · OPEN</div>
                    <div className="sd-open-copy">Open station awaiting a builder.</div>
                    {canApplyForOpenSlot && viewerProfileId && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-primary cp-btn-sm"
                        onClick={onShowApplyForm}
                      >
                        Apply for Station 0{slot}
                      </button>
                    )}
                  </div>
                </div>
              );
            }
            const src = stationPlaybackSrc(builder);
            return (
              <div
                key={slot}
                className={`cp-station sd-quad-cell ${audioSlot === slot ? "is-active" : ""}`}
              >
                <div className="sd-quad-cell-video">
                  {src ? (
                    <FoundryVideoPlayer
                      src={src}
                      poster={builder.liveStatus === "live" ? null : builder.replayThumbnailUrl}
                      title={`Station 0${slot} ${builder.name}`}
                      isLive={builder.liveStatus === "live"}
                      muted={audioSlot !== slot}
                      autoPlay={builder.liveStatus === "live"}
                      controls={builder.liveStatus !== "live"}
                    />
                  ) : (
                    <div className="sd-standby-stage is-compact">
                      <div className="sd-standby-head">
                        <span className="sd-stn-chip cp-mono">0{slot}</span>
                        <span className="sd-badge-dark cp-mono">
                          {stationStatusLabel(builder, sd)}
                        </span>
                      </div>
                      <div className="sd-standby-center">
                        <div className="cp-display cp-display-md">{builder.gameTitle}</div>
                        <div className="cp-mono sd-subtle-text" style={{ fontSize: 11.5, marginTop: 4 }}>
                          {builder.engine} · @{builder.handle}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="sd-quad-cell-foot">
                  <div className="sd-quad-cell-meta">
                    <span className="cp-mono">
                      <span className="sd-accent-text">0{slot}</span> {builder.name}
                      {sd.winnerSlot === slot && sd.status === "completed" ? " · WINNER" : ""}
                    </span>
                    <span className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                      {builder.gameTitle}
                    </span>
                  </div>
                  <div className="cp-row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className={`cp-btn cp-btn-sm ${audioSlot === slot ? "cp-btn-primary" : "cp-btn-ghost"}`}
                      onClick={() => setAudioSlot(audioSlot === slot ? "muted" : slot)}
                    >
                      {audioSlot === slot ? "Mute" : "Audio"}
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm"
                      onClick={() => {
                        setFocusedSlot(slot);
                        setAudioSlot(slot);
                        setLayout("focus");
                      }}
                    >
                      Focus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile 4-Station Switcher Strip */}
      <div
        className="sd-mobile-stations"
        style={{ "--sd-slot-count": Math.max(1, allSlots.length) } as React.CSSProperties}
        aria-label="Switch active station"
      >
        {allSlots.map(({ slot, builder }) => {
          if (!builder) {
            return (
              <button
                key={slot}
                type="button"
                className="sd-mob-stn is-open"
                disabled={!canApplyForOpenSlot || !viewerProfileId}
                onClick={onShowApplyForm}
              >
                <span className="cp-mono sd-subtle-text">0{slot} · OPEN</span>
                <span className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                  {canApplyForOpenSlot ? "APPLY" : "STANDBY"}
                </span>
              </button>
            );
          }
          const thumb = builder.liveThumbnailUrl || builder.replayThumbnailUrl || null;
          const isSelected = focusedBuilder?.slot === slot;
          return (
            <button
              key={slot}
              type="button"
              className={`sd-mob-stn ${isSelected ? "is-selected" : ""}`}
              onClick={() => {
                setFocusedSlot(slot);
                setAudioSlot(slot);
                setLayout("focus");
              }}
            >
              <div className="sd-mob-stn-thumb">
                {thumb ? (
                  <img src={thumb} alt="" className="sd-thumb-img" loading="lazy" />
                ) : (
                  <span className="cp-mono sd-subtle-text">0{slot}</span>
                )}
                <span className="sd-mob-stn-num cp-mono">0{slot}</span>
                {builder.liveStatus === "live" && (
                  <span className="sd-mob-stn-live" aria-hidden="true" />
                )}
              </div>
              <span className="cp-mono sd-mob-stn-handle">@{builder.handle}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
