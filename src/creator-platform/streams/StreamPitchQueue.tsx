import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import { formatSupportDollars } from "../../video/monetizationApi";
import type { CreatorStreamDetail } from "../api";
import { formatRelativeAge } from "./helpers";

export interface StreamPitchQueueProps {
  detail: CreatorStreamDetail;
  signedIn: boolean;
  sort: "top" | "new";
  onSortChange: (sort: "top" | "new") => void;
  nowMs: number;
  canBoostPitches: boolean;
  boostingPitchId: string | null;
  onToggleBoostingPitch: (pitchId: string) => void;
  boostBusy: boolean;
  pitchInput: string;
  onPitchInputChange: (value: string) => void;
  onVote: (pitchId: string) => void;
  onActivatePitch: (pitchId: string | null) => void;
  onBoostPitch: (amountCents: number, pitchId?: string) => void;
  onSubmitPitch: (e: React.FormEvent) => void;
}

export function StreamPitchQueue({
  detail,
  signedIn,
  sort,
  onSortChange,
  nowMs,
  canBoostPitches,
  boostingPitchId,
  onToggleBoostingPitch,
  boostBusy,
  pitchInput,
  onPitchInputChange,
  onVote,
  onActivatePitch,
  onBoostPitch,
  onSubmitPitch,
}: StreamPitchQueueProps) {
  return (
    <div className="cwm-rail-panel">
      <div className="cwm-rail-toolbar">
        <span className="cp-mono cwm-rail-toolbar-label">
          PITCH QUEUE <strong className="cwm-rail-count">{detail.pitches.length}</strong>
        </span>
        <div className="cwm-sort-pills">
          <button
            type="button"
            className={`cwm-sort-btn ${sort === "top" ? "is-active" : ""}`}
            onClick={() => onSortChange("top")}
          >
            Top
          </button>
          <button
            type="button"
            className={`cwm-sort-btn ${sort === "new" ? "is-active" : ""}`}
            onClick={() => onSortChange("new")}
          >
            New
          </button>
        </div>
      </div>

      <div className="cwm-rail-scroll">
        {detail.pitches.length === 0 ? (
          <div className="cwm-rail-empty">
            No pitches queued yet. Submit an idea below or post <span className="cp-mono">/pitch</span> in chat.
          </div>
        ) : (
          <div className="cwm-pitch-list">
            {detail.pitches.map((p, index) => {
              const isNextUp = index === 0 && sort === "top";
              const rank = String(index + 1).padStart(2, "0");
              const age = formatRelativeAge(p.createdAt, nowMs);
              return (
                <div key={p.id} className={`cwm-pitch-row ${isNextUp ? "is-next-up" : ""}`}>
                  <span className="cp-mono cwm-pitch-rank">{rank}</span>
                  <button
                    type="button"
                    className={`cwm-vote-box ${p.viewerVoted ? "is-voted" : ""}`}
                    onClick={() => onVote(p.id)}
                    disabled={!signedIn}
                    aria-pressed={p.viewerVoted}
                    title={signedIn ? "Toggle upvote" : "Sign in to vote"}
                  >
                    <span className="cwm-vote-caret" aria-hidden="true">^</span>
                    <span className="cp-mono cwm-vote-num">{p.voteCount}</span>
                  </button>
                  <div className="cwm-pitch-content">
                    <div className="cp-row" style={{ gap: 6, flexWrap: "wrap" }}>
                      {isNextUp && <span className="cwm-badge-gold">NEXT UP</span>}
                      {(p.boostCents ?? 0) > 0 && (
                        <span className="cwm-badge-boost cp-mono">
                          {formatSupportDollars(p.boostCents!)} BOOSTED
                        </span>
                      )}
                    </div>
                    <div className="cwm-pitch-body">{p.body}</div>
                    <div className="cwm-pitch-meta cp-mono">
                      <span>@{p.authorHandle}</span>
                      {age && <span>· {age}</span>}
                      {canBoostPitches && (
                        <button
                          type="button"
                          className="cwm-inline-action"
                          onClick={() => onToggleBoostingPitch(p.id)}
                        >
                          {boostingPitchId === p.id ? "Cancel" : "Boost"}
                        </button>
                      )}
                      {detail.isHost && (
                        <button
                          type="button"
                          className="cwm-inline-action"
                          onClick={() => onActivatePitch(p.id)}
                        >
                          Build now
                        </button>
                      )}
                    </div>
                    {boostingPitchId === p.id && canBoostPitches && (
                      <div className="cwm-boost-picker">
                        <span className="cp-mono cwm-subtle">Boost pitch:</span>
                        {[100, 300, 500].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            className="cp-btn cp-btn-sm cp-btn-primary"
                            disabled={boostBusy}
                            onClick={() => onBoostPitch(amt, p.id)}
                          >
                            {formatSupportDollars(amt)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="cwm-rail-composer">
        {signedIn ? (
          <div className="cp-stack-sm" style={{ gap: 6 }}>
            <form onSubmit={onSubmitPitch} className="cwm-composer-form">
              <input
                className="cwm-composer-input"
                maxLength={200}
                aria-label={`Pitch a feature for ${detail.host.name}`}
                placeholder={`Pitch a small feature for ${detail.host.name}`}
                value={pitchInput}
                onChange={(e) => onPitchInputChange(e.target.value)}
              />
              <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                Pitch
              </button>
            </form>
            {canBoostPitches && (
              <div className="cwm-boost-picker">
                <span className="cp-mono cwm-subtle">Or highlight at top:</span>
                {[100, 300, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="cp-btn cp-btn-sm"
                    disabled={boostBusy || pitchInput.trim().length < 4}
                    onClick={() => onBoostPitch(amt)}
                  >
                    Boost {formatSupportDollars(amt)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <Link to="/sign-in" className="cp-btn cp-btn-sm" style={{ width: "100%" }}>
            Sign in to pitch or upvote
          </Link>
        )}
      </div>
    </div>
  );
}
