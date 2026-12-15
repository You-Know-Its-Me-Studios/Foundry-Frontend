import type { EpisodicSeriesDetail } from "../api";
import { formatDetailedDelta } from "./helpers";

interface SeriesCommunityRailProps {
  detail: EpisodicSeriesDetail;
  viewerProfileId: string | null | undefined;
  shieldEnabled: boolean;
  highestCompletedEp: number;
  nowMs: number;
  onPollVote: (pollId: string, optionId: string) => void;
}

export function SeriesCommunityRail({
  detail,
  viewerProfileId,
  shieldEnabled,
  highestCompletedEp,
  nowMs,
  onPollVote,
}: SeriesCommunityRailProps) {
  return (
    <aside className="we-community-rail" aria-label="Poll and recap">
      {detail.activePoll && (
        <section className="we-poll-card">
          <div className="we-poll-head">
            <span className="we-poll-kicker">CLIFFHANGER POLL</span>
            <span className="we-poll-close-time">
              {detail.activePoll.closesAt
                ? `CLOSES IN ${formatDetailedDelta(detail.activePoll.closesAt, nowMs).toUpperCase()}`
                : `EPISODE ${detail.activePoll.episodeNumber}`}
            </span>
          </div>

          <h3 className="we-poll-question">{detail.activePoll.question}</h3>
          {detail.activePoll.prompt &&
            detail.activePoll.prompt.trim().toLowerCase() !==
              detail.activePoll.question.trim().toLowerCase() && (
              <p className="we-poll-prompt">{detail.activePoll.prompt}</p>
            )}

          <div className="we-poll-options">
            {detail.activePoll.options.map((opt) => {
              const count = detail.activePoll!.counts[opt.id] ?? 0;
              const pct = detail.activePoll!.totalVotes
                ? Math.round((count / detail.activePoll!.totalVotes) * 100)
                : 0;
              const selected = detail.activePoll!.viewerOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`cp-poll-option ${selected ? "is-selected" : ""}`}
                  onClick={() => onPollVote(detail.activePoll!.id, opt.id)}
                  disabled={!viewerProfileId || detail.activePoll!.status !== "open"}
                >
                  <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                  <div className="cp-poll-option-body">
                    <span>{opt.label}</span>
                    <strong className="cp-mono">{pct}%</strong>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="we-poll-foot">
            <span>{detail.activePoll.totalVotes.toLocaleString("en-US")} votes</span>
            <span>
              {!viewerProfileId
                ? "Sign in to vote."
                : detail.activePoll.viewerOptionId
                  ? "Vote recorded."
                  : "Choose one to vote."}
            </span>
          </div>
        </section>
      )}

      <section id="recap" className="we-recap-card">
        <div className="we-recap-head">
          <span className="we-recap-kicker">YOUR RECAP</span>
          <span className="we-recap-scope">
            {detail.isCreator || !shieldEnabled
              ? "All aired · unlocked"
              : `Through Ep ${highestCompletedEp} · spoiler-safe`}
          </span>
        </div>

        {detail.recapItems.length > 0 ? (
          <div className="we-recap-list">
            {detail.recapItems.map((item) => (
              <div key={item.episodeNumber} className="we-recap-item">
                <div className="we-recap-item-head">
                  <span className="we-ep-code">E{String(item.episodeNumber).padStart(2, "0")}</span>
                  <strong>{item.title}</strong>
                </div>
                <p>{item.summary}</p>
              </div>
            ))}
          </div>
        ) : (
          !detail.nextLockedRecap && (
            <p className="we-recap-empty">
              Mark aired episodes played above to unlock your spoiler-safe chapter recap.
            </p>
          )
        )}

        {detail.nextLockedRecap && (
          <div className="we-recap-locked">
            <span aria-hidden="true">🔒</span>
            <span>
              <strong>
                E{String(detail.nextLockedRecap.episodeNumber).padStart(2, "0")}{" "}
                {detail.nextLockedRecap.title}
              </strong>{" "}
              · mark it played to unlock this recap.
            </span>
          </div>
        )}
      </section>
    </aside>
  );
}
