import type { CreatorStreamDetail, CreatorStreamShippedItem } from "../api";
import { formatVideoOffset } from "./helpers";

export interface StreamCheckpointsStripProps {
  detail: CreatorStreamDetail;
  shippedChrono: CreatorStreamShippedItem[];
  nextCheckpointNum: number;
  onJumpToChapter: (seconds: number) => void;
}

export function StreamCheckpointsStrip({
  detail,
  shippedChrono,
  nextCheckpointNum,
  onJumpToChapter,
}: StreamCheckpointsStripProps) {
  const { stream } = detail;
  const isEndedReplay = stream.status === "ended" && Boolean(stream.replayPlaybackUrl);

  return (
    <section className="cwm-checkpoints-block" aria-label="Built today checkpoints">
      {(shippedChrono.length > 0 || detail.activePitch) && (
        <div className="cwm-timeline-track" aria-label="Build checkpoint timeline">
          {shippedChrono.map((item) => {
            const offsetLabel = formatVideoOffset(item.videoOffsetSeconds);
            const canSeek = isEndedReplay && typeof item.videoOffsetSeconds === "number";
            const numLabel = `#${String(item.sequence).padStart(2, "0")}`;
            return canSeek ? (
              <button
                key={item.id}
                type="button"
                className="cwm-timeline-seg is-clickable"
                title={`Jump replay to ${offsetLabel}: ${item.summary}`}
                onClick={() => onJumpToChapter(item.videoOffsetSeconds!)}
              >
                <span className="cp-mono">{numLabel}</span>
                <span className="cwm-timeline-seg-title">{item.summary}</span>
              </button>
            ) : (
              <div key={item.id} className="cwm-timeline-seg" title={item.summary}>
                <span className="cp-mono">{numLabel}</span>
                <span className="cwm-timeline-seg-title">{item.summary}</span>
              </div>
            );
          })}
          {detail.activePitch && (
            <div className="cwm-timeline-seg is-active" title={detail.activePitch.body}>
              <span className="cp-mono">#{String(nextCheckpointNum).padStart(2, "0")} building now</span>
            </div>
          )}
        </div>
      )}

      <div className="cwm-built-grid">
        <div className="cwm-built-summary">
          <h2 className="cwm-built-heading">Built today</h2>
          <span className="cp-mono cwm-subtle">
            {detail.shipped.length} shipped
          </span>
          {detail.activePitch && (
            <span className="cp-mono cwm-accent-text">
              #{String(nextCheckpointNum).padStart(2, "0")} in progress
            </span>
          )}
        </div>

        {shippedChrono.length === 0 ? (
          <div className="cwm-built-empty">
            No checkpoints shipped yet. Completed pitches appear here with votes and timestamps.
          </div>
        ) : (
          <div className="cwm-built-cards">
            {shippedChrono.map((item) => {
              const offsetLabel = formatVideoOffset(item.videoOffsetSeconds);
              const canSeek = isEndedReplay && typeof item.videoOffsetSeconds === "number";
              const numLabel = `#${String(item.sequence).padStart(2, "0")}`;
              return (
                <div key={item.id} className="cwm-checkpoint-card">
                  <div className="cwm-checkpoint-head cp-mono">
                    <span className="cwm-checkpoint-num">
                      <span className="cwm-pip is-done" aria-hidden="true" />
                      {numLabel}
                    </span>
                    {canSeek && offsetLabel ? (
                      <button
                        type="button"
                        className="cwm-seek-btn cp-mono"
                        onClick={() => onJumpToChapter(item.videoOffsetSeconds!)}
                      >
                        ▶ {offsetLabel}
                      </button>
                    ) : offsetLabel ? (
                      <span className="cwm-subtle">{offsetLabel}</span>
                    ) : null}
                  </div>
                  <div className="cwm-checkpoint-title">{item.summary}</div>
                  <div className="cwm-checkpoint-meta cp-mono">
                    <span>@{item.pitchedByHandle}</span>
                    {item.votes !== null && <span>^ {item.votes}</span>}
                    <span>{item.buildMinutes}m</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
