import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import { formatSupportDollars } from "../../video/monetizationApi";
import type { CreatorShowdown, ShowdownBuilder, ShowdownDetail } from "../api";
import { ArenaLineupTable } from "./ArenaLineupTable";
import { ArenaMatchBeats } from "./ArenaMatchBeats";
import {
  OPTION_LETTERS,
  type ArenaRailTab,
  type ElapsedMatch,
  type HmsClock,
  type StationSlotEntry,
} from "./helpers";

interface ArenaRightRailProps {
  sd: CreatorShowdown;
  detail: ShowdownDetail;
  railTab: ArenaRailTab;
  setRailTab: (tab: ArenaRailTab) => void;
  voteTabLabel: string;
  activeTwist: CreatorShowdown["twists"][number] | null;
  lockedTwists: CreatorShowdown["twists"];
  twistClock: HmsClock;
  clockMmss: string;
  hasPinnedBallot: boolean;
  activeBuilders: ShowdownBuilder[];
  allSlots: StationSlotEntry[];
  focusedBuilder: ShowdownBuilder | null;
  elapsed: ElapsedMatch | null;
  nowMs: number;
  viewerProfileId: string | null | undefined;
  canApplyForOpenSlot: boolean;
  backingSlot: 1 | 2 | 3 | 4 | null;
  interactionBusy: boolean;
  chatBody: string;
  setChatBody: (value: string) => void;
  twistPitch: string;
  setTwistPitch: (value: string) => void;
  onVoteTwist: (twistId: string, optionId: string) => void;
  onFinalVote: (slot: 1 | 2 | 3 | 4) => void;
  onPitchTwist: (e: React.FormEvent) => void;
  onSuperPitchTwist: (amountCents: number) => void;
  onChat: (e: React.FormEvent) => void;
  onShowApplyForm: () => void;
  onSelectStation: (slot: 1 | 2 | 3 | 4) => void;
  onToggleBackingSlot: (slot: 1 | 2 | 3 | 4) => void;
  onBackStation: (slot: 1 | 2 | 3 | 4, amountCents: number) => void;
}

