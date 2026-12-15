import { Link } from "../../components/ApplicationNavigation";
import { formatSupportDollars } from "../../video/monetizationApi";
import type { CreatorShowdown, ShowdownBuilder, ShowdownDetail } from "../api";
import { stationStatusLabel, type StationSlotEntry } from "./helpers";

interface ArenaLineupTableProps {
  sd: CreatorShowdown;
  detail: ShowdownDetail;
  allSlots: StationSlotEntry[];
  focusedBuilder: ShowdownBuilder | null;
  canApplyForOpenSlot: boolean;
  viewerProfileId: string | null | undefined;
  backingSlot: 1 | 2 | 3 | 4 | null;
  interactionBusy: boolean;
  onShowApplyForm: () => void;
  onSelectStation: (slot: 1 | 2 | 3 | 4) => void;
  onToggleBackingSlot: (slot: 1 | 2 | 3 | 4) => void;
  onBackStation: (slot: 1 | 2 | 3 | 4, amountCents: number) => void;
}

export function ArenaLineupTable({
  sd,
  detail,
  allSlots,
  focusedBuilder,
  canApplyForOpenSlot,
  viewerProfileId,
  backingSlot,
  interactionBusy,
  onShowApplyForm,
  onSelectStation,
  onToggleBackingSlot,
  onBackStation,
}: ArenaLineupTableProps) {
  return (
    <section className="sd-lineup-card" aria-label="Showdown lineup">
      <div className="sd-lineup-head">
        <div>
          <div className="cp-kicker">LINEUP</div>
          <p className="sd-lineup-subtitle">{sd.subtitle}</p>
        </div>
        <span className="cp-mono sd-subtle-text sd-lineup-clock-meta">
          {sd.durationMinutes} min build · {sd.votingDurationSeconds}s sealed final vote
        </span>
      </div>
      <div className="sd-lineup-table-wrap">
        <table className="sd-lineup-table">
          <thead>
            <tr>
              <th>STN</th>
              <th>CREATOR</th>
              <th>GAME</th>
              <th>STACK</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {allSlots.map(({ slot, builder }) => {
              if (!builder) {
                return (
                  <tr key={slot} className="is-open-row">
                    <td className="cp-mono sd-subtle-text">0{slot}</td>
                    <td>
                      <span className="sd-accent-text" style={{ fontWeight: 600 }}>
                        Open station
                      </span>
                      <div className="cp-mono sd-subtle-text">standby</div>
                    </td>
                    <td className="sd-subtle-text">-</td>
                    <td className="sd-subtle-text">-</td>
                    <td>
                      {canApplyForOpenSlot && viewerProfileId ? (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm cp-btn-primary"
                          onClick={onShowApplyForm}
                        >
                          Apply
                        </button>
                      ) : (
                        <span className="cp-mono sd-subtle-text">OPEN</span>
                      )}
                    </td>
                  </tr>
                );
              }
              const isWinner = sd.status === "completed" && sd.winnerSlot === builder.slot;
              const isFocused = focusedBuilder?.slot === builder.slot;
              const status = stationStatusLabel(builder, sd);
              return (
                <tr
                  key={slot}
                  className={`${isFocused ? "is-focused-row" : ""} ${isWinner ? "is-winner-row" : ""}`}
                  onClick={() => onSelectStation(builder.slot)}
                >
                  <td className="cp-mono sd-lineup-slot">0{slot}</td>
                  <td>
                    <div className="sd-lineup-builder-name">{builder.name}</div>
                    <Link
                      to={`/channel/${encodeURIComponent(builder.handle)}`}
                      className="cp-mono sd-subtle-text sd-handle-link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      @{builder.handle}
                    </Link>
                  </td>
                  <td>
                    <div className="sd-lineup-game">{builder.gameTitle}</div>
                    <div className="sd-lineup-pitch">{builder.gamePitch}</div>
                  </td>
                  <td>
                    <div className="sd-lineup-stack cp-mono">
                      <span>{builder.engine}</span>
                      <span className="sd-subtle-text">
                        {builder.aiStack.length > 0 ? builder.aiStack.join(", ") : "No AI"}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="cp-row" style={{ gap: 6, flexWrap: "wrap" }}>
                      <span
                        className={`cp-mono sd-status-tag ${
                          isWinner
                            ? "is-winner"
                            : builder.liveStatus === "live"
                              ? "is-live"
                              : ""
                        }`}
                      >
                        {status}
                      </span>
                      {(detail.backing?.stationBackingCents?.[String(builder.slot)] ?? 0) > 0 && (
                        <span className="sd-backed-pill cp-mono">
                          {formatSupportDollars(detail.backing!.stationBackingCents[String(builder.slot)]!)} backed
                        </span>
                      )}
                      {viewerProfileId &&
                        sd.status !== "completed" &&
                        builder.profileId !== viewerProfileId &&
                        detail.backing?.stationPayoutReady?.[String(builder.slot)] && (
                          <button
                            type="button"
                            className="cp-btn cp-btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleBackingSlot(builder.slot);
                            }}
                          >
                            {backingSlot === builder.slot ? "Close" : "Back"}
                          </button>
                        )}
                    </div>
                    {backingSlot === builder.slot && (
                      <div
                        className="sd-back-popover"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="cp-mono sd-subtle-text">Back @{builder.handle} directly:</span>
                        {[200, 500, 1000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            className="cp-btn cp-btn-sm cp-btn-primary"
                            disabled={interactionBusy}
                            onClick={() => onBackStation(builder.slot, amt)}
                          >
                            {formatSupportDollars(amt)}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
