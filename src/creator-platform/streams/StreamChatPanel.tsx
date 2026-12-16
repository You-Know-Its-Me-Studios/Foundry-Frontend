import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import { formatMoneyCents } from "../CreatorShell";
import type { CreatorStreamMessage, CreatorStreamPitch } from "../api";

export interface StreamChatPanelProps {
  signedIn: boolean;
  pitchesOnlyChat: boolean;
  onPitchesOnlyChatChange: (checked: boolean) => void;
  topPitch: CreatorStreamPitch | null;
  pitchCount: number;
  visibleMessages: CreatorStreamMessage[];
  pitchVoteMap: Map<string, CreatorStreamPitch>;
  chatInput: string;
  onChatInputChange: (value: string) => void;
  onVote: (pitchId: string) => void;
  onOpenPitchQueue: () => void;
  onSendChat: (e: React.FormEvent) => void;
}

export function StreamChatPanel({
  signedIn,
  pitchesOnlyChat,
  onPitchesOnlyChatChange,
  topPitch,
  pitchCount,
  visibleMessages,
  pitchVoteMap,
  chatInput,
  onChatInputChange,
  onVote,
  onOpenPitchQueue,
  onSendChat,
}: StreamChatPanelProps) {
  return (
    <div className="cwm-rail-panel">
      <div className="cwm-rail-toolbar">
        <span className="cp-mono cwm-rail-toolbar-label">LIVE CHAT</span>
        <label className="cwm-filter-toggle">
          <input
            type="checkbox"
            checked={pitchesOnlyChat}
            onChange={(e) => onPitchesOnlyChatChange(e.target.checked)}
          />
          <span>Pitches only</span>
        </label>
      </div>

      {/* Pinned 1-line Next Up bar so viewers chatting never lose track of the leading pitch */}
      {topPitch && (
        <div className="cwm-chat-nextup">
          <div className="cwm-chat-nextup-copy">
            <span className="cwm-badge-gold">NEXT UP</span>
            <span className="cwm-chat-nextup-text">{topPitch.body}</span>
          </div>
          <div className="cwm-chat-nextup-actions">
            <button
              type="button"
              className={`cwm-mini-vote ${topPitch.viewerVoted ? "is-voted" : ""}`}
              onClick={() => onVote(topPitch.id)}
              disabled={!signedIn}
              title="Upvote top pitch"
            >
              ^ {topPitch.voteCount}
            </button>
            <button
              type="button"
              className="cwm-inline-action cp-mono"
              onClick={onOpenPitchQueue}
            >
              Queue ({pitchCount})
            </button>
          </div>
        </div>
      )}

      <div className="cwm-rail-scroll cwm-chat-feed" aria-live="polite">
        {visibleMessages.length === 0 ? (
          <div className="cwm-rail-empty">
            No messages yet. Say hello or type <span className="cp-mono">/pitch your idea</span>.
          </div>
        ) : (
          visibleMessages.map((msg) =>
            msg.kind === "tip" ? (
              <div key={msg.id} className="cwm-chat-tip">
                <div className="cp-row-between">
                  <span className="cwm-badge-gold">
                    TIP {msg.tipAmountCents ? formatMoneyCents(msg.tipAmountCents) : ""}
                  </span>
                  <span className="cp-mono cwm-subtle">@{msg.authorHandle}</span>
                </div>
                <div className="cwm-chat-card-text">{msg.body}</div>
              </div>
            ) : msg.kind === "boost" ? (
              <div key={msg.id} className="cwm-chat-boost">
                <div className="cp-row-between">
                  <span className="cwm-badge-boost cp-mono">
                    BOOSTED PITCH {msg.tipAmountCents ? formatMoneyCents(msg.tipAmountCents) : ""}
                  </span>
                  <span className="cp-mono cwm-subtle">@{msg.authorHandle}</span>
                </div>
                <div className="cwm-chat-card-text">{msg.body}</div>
              </div>
            ) : msg.kind === "gift" ? (
              <div key={msg.id} className="cwm-chat-gift">
                <div className="cp-row-between">
                  <span className="cwm-badge-gift cp-mono">GIFTED SUBS</span>
                  <span className="cp-mono cwm-subtle">@{msg.authorHandle}</span>
                </div>
                <div className="cwm-chat-card-text">{msg.body}</div>
              </div>
            ) : msg.kind === "pitch" ? (
              <div key={msg.id} className="cwm-chat-pitch">
                <div className="cwm-chat-pitch-main">
                  <div className="cp-mono cwm-chat-pitch-head">
                    <span className="cwm-accent-text">/pitch</span>{" "}
                    <span className="cwm-subtle">@{msg.authorHandle}</span>
                  </div>
                  <div className="cwm-chat-card-text">{msg.body.replace(/^\/pitch\s*/i, "")}</div>
                </div>
                {msg.pitchId && pitchVoteMap.has(msg.pitchId) && (
                  <button
                    type="button"
                    className={`cwm-vote-box cwm-vote-box-sm ${
                      pitchVoteMap.get(msg.pitchId)!.viewerVoted ? "is-voted" : ""
                    }`}
                    onClick={() => onVote(msg.pitchId!)}
                    disabled={!signedIn}
                  >
                    <span aria-hidden="true">^</span>
                    <span className="cp-mono">{pitchVoteMap.get(msg.pitchId)!.voteCount}</span>
                  </button>
                )}
              </div>
            ) : (
              <div key={msg.id} className="cwm-chat-line">
                {msg.role === "system" ? (
                  <span className="cp-mono cwm-chat-system">{msg.body}</span>
                ) : (
                  <>
                    <strong className={msg.role === "host" ? "cwm-accent-text" : "cwm-chat-user"}>
                      @{msg.authorHandle}
                    </strong>{" "}
                    {msg.role === "host" && <span className="cwm-badge-host">HOST</span>}{" "}
                    {msg.authorIsMember && <span className="cwm-badge-member">MEMBER</span>}{" "}
                    {msg.authorHasPass && <span className="cwm-badge-pass">PASS</span>}{" "}
                    <span className="cwm-chat-text">{msg.body}</span>
                  </>
                )}
              </div>
            ),
          )
        )}
      </div>

      <div className="cwm-rail-composer">
        {signedIn ? (
          <form onSubmit={onSendChat} className="cwm-composer-form">
            <input
              className="cwm-composer-input"
              maxLength={400}
              aria-label="Message the room"
              placeholder="Message the room, or /pitch an idea"
              value={chatInput}
              onChange={(e) => onChatInputChange(e.target.value)}
            />
            <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
              Send
            </button>
          </form>
        ) : (
          <Link to="/sign-in" className="cp-btn cp-btn-sm" style={{ width: "100%" }}>
            Sign in to chat
          </Link>
        )}
      </div>
    </div>
  );
}
