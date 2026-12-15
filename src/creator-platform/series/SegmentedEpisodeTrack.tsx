import type { EpisodicSeriesTrackItem } from "../api";
import { formatShortMonthDay } from "./helpers";

export function SegmentedEpisodeTrack({
  items,
  showLabels = false,
  compact = false,
}: {
  items: EpisodicSeriesTrackItem[];
  showLabels?: boolean;
  compact?: boolean;
}) {
  if (items.length === 0) return null;
  const firstScheduledId = items.find((ep) => ep.status === "scheduled")?.id ?? null;
  const firstUnplayedAiredId = items.find((ep) => ep.status === "aired" && !ep.completed)?.id ?? null;
  const renderLabels = showLabels && items.length <= 7;

  return (
    <div className={`we-seg-wrap ${compact ? "is-compact" : ""}`}>
      <div
        className="we-seg-bar"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((ep) => {
          const stateClass = ep.completed
            ? "is-played"
            : ep.status === "aired"
              ? ep.id === firstUnplayedAiredId
                ? "is-new"
                : "is-aired"
              : ep.id === firstScheduledId
                ? "is-next"
                : "is-future";
          return (
            <span
              key={ep.id}
              className={`we-seg-unit ${stateClass}`}
              title={`E${String(ep.episodeNumber).padStart(2, "0")} (${ep.completed ? "Played" : ep.status === "aired" ? "Aired" : "Upcoming"})`}
            />
          );
        })}
      </div>
      {renderLabels && (
        <div
          className="we-seg-labels"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((ep) => {
            const epTag = `E${String(ep.episodeNumber).padStart(2, "0")}`;
            const isNext = ep.id === firstScheduledId;
            const isNew = ep.status === "aired" && !ep.completed && ep.id === firstUnplayedAiredId;
            const statusText = ep.completed
              ? "PLAYED"
              : ep.status === "aired"
                ? isNew
                  ? "NEW"
                  : "AIRED"
                : formatShortMonthDay(ep.airsAt) || "SOON";
            return (
              <span
                key={ep.id}
                className={`we-seg-label ${ep.completed ? "is-played" : isNew ? "is-new" : isNext ? "is-next" : ""}`}
              >
                {epTag} · {statusText}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