export function ArenaRightRail({
  sd,
  detail,
  railTab,
  setRailTab,
  voteTabLabel,
  activeTwist,
  lockedTwists,
  twistClock,
  clockMmss,
  hasPinnedBallot,
  activeBuilders,
  allSlots,
  focusedBuilder,
  elapsed,
  nowMs,
  viewerProfileId,
  canApplyForOpenSlot,
  backingSlot,
  interactionBusy,
  chatBody,
  setChatBody,
  twistPitch,
  setTwistPitch,
  onVoteTwist,
  onFinalVote,
  onPitchTwist,
  onSuperPitchTwist,
  onChat,
  onShowApplyForm,
  onSelectStation,
  onToggleBackingSlot,
  onBackStation,
}: ArenaRightRailProps) {
  return (
    <aside className="sd-right-rail" aria-label="Arena chat and showdown voting">
      <div className="sd-rail-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={railTab === "chat"}
          className={`sd-rail-tab ${railTab === "chat" ? "is-active" : ""}`}
          onClick={() => setRailTab("chat")}
        >
          <span>Arena Chat</span>
          <span className="sd-rail-tab-count cp-mono">{detail.messages.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={railTab === "vote"}
          className={`sd-rail-tab ${railTab === "vote" ? "is-active" : ""}`}
          onClick={() => setRailTab("vote")}
        >
          {sd.status === "live" && activeTwist && (
            <span className="sd-live-sq" aria-hidden="true" />
          )}
          <span>{voteTabLabel}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={railTab === "lineup"}
          className={`sd-rail-tab sd-mobile-only-tab ${railTab === "lineup" ? "is-active" : ""}`}
          onClick={() => setRailTab("lineup")}
        >
          <span>Lineup</span>
        </button>
      </div>

      {/* Tab 1: Curveball Vote / Sealed Final Ballot / Pitch a Twist */}
      {railTab === "vote" && (
        <div className="sd-rail-panel sd-vote-panel">
          {sd.status === "live" && activeTwist ? (
            <>
              <div className="sd-ballot-head cp-mono">
                <span className="sd-accent-text">
                  CURVEBALL · TWIST {activeTwist.order} OF {sd.twists.length}
                </span>
                <span className="sd-live-text">
                  {!twistClock.expired ? `CLOSES ${twistClock.compact}` : "OPEN"}
                </span>
              </div>
              <h2 className="cp-display sd-ballot-title">
                {activeTwist.title || `Which curveball hits at ${activeTwist.minuteMark}:00?`}
              </h2>
              <div className="sd-ballot-options">
                {activeTwist.options.map((opt, idx) => {
                  const tally = detail.twistTallies[activeTwist.id];
                  const count = tally?.counts[opt.id] ?? 0;
                  const pct = tally?.total ? Math.round((count / tally.total) * 100) : 0;
                  const selected = tally?.viewerChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`sd-ballot-option ${selected ? "is-selected" : ""}`}
                      onClick={() => onVoteTwist(activeTwist.id, opt.id)}
                      disabled={!viewerProfileId}
                    >
                      <div className="sd-ballot-option-top">
                        <span className="sd-opt-letter cp-mono">
                          {OPTION_LETTERS[idx] ?? String(idx + 1)}
                        </span>
                        <div className="sd-opt-copy">
                          <div className="sd-opt-title">{opt.title}</div>
                          <div className="sd-opt-desc">{opt.description}</div>
                        </div>
                        <div className="sd-opt-stats cp-mono">
                          <strong>{pct}%</strong>
                          <span className="sd-subtle-text">{count}</span>
                        </div>
                      </div>
                      <div className="sd-opt-bar-track">
                        <span className="sd-opt-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="sd-ballot-foot cp-mono">
                <span>
                  {(detail.twistTallies[activeTwist.id]?.total ?? 0).toLocaleString("en-US")} VOTES
                </span>
                <span className="sd-subtle-text">
                  {viewerProfileId ? "SELECT AN OPTION TO VOTE" : "SIGN IN TO VOTE"}
                </span>
              </div>
            </>
          ) : sd.status === "voting" || sd.status === "completed" ? (
            <>
              <div className="sd-ballot-head cp-mono">
                <span className="sd-accent-text">FINAL BALLOT</span>
                <span className={detail.finalVote.sealed ? "sd-subtle-text" : "sd-winner-text"}>
                  {detail.finalVote.sealed ? "SEALED UNTIL REVEAL" : "UNSEALED"}
                </span>
              </div>
              <h2 className="cp-display sd-ballot-title">Who shipped the best game?</h2>
              <p className="sd-ballot-sub">
                {detail.finalVote.sealed
                  ? "One vote per viewer. Change your pick until the window closes."
                  : `Final tally unsealed across ${detail.finalVote.total.toLocaleString("en-US")} sealed ballots.`}
              </p>
              <div className="sd-ballot-options">
                {activeBuilders.map((b) => {
                  const count = detail.finalVote.counts?.[b.slot] ?? 0;
                  const pct =
                    !detail.finalVote.sealed && detail.finalVote.total > 0
                      ? Math.round((count / detail.finalVote.total) * 100)
                      : 0;
                  const selected = detail.finalVote.viewerChoice === b.slot;
                  const isWinner = sd.status === "completed" && sd.winnerSlot === b.slot;
                  return (
                    <button
                      key={b.slot}
                      type="button"
                      className={`sd-ballot-option ${selected ? "is-selected" : ""} ${
                        isWinner ? "is-winner" : ""
                      }`}
                      onClick={() => onFinalVote(b.slot)}
                      disabled={sd.status !== "voting" || !viewerProfileId}
                    >
                      <div className="sd-ballot-option-top">
                        <span className="sd-opt-letter cp-mono">0{b.slot}</span>
                        <div className="sd-opt-copy">
                          <div className="sd-opt-title">{b.gameTitle}</div>
                          <div className="sd-opt-desc">
                            {b.name} · @{b.handle} · {b.engine}
                          </div>
                        </div>
                        <div className="sd-opt-stats cp-mono">
                          <strong>
                            {!detail.finalVote.sealed
                              ? `${pct}%`
                              : selected
                                ? "VOTED"
                                : "PICK"}
                          </strong>
                          {!detail.finalVote.sealed && (
                            <span className="sd-subtle-text">{count}</span>
                          )}
                        </div>
                      </div>
                      {!detail.finalVote.sealed && (
                        <div className="sd-opt-bar-track">
                          <span
                            className={`sd-opt-bar-fill ${isWinner ? "is-winner" : ""}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="sd-ballot-foot cp-mono">
                <span>{detail.finalVote.total.toLocaleString("en-US")} BALLOTS</span>
                <span className="sd-subtle-text">
                  {sd.status === "voting"
                    ? viewerProfileId
                      ? "SEALED UNTIL REVEAL"
                      : "SIGN IN TO VOTE"
                    : sd.winnerSlot
                      ? `WINNER · STATION 0${sd.winnerSlot}`
                      : "COMPLETE"}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="sd-ballot-head cp-mono">
                <span className="sd-accent-text">CURVEBALL RAIL</span>
                <span className="sd-subtle-text">STANDBY</span>
              </div>
              <h2 className="cp-display sd-ballot-title">Pitch a Twist</h2>
              <p className="sd-ballot-sub">
                No twist vote is open right now. Suggest a curveball for the next mark.
              </p>
              {viewerProfileId ? (
                <div className="cp-stack-sm" style={{ gap: 8 }}>
                  <form onSubmit={onPitchTwist} className="sd-pitch-twist-form">
                    <input
                      className="cp-input"
                      maxLength={180}
                      placeholder="e.g. Reverse gravity for 10 minutes"
                      value={twistPitch}
                      onChange={(e) => setTwistPitch(e.target.value)}
                    />
                    <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                      Pitch
                    </button>
                  </form>
                  {!detail.isHost && detail.backing?.hostPayoutReady && (
                    <div className="cwm-boost-picker">
                      <span className="cp-mono sd-subtle-text">Super-Pitch to Arena Chat:</span>
                      {[200, 500].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          className="cp-btn cp-btn-sm"
                          disabled={interactionBusy || twistPitch.trim().length < 4}
                          onClick={() => onSuperPitchTwist(amt)}
                        >
                          {formatSupportDollars(amt)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="sd-subtle-text" style={{ fontSize: 12.5 }}>
                  <Link to="/sign-in" className="cp-link-accent">
                    Sign in
                  </Link>{" "}
                  to pitch a twist or vote when a ballot opens.
                </div>
              )}
            </>
          )}

          {lockedTwists.length > 0 && (
            <div className="sd-locked-twists">
              <div className="cp-kicker">ACTIVE CONSTRAINTS</div>
              {lockedTwists.map((t) => {
                const win = t.options.find((o) => o.id === t.winningOptionId);
                return (
                  <div key={t.id} className="sd-locked-twist-row">
                    <span className="cp-mono sd-subtle-text">T{t.order}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                        {win ? win.title : t.title}
                      </div>
                      {win?.description && (
                        <div className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                          {win.description}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Full-Height Arena Chat with Pinned 1-Line Ballot Strip */}
      {railTab === "chat" && (
        <div className="sd-rail-panel sd-chat-panel">
          {hasPinnedBallot && (
            <button
              type="button"
              className="sd-pinned-ballot-bar"
              onClick={() => setRailTab("vote")}
            >
              <span className="sd-pinned-ballot-copy cp-mono">
                {sd.status === "live" && activeTwist ? (
                  <>
                    <span className="sd-live-sq" aria-hidden="true" />
                    <span>
                      TWIST {activeTwist.order} VOTE{" "}
                      {!twistClock.expired ? `· ${twistClock.compact}` : "OPEN"}
                    </span>
                  </>
                ) : (
                  <span>FINAL VOTE OPEN · {clockMmss}</span>
                )}
              </span>
              <span className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                Vote &rarr;
              </span>
            </button>
          )}

          <div className="sd-chat-feed">
            {detail.messages.length === 0 ? (
              <p className="sd-subtle-text" style={{ fontSize: 12.5, margin: 0 }}>
                No arena messages yet.
              </p>
            ) : (
              detail.messages.map((m) =>
                m.kind === "twist_pitch" || m.kind === "station_back" || m.kind === "gift" ? (
                  <div key={m.id} className={`sd-chat-highlight is-${m.kind}`}>
                    <div className="cp-row-between">
                      <span className="sd-badge-highlight cp-mono">
                        {m.kind === "twist_pitch"
                          ? `SUPER-PITCH${m.amountCents ? ` · ${formatSupportDollars(m.amountCents)}` : ""}`
                          : m.kind === "station_back"
                            ? `STATION 0${m.stationSlot ?? ""} BACKED${m.amountCents ? ` · ${formatSupportDollars(m.amountCents)}` : ""}`
                            : "GIFTED SUBS"}
                      </span>
                      <span className="cp-mono sd-subtle-text">@{m.authorHandle}</span>
                    </div>
                    <div className="sd-chat-body">{m.body}</div>
                  </div>
                ) : (
                  <div key={m.id} className="sd-chat-line">
                    {m.role === "system" ? (
                      <div className="sd-chat-system cp-mono">{m.body}</div>
                    ) : (
                      <>
                        <div className="sd-chat-author-row">
                          <strong
                            className="cp-mono"
                            style={{
                              color: m.role === "host" ? "var(--cp-accent-text)" : "var(--cp-ink)",
                            }}
                          >
                            @{m.authorHandle}
                          </strong>
                          {m.role === "host" && <span className="sd-badge-host cp-mono">HOST</span>}
                          {m.authorHasPass && <span className="sd-badge-pass cp-mono">PASS</span>}
                        </div>
                        <div className="sd-chat-body">{m.body}</div>
                      </>
                    )}
                  </div>
                ),
              )
            )}
          </div>

          <div className="sd-chat-composer-wrap">
            {viewerProfileId ? (
              <form onSubmit={onChat} className="sd-chat-composer">
                <input
                  className="cp-input"
                  maxLength={400}
                  placeholder="Say something to the arena"
                  value={chatBody}
                  onChange={(e) => setChatBody(e.target.value)}
                />
                <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                  Send
                </button>
              </form>
            ) : (
              <div className="sd-subtle-text" style={{ fontSize: 12 }}>
                <Link to="/sign-in" className="cp-link-accent">
                  Sign in
                </Link>{" "}
                to chat in the arena.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3 (Mobile Only): Match Beats + Lineup */}
      {railTab === "lineup" && (
        <div className="sd-rail-panel sd-mobile-lineup-panel">
          <ArenaMatchBeats sd={sd} elapsed={elapsed} nowMs={nowMs} compact />
          <ArenaLineupTable
            sd={sd}
            detail={detail}
            allSlots={allSlots}
            focusedBuilder={focusedBuilder}
            canApplyForOpenSlot={canApplyForOpenSlot}
            viewerProfileId={viewerProfileId}
            backingSlot={backingSlot}
            interactionBusy={interactionBusy}
            onShowApplyForm={onShowApplyForm}
            onSelectStation={onSelectStation}
            onToggleBackingSlot={onToggleBackingSlot}
            onBackStation={onBackStation}
          />
        </div>
      )}
    </aside>
  );
}
