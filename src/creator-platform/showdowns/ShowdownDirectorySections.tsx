import { Link } from "../../components/ApplicationNavigation";
import type { CreatorShowdown } from "../api";
import {
  activeBuildersFor,
  ALL_STATION_SLOTS,
  beatPositionPct,
  formatElapsedMatch,
  formatHmsClock,
  formatScheduledBadge,
  formatShortDate,
  openSlotsFor,
  stationSlotsFor,
  type DirectoryFilter,
} from "./helpers";

interface FeaturedLiveSectionProps {
  featuredLive: CreatorShowdown;
  secondaryLive: CreatorShowdown[];
  nowMs: number;
}

export function FeaturedLiveSection({
  featuredLive,
  secondaryLive,
  nowMs,
}: FeaturedLiveSectionProps) {
  const sd = featuredLive;
  const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
  const activeBuilders = activeBuildersFor(sd);
  const slots = stationSlotsFor(sd);
  const clock = formatHmsClock(sd.endsAt, nowMs);
  const elapsed = formatElapsedMatch(sd.startedAt, sd.endsAt, sd.durationMinutes, nowMs);
  const activeTwist = sd.twists.find((t) => t.status === "voting") ?? null;
  const twistClock = formatHmsClock(activeTwist?.votingClosesAt ?? null, nowMs);

  return (
    <section className="sd-section" aria-label="Featured live showdown">
      <div className="sd-live-hero">
        <div className="sd-hero-info">
          <div className="sd-hero-info-top">
            <div className="sd-hero-meta-row">
              <span className="sd-badge-live">
                <span className="sd-badge-sq" aria-hidden="true" />
                LIVE
              </span>
              <span className="cp-mono sd-meta-muted">
                SHOWDOWN #{sd.number} · {sd.durationMinutes} MIN
              </span>
            </div>
            <h2 className="cp-display sd-hero-theme">{sd.theme}</h2>
            <p className="sd-hero-subtitle">{sd.subtitle}</p>
          </div>

          <div className="sd-hero-clock-block">
            <div className="cp-kicker">TIME LEFT</div>
            <div className="sd-hero-clock cp-mono">{clock.hms}</div>
            {activeTwist && (
              <div className="sd-hero-twist-line cp-mono">
                <span className="sd-live-sq" aria-hidden="true" />
                <span>
                  TWIST {activeTwist.order} VOTE{" "}
                  {!twistClock.expired ? `CLOSES IN ${twistClock.compact}` : "LIVE NOW"}
                </span>
              </div>
            )}
          </div>

          <div className="sd-mini-beats">
            <div className="sd-mini-beats-labels cp-mono">
              <span>{sd.durationMinutes}:00</span>
              <span className={elapsed.overtime ? "sd-accent-text" : "sd-live-text"}>
                {elapsed.overtime ? "WAITING FOR TOOLS DOWN" : `NOW · ${elapsed.remainingLabel} LEFT`}
              </span>
              <span>00:00</span>
            </div>
            <div className="sd-mini-beats-track">
              <span className="sd-mini-beats-fill" style={{ width: `${elapsed.progressPct}%` }} />
              <span className="sd-beat-dot is-start" style={{ left: "0%" }} aria-hidden="true" />
              {sd.twists.map((t) => {
                const pct = beatPositionPct(t.minuteMark, sd.durationMinutes);
                return (
                  <span
                    key={t.id}
                    className={`sd-beat-dot ${
                      t.status === "voting"
                        ? "is-voting"
                        : t.status === "locked" || elapsed.progressPct >= pct
                          ? "is-done"
                          : ""
                    }`}
                    style={{ left: `${pct}%` }}
                    title={`Twist ${t.order} (${t.minuteMark}:00)`}
                    aria-hidden="true"
                  />
                );
              })}
              <span className="sd-beat-dot is-final" style={{ left: "100%" }} aria-hidden="true" />
              <span
                className={`sd-now-pin ${elapsed.overtime ? "is-overtime" : ""}`}
                style={{ left: `${elapsed.progressPct}%` }}
                aria-hidden="true"
              />
            </div>
            {sd.twists.length > 0 && (
              <div className="sd-mini-beats-twists cp-mono">
                {sd.twists.map((t) => (
                  <span
                    key={t.id}
                    className={t.status === "voting" ? "sd-live-text" : "sd-subtle-text"}
                  >
                    TWIST {t.order}
                    {t.status === "voting" ? " · VOTING" : t.status === "locked" ? " · LOCKED" : ""}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="sd-hero-footer">
            <div className="sd-hero-stats cp-mono">
              {typeof sd.viewerCount === "number" && sd.viewerCount > 0 && (
                <span>{sd.viewerCount.toLocaleString("en-US")} watching</span>
              )}
              <span>
                {activeBuilders.length} {activeBuilders.length === 1 ? "creator" : "creators"} locked
              </span>
              <span>
                {sd.twists.length} {sd.twists.length === 1 ? "twist" : "twists"}
              </span>
            </div>
            <Link to={arenaHref} className="cp-btn cp-btn-primary sd-hero-cta">
              Enter arena &rarr;
            </Link>
          </div>
        </div>

        <div className="sd-hero-quad" data-count={slots.length}>
          {slots.map(({ slot, builder }) => {
            if (!builder) {
              return (
                <Link key={slot} to={arenaHref} className="sd-quad-tile is-open">
                  <div className="sd-quad-open-body">
                    <span className="sd-open-plus" aria-hidden="true">+</span>
                    <div className="cp-mono sd-open-title">STATION 0{slot} · OPEN</div>
                    <div className="sd-open-copy">
                      A creator can still claim this station. Apply from the arena.
                    </div>
                  </div>
                  <div className="sd-quad-foot">
                    <div>
                      <div className="cp-mono sd-subtle-text">0{slot} standby</div>
                      <div className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                        OPEN SLOT
                      </div>
                    </div>
                  </div>
                </Link>
              );
            }
            const thumb = builder.liveThumbnailUrl || builder.replayThumbnailUrl || null;
            const isLive = builder.liveStatus === "live";
            return (
              <Link key={slot} to={arenaHref} className="sd-quad-tile">
                <div className="sd-quad-media">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={`Station 0${slot} ${builder.gameTitle} by ${builder.name}`}
                      className="sd-thumb-img"
                      loading="lazy"
                    />
                  ) : (
                    <div className="sd-quad-standby">
                      <span className="cp-mono sd-standby-code">STN 0{slot}</span>
                      <span className="sd-standby-label">
                        {builder.inviteStatus === "invited"
                          ? "INVITED"
                          : isLive
                            ? "LIVE FEED"
                            : "OFFLINE"}
                      </span>
                    </div>
                  )}
                  <div className="sd-quad-badges">
                    <span className="sd-stn-chip cp-mono">0{slot}</span>
                    {isLive ? (
                      <span className="sd-badge-live">
                        <span className="sd-badge-sq" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : (
                      <span className="sd-badge-dark cp-mono">
                        {builder.inviteStatus === "invited" ? "INVITED" : "STANDBY"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="sd-quad-foot">
                  <div className="sd-quad-foot-main">
                    <div className="cp-mono sd-quad-handle">
                      <span className="sd-accent-text">0{slot}</span> @{builder.handle}
                    </div>
                    <div className="sd-quad-game">{builder.gameTitle}</div>
                  </div>
                  <div className="sd-quad-foot-right">
                    <span className="cp-mono sd-subtle-text">{builder.engine}</span>
                    {isLive && <span className="sd-live-sq" aria-hidden="true" />}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {secondaryLive.length > 0 && (
        <div className="sd-secondary-grid">
          {secondaryLive.map((extra) => (
            <Link
              key={extra.id}
              to={`/showdowns/${encodeURIComponent(extra.slug)}`}
              className="cp-card cp-pillar-card"
            >
              <div className="cp-stack-sm">
                <div className="cp-row-between">
                  <span className="sd-badge-live">
                    <span className="sd-badge-sq" aria-hidden="true" />
                    LIVE
                  </span>
                  <span className="cp-mono sd-subtle-text">
                    #{extra.number} · {activeBuildersFor(extra).length}/4 builders
                  </span>
                </div>
                <h3 className="cp-display cp-display-md" style={{ textTransform: "uppercase" }}>
                  {extra.theme}
                </h3>
                <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                  {extra.subtitle}
                </p>
              </div>
              <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                <span className="cp-mono sd-subtle-text">
                  {extra.durationMinutes} min · {extra.twists.length} twists
                </span>
                <span className="cp-link-accent">Enter arena &rarr;</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

interface VotingShowdownsSectionProps {
  items: CreatorShowdown[];
  nowMs: number;
}

export function VotingShowdownsSection({ items, nowMs }: VotingShowdownsSectionProps) {
  return (
    <section className="sd-section" aria-label="Voting showdowns">
      <div className="sd-section-head">
        <h2 className="sd-section-title cp-mono">VOTING · BUILDS LOCKED</h2>
        <span className="sd-section-rule" aria-hidden="true" />
        <span className="sd-section-count cp-mono">
          {items.length} {items.length === 1 ? "MATCH" : "MATCHES"}
        </span>
      </div>
      <div className="sd-vote-grid">
        {items.map((sd) => {
          const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
          const slots = stationSlotsFor(sd);
          const activeCount = activeBuildersFor(sd).length;
          const voteClock = formatHmsClock(sd.votingEndsAt, nowMs);
          const ballotCount = sd.finalVoteCount ?? 0;

          return (
            <article key={sd.id} className="sd-vote-card">
              <div className="sd-vote-card-head">
                <span className="sd-badge-gold-outline cp-mono">VOTING · BUILDS LOCKED</span>
                <span className="cp-mono sd-subtle-text">
                  #{sd.number} · {sd.durationMinutes} MIN
                </span>
              </div>
              <div className="sd-vote-card-copy">
                <h3 className="cp-display sd-card-theme">{sd.theme}</h3>
                <p className="sd-card-subtitle">{sd.subtitle}</p>
                <div className="cp-mono sd-card-meta">
                  {activeCount} {activeCount === 1 ? "builder" : "builders"} · {sd.twists.length}{" "}
                  {sd.twists.length === 1 ? "twist" : "twists"}
                  {ballotCount > 0
                    ? ` · ${ballotCount.toLocaleString("en-US")} sealed ${ballotCount === 1 ? "vote" : "votes"}`
                    : ""}
                </div>
              </div>

              <div className="sd-vote-stations">
                {slots.map(({ slot, builder }) =>
                  builder ? (
                    <div key={slot} className="sd-vote-stn">
                      <div className="sd-vote-stn-thumb">
                        {builder.replayThumbnailUrl ? (
                          <img
                            src={builder.replayThumbnailUrl}
                            alt={`${builder.gameTitle} replay`}
                            className="sd-thumb-img"
                            loading="lazy"
                          />
                        ) : (
                          <div className="sd-vote-stn-placeholder cp-mono">0{slot}</div>
                        )}
                        <span className="sd-lock-pip" title="Build locked" aria-hidden="true" />
                      </div>
                      <div className="sd-vote-stn-info">
                        <div className="cp-mono sd-vote-stn-handle">
                          <span className="sd-accent-text">0{slot}</span> @{builder.handle}
                        </div>
                        <div className="sd-vote-stn-game">{builder.gameTitle}</div>
                        <div className="cp-mono sd-vote-stn-engine">{builder.engine}</div>
                      </div>
                    </div>
                  ) : (
                    <div key={slot} className="sd-vote-stn is-empty">
                      <div className="sd-vote-stn-thumb sd-vote-stn-empty-box cp-mono">
                        NO BUILD
                      </div>
                      <div className="sd-vote-stn-info">
                        <div className="cp-mono sd-subtle-text">0{slot} empty</div>
                        <div className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                          Station unused
                        </div>
                      </div>
                    </div>
                  ),
                )}
              </div>

              <div className="sd-vote-card-foot">
                <div className="sd-vote-clock-block">
                  <span className="cp-kicker">
                    {!voteClock.expired ? "VOTING CLOSES IN" : "SEALED BALLOT"}
                  </span>
                  <span className="sd-vote-clock cp-mono">
                    {!voteClock.expired ? voteClock.compact : "OPEN"}
                  </span>
                </div>
                <Link to={arenaHref} className="cp-btn cp-btn-primary cp-btn-sm sd-vote-cta">
                  Cast your sealed vote &rarr;
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

interface UpcomingShowdownsSectionProps {
  items: CreatorShowdown[];
}

export function UpcomingShowdownsSection({ items }: UpcomingShowdownsSectionProps) {
  return (
    <section className="sd-section" aria-label="Upcoming scheduled showdowns">
      <div className="sd-section-head">
        <h2 className="sd-section-title cp-mono">UP NEXT</h2>
        <span className="sd-section-rule" aria-hidden="true" />
        <span className="sd-section-count cp-mono">{items.length} SCHEDULED</span>
      </div>
      <div className="sd-upcoming-grid">
        {items.map((sd) => {
          const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
          const dateBadge = formatScheduledBadge(sd.startedAt);
          const activeCount = activeBuildersFor(sd).length;
          const openSlots = openSlotsFor(sd);
          return (
            <Link key={sd.id} to={arenaHref} className="sd-upcoming-card">
              <div className="sd-upcoming-date cp-mono">
                <span className="sd-subtle-text">{dateBadge.weekday}</span>
                <span className="sd-upcoming-day">{dateBadge.day}</span>
                {dateBadge.month && <span className="sd-subtle-text">{dateBadge.month}</span>}
                <span className="sd-upcoming-time">{dateBadge.timeUtc}</span>
              </div>
              <div className="sd-upcoming-body">
                <div className="sd-upcoming-meta cp-mono">
                  <span className="sd-badge-neutral">SCHEDULED</span>
                  <span className="sd-subtle-text">
                    #{sd.number} · {sd.durationMinutes} MIN
                  </span>
                </div>
                <h3 className="cp-display sd-upcoming-theme">{sd.theme}</h3>
                <p className="sd-card-subtitle">{sd.subtitle}</p>
              </div>
              <div className="sd-upcoming-slots cp-mono">
                <div className="sd-slot-pips" aria-hidden="true">
                  {ALL_STATION_SLOTS.map((slot) => (
                    <span
                      key={slot}
                      className={`sd-slot-pip ${openSlots.includes(slot) ? "is-open" : "is-filled"}`}
                    />
                  ))}
                </div>
                {openSlots.length > 0 ? (
                  <span className="sd-accent-text">
                    {openSlots.length} OPEN {openSlots.length === 1 ? "SLOT" : "SLOTS"}
                  </span>
                ) : (
                  <span className="sd-subtle-text">ROSTER FULL</span>
                )}
                <span className="sd-subtle-text">{activeCount}/4 builders</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

interface CompletedShowdownsSectionProps {
  items: CreatorShowdown[];
  visibleItems: CreatorShowdown[];
  filter: DirectoryFilter;
  showAllCompleted: boolean;
  onToggleShowAll: () => void;
}

export function CompletedShowdownsSection({
  items,
  visibleItems,
  filter,
  showAllCompleted,
  onToggleShowAll,
}: CompletedShowdownsSectionProps) {
  return (
    <section className="sd-section" aria-label="Completed showdowns">
      <div className="sd-section-head">
        <h2 className="sd-section-title cp-mono">COMPLETED</h2>
        <span className="sd-section-rule" aria-hidden="true" />
        {filter === "all" && items.length > 6 ? (
          <button
            type="button"
            className="sd-section-action cp-mono"
            onClick={onToggleShowAll}
          >
            {showAllCompleted ? "SHOW FEWER" : `VIEW ALL ${items.length}`}
          </button>
        ) : (
          <span className="sd-section-count cp-mono">{items.length}</span>
        )}
      </div>
      <div className="sd-done-grid">
        {visibleItems.map((sd) => {
          const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
          const builders = activeBuildersFor(sd);
          const winner =
            (sd.winnerSlot != null ? builders.find((b) => b.slot === sd.winnerSlot) : null) ??
            builders[0] ??
            null;
          const others = winner ? builders.filter((b) => b.slot !== winner.slot) : [];
          const completedDate = formatShortDate(sd.votingEndsAt || sd.endsAt || sd.updatedAt);
          const totalVotes = sd.finalVoteCount ?? 0;

          return (
            <Link key={sd.id} to={arenaHref} className="sd-done-card">
              <div className="sd-done-head">
                <span className="sd-badge-neutral cp-mono">COMPLETED</span>
                <span className="cp-mono sd-subtle-text">
                  #{sd.number}
                  {completedDate ? ` · ${completedDate}` : ""}
                </span>
              </div>
              <h3 className="cp-display sd-done-theme">{sd.theme}</h3>

              {winner && (
                <div className="sd-done-winner">
                  <div className="sd-done-thumb">
                    {winner.replayThumbnailUrl ? (
                      <img
                        src={winner.replayThumbnailUrl}
                        alt={`${winner.gameTitle} replay`}
                        className="sd-thumb-img"
                        loading="lazy"
                      />
                    ) : (
                      <div className="sd-vote-stn-placeholder cp-mono">0{winner.slot}</div>
                    )}
                  </div>
                  <div className="sd-done-winner-meta">
                    <span className="sd-badge-winner cp-mono">
                      {sd.winnerSlot != null ? `WINNER · 0${winner.slot}` : `STATION 0${winner.slot}`}
                    </span>
                    <div className="sd-done-game">{winner.gameTitle}</div>
                    <div className="cp-mono sd-subtle-text">
                      @{winner.handle} · {winner.engine}
                    </div>
                  </div>
                </div>
              )}

              <div className="sd-done-stats">
                <div className="sd-done-tally">
                  {sd.winnerVotePercent != null && totalVotes > 0
                    ? `${sd.winnerVotePercent}% of ${totalVotes.toLocaleString("en-US")} sealed ${
                        totalVotes === 1 ? "vote" : "votes"
                      }`
                    : totalVotes > 0
                      ? `${totalVotes.toLocaleString("en-US")} sealed ${
                          totalVotes === 1 ? "vote" : "votes"
                        } tallied`
                      : "Final results posted"}
                </div>
                {others.length > 0 && (
                  <div className="cp-mono sd-done-others">
                    {others.map((b) => `0${b.slot} @${b.handle}`).join(" · ")}
                  </div>
                )}
              </div>

              <div className="sd-done-foot">
                <span>Watch replay</span>
                <span aria-hidden="true">&#9654;</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
