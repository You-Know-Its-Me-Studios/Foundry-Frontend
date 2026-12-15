import type { CreatorShowdown } from "../api";
import {
  beatPositionPct,
  formatHmsClock,
  playheadAlignClass,
  type ElapsedMatch,
} from "./helpers";

interface ArenaMatchBeatsProps {
  sd: CreatorShowdown;
  elapsed: ElapsedMatch | null;
  nowMs: number;
  compact?: boolean;
}

export function ArenaMatchBeats({
  sd,
  elapsed,
  nowMs,
  compact = false,
}: ArenaMatchBeatsProps) {
  if (!elapsed) return null;

  const progressPct =
    sd.status === "voting" || sd.status === "completed"
      ? 100
      : sd.status === "scheduled"
        ? 0
        : elapsed.progressPct;
  const isLiveOvertime = sd.status === "live" && elapsed.overtime;
  const orderedTwists = [...sd.twists].sort((a, b) => b.minuteMark - a.minuteMark);
  const nextUpcomingTwist =
    sd.status === "live" && !isLiveOvertime
      ? orderedTwists.find((t) => beatPositionPct(t.minuteMark, sd.durationMinutes) > progressPct) ?? null
      : null;

  return (
    <section className={`sd-beats-card ${compact ? "is-compact" : ""}`} aria-label="Match beats timeline">
      <div className="sd-beats-head cp-mono">
        <span>MATCH BEATS</span>
        <span className={isLiveOvertime ? "sd-accent-text" : "sd-subtle-text"}>
          {sd.status === "live"
            ? isLiveOvertime
              ? "00:00 LEFT · WAITING FOR TOOLS DOWN"
              : `ELAPSED ${elapsed.elapsedLabel} / ${elapsed.totalLabel} · ${elapsed.remainingLabel} LEFT`
            : sd.status === "scheduled"
              ? `00:00 / ${elapsed.totalLabel} · NOT STARTED`
              : `${elapsed.totalLabel} BUILD COMPLETE`}
        </span>
      </div>
      <div className={`sd-beats-track-wrap ${sd.status === "live" ? "has-playhead" : ""}`}>
        <div className="sd-beats-track">
          <span className="sd-beats-fill" style={{ width: `${progressPct}%` }} />
          <span className="sd-beat-dot is-start" style={{ left: "0%" }} aria-hidden="true" />
          {sd.twists.map((t) => {
            const pct = beatPositionPct(t.minuteMark, sd.durationMinutes);
            const passed = progressPct >= pct;
            return (
              <span
                key={t.id}
                className={`sd-beat-dot ${
                  t.status === "voting" ? "is-voting" : t.status === "locked" || passed ? "is-done" : ""
                }`}
                style={{ left: `${pct}%` }}
                aria-hidden="true"
              />
            );
          })}
          <span
            className={`sd-beat-dot is-final ${
              sd.status === "voting" || sd.status === "completed" || isLiveOvertime ? "is-active" : ""
            }`}
            style={{ left: "100%" }}
            aria-hidden="true"
          />
          {sd.status === "live" && (
            <div
              className={`sd-now-playhead ${playheadAlignClass(progressPct)} ${isLiveOvertime ? "is-overtime" : ""}`}
              style={{ left: `${progressPct}%` }}
              aria-label={`Current match position: ${elapsed.elapsedLabel} elapsed`}
            >
              <span className="sd-now-badge cp-mono">
                {isLiveOvertime ? "00:00 · TOOLS DOWN" : `NOW · ${elapsed.elapsedLabel}`}
              </span>
              <span className="sd-now-needle" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
      <div className="sd-beats-cols">
        <div className={`sd-beat-col ${sd.status === "scheduled" ? "is-current-phase" : ""}`}>
          <div className="cp-mono sd-beat-mark is-start">{sd.durationMinutes}:00 · GO</div>
          <div className="sd-beat-detail">
            {sd.status === "scheduled" ? "Pre-match lobby" : "Theme revealed"}
          </div>
        </div>
        {sd.twists.map((t) => {
          const winnerOpt = t.options.find((o) => o.id === t.winningOptionId);
          const tClock = formatHmsClock(t.votingClosesAt, nowMs);
          const isCurrent =
            sd.status === "live" && (t.status === "voting" || nextUpcomingTwist?.id === t.id);
          return (
            <div key={t.id} className={`sd-beat-col ${isCurrent ? "is-current-phase" : ""}`}>
              <div
                className={`cp-mono sd-beat-mark ${
                  t.status === "voting" ? "is-voting" : t.status === "locked" ? "is-done" : ""
                }`}
              >
                {t.minuteMark}:00 · TWIST {t.order}
                {isCurrent && <span className="sd-phase-tag">NEXT</span>}
              </div>
              <div className="sd-beat-detail">
                {winnerOpt
                  ? winnerOpt.title
                  : t.status === "voting"
                    ? !tClock.expired
                      ? `Voting now · closes in ${tClock.compact}`
                      : "Voting now"
                    : "Upcoming"}
              </div>
            </div>
          );
        })}
        <div
          className={`sd-beat-col is-end ${
            sd.status === "voting" || isLiveOvertime || (sd.status === "live" && !nextUpcomingTwist)
              ? "is-current-phase"
              : ""
          }`}
        >
          <div
            className={`cp-mono sd-beat-mark is-final ${
              sd.status === "voting" || sd.status === "completed" || isLiveOvertime ? "is-active" : ""
            }`}
          >
            00:00 · TOOLS DOWN
          </div>
          <div className="sd-beat-detail">
            {isLiveOvertime
              ? "Time up · waiting for host lock"
              : sd.status === "voting"
                ? "Sealed final vote open"
                : sd.status === "completed"
                  ? "Final tally unsealed"
                  : "Sealed final vote opens"}
          </div>
        </div>
      </div>
    </section>
  );
}
