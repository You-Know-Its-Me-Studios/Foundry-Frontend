import { Link } from "../../components/ApplicationNavigation";
import type { CreatorSprintSummary } from "../api";
import { formatMoneyCents } from "../CreatorShell";
import { DayProgressSegments } from "./DayProgressSegments";
import {
  computeCurrentDay,
  formatShortMonthDay,
  formatShortShipDelta,
  getInitials,
} from "./helpers";

export function FeaturedSprintHero({
  featured,
  nowMs,
}: {
  featured: CreatorSprintSummary;
  nowMs: number;
}) {
  const featuredDay = computeCurrentDay(featured.startsAt, featured.durationDays, featured.currentDay);
  const featuredMilestonesDone = featured.milestones.filter((m) => m.status === "done").length;
  const featuredFundedPct =
    featured.goalCents > 0 ? Math.round((featured.raisedCents / featured.goalCents) * 100) : 0;
  const featuredShipDelta = formatShortShipDelta(featured.unlocksAt, nowMs);
  const featuredVoteDelta = featured.activeVote
    ? formatShortShipDelta(featured.activeVote.closesAt, nowMs)
    : { text: "", urgent: false };

  return (
    <section className="ms-featured" aria-label={`Featured sprint: ${featured.title}`}>
      <div className="ms-featured-left">
        <div className="ms-featured-tags">
          <span className="ms-featured-kicker">FEATURED SPRINT</span>
          <span className="ms-tag-box">{featured.category}</span>
          <span className="ms-day-badge">
            DAY {featuredDay} / {featured.durationDays}
          </span>
        </div>

        <h2 className="ms-featured-title">
          <Link to={`/sprints/${encodeURIComponent(featured.slug)}`}>{featured.title}</Link>
        </h2>
        <p className="ms-featured-tagline">{featured.tagline}</p>

        <div className="ms-creator-row">
          <span className="ms-monogram" aria-hidden="true">
            {getInitials(featured.creator.name)}
          </span>
          <span className="ms-creator-name">
            <strong>{featured.creator.name}</strong>
            {featured.studioName ? ` · ${featured.studioName}` : ""}
          </span>
        </div>

        <div className="ms-progress-block">
          <div className="ms-progress-head">
            <span>SPRINT PROGRESS</span>
            <span>
              SHIPS {formatShortMonthDay(featured.unlocksAt)}
              {featuredShipDelta.text ? ` · IN ${featuredShipDelta.text}` : ""}
            </span>
          </div>
          <DayProgressSegments
            durationDays={featured.durationDays}
            currentDay={featuredDay}
            shipped={featured.status === "unlocked"}
            showLabels
          />
        </div>

        <div className="ms-featured-split">
          {/* Milestones Mini-Checklist */}
          <div className="ms-featured-milestones">
            <div className="ms-subhead">
              <span>MILESTONES</span>
              <strong>
                {featuredMilestonesDone}/{featured.milestones.length} DONE
              </strong>
            </div>
            <ul className="ms-mini-ms-list">
              {featured.milestones.slice(0, 5).map((m) => (
                <li key={m.id} className={`ms-mini-ms-item is-${m.status}`}>
                  <span className={`ms-ms-box is-${m.status}`} aria-hidden="true">
                    {m.status === "done" ? "✓" : m.status === "in_progress" ? "▪" : ""}
                  </span>
                  <span className="ms-mini-ms-title">{m.title}</span>
                  {m.status === "in_progress" && <span className="ms-ms-active-tag">ACTIVE</span>}
                </li>
              ))}
            </ul>
          </div>

          {/* Funding / Backing + CTA */}
          <div className="ms-featured-funding">
            {featured.goalCents > 0 ? (
              <>
                <div className="ms-fund-row">
                  <div className="ms-fund-nums">
                    <strong>{formatMoneyCents(featured.raisedCents)}</strong>
                    <span>/ {formatMoneyCents(featured.goalCents)}</span>
                  </div>
                  <span className="ms-fund-pct">{featuredFundedPct}% FUNDED</span>
                </div>
                <div className="ms-fund-bar">
                  <span style={{ width: `${Math.min(100, featuredFundedPct)}%` }} />
                </div>
                <div className="ms-fund-sub">
                  {featured.backerCount.toLocaleString("en-US")} backers
                  {featured.pledgeTiersCents.includes(0) ? " · tiers from $0 RSVP" : ""}
                </div>
              </>
            ) : (
              <>
                <div className="ms-fund-row">
                  <div className="ms-fund-nums">
                    <strong>{featured.backerCount.toLocaleString("en-US")}</strong>
                    <span>backers</span>
                  </div>
                  <span className="ms-rsvp-tag">RSVP FREE</span>
                </div>
                <div className="ms-free-banner">FREE COMMUNITY SPRINT</div>
              </>
            )}

            <Link
              to={`/sprints/${encodeURIComponent(featured.slug)}`}
              className="cp-btn cp-btn-primary ms-featured-cta"
            >
              <span>VIEW SPRINT</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Right: Real Latest Build Log + Today's Vote Preview */}
      <div className="ms-featured-right">
        <div className="ms-featured-log">
          <div className="ms-subhead">
            <span>LATEST BUILD LOG</span>
            {featured.latestLog && (
              <span>
                DAY {featured.latestLog.dayNumber} · {formatShortMonthDay(featured.latestLog.createdAt)}
              </span>
            )}
          </div>

          {featured.latestLog ? (
            <>
              {featured.latestLog.captureImageUrl && (
                <div className="ms-log-capture-frame">
                  <img
                    src={featured.latestLog.captureImageUrl}
                    alt={featured.latestLog.captureCaption || featured.latestLog.title}
                    className="ms-capture-img"
                  />
                </div>
              )}
              <h3 className="ms-featured-log-title">{featured.latestLog.title}</h3>
              <p className="ms-featured-log-body">{featured.latestLog.body}</p>
              {featured.latestLog.milestoneLabel && (
                <div className="ms-log-ms-pill">✓ {featured.latestLog.milestoneLabel}</div>
              )}
            </>
          ) : (
            <p className="ms-featured-log-empty">
              No daily build log posted yet. Open the sprint to follow along as updates drop.
            </p>
          )}
        </div>

        {featured.activeVote && (
          <div className="ms-featured-vote">
            <div className="ms-subhead">
              <span className="ms-accent-kicker">TODAY&apos;S VOTE</span>
              <span>
                {featuredVoteDelta.text
                  ? `${featuredVoteDelta.text} LEFT TO VOTE`
                  : `DAY ${featured.activeVote.dayNumber}`}
              </span>
            </div>
            <strong className="ms-featured-vote-q">{featured.activeVote.question}</strong>
            {featured.activeVote.leadingOption && (
              <div className="ms-vote-preview-lead">
                <div className="ms-vote-preview-row">
                  <span>{featured.activeVote.leadingOption.title}</span>
                  <strong>{featured.activeVote.leadingOption.percent}%</strong>
                </div>
                <div className="ms-vote-preview-bar">
                  <span style={{ width: `${featured.activeVote.leadingOption.percent}%` }} />
                </div>
              </div>
            )}
            <div className="ms-vote-preview-foot">
              {featured.activeVote.optionCount} options · {featured.activeVote.totalVotes} of{" "}
              {featured.backerCount} backers voted
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function ActiveSprintsSection({
  items,
  nowMs,
  onResetFilters,
}: {
  items: CreatorSprintSummary[];
  nowMs: number;
  onResetFilters: () => void;
}) {
  return (
    <section className="ms-dir-section" aria-label="Active sprints">
      <div className="ms-section-bar">
        <h2>ACTIVE SPRINTS</h2>
        <div className="ms-legend" aria-hidden="true">
          <span>
            <i className="ms-legend-swatch is-done" /> DONE
          </span>
          <span>
            <i className="ms-legend-swatch is-today" /> TODAY
          </span>
          <span>
            <i className="ms-legend-swatch is-upcoming" /> UPCOMING
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="cp-empty-row">
          <span className="cp-muted" style={{ fontSize: 13 }}>
            No active sprints match this filter.
          </span>
          <button type="button" className="cp-btn cp-btn-sm" onClick={onResetFilters}>
            Reset filters
          </button>
        </div>
      ) : (
        <div className="ms-active-grid">
          {items.map((s) => {
            const day = computeCurrentDay(s.startsAt, s.durationDays, s.currentDay);
            const msDone = s.milestones.filter((m) => m.status === "done").length;
            const ship = formatShortShipDelta(s.unlocksAt, nowMs);
            const pct = s.goalCents > 0 ? Math.round((s.raisedCents / s.goalCents) * 100) : 0;

            return (
              <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="ms-sprint-card">
                <div className="ms-card-top-row">
                  <div className="ms-card-tags">
                    <span className="ms-tag-box">{s.category}</span>
                    <span className="ms-dur-tag">{s.durationDays}-DAY</span>
                  </div>
                  <span className={`ms-ship-tag ${ship.urgent ? "is-urgent" : ""}`}>
                    {ship.urgent ? "■ " : ""}SHIPS IN {ship.text}
                  </span>
                </div>

                <div className="ms-card-main-grid">
                  <div className="ms-card-identity">
                    <h3 className="ms-card-title">{s.title}</h3>
                    <p className="ms-card-tagline">{s.tagline}</p>
                    <div className="ms-creator-row">
                      <span className="ms-monogram" aria-hidden="true">
                        {getInitials(s.creator.name)}
                      </span>
                      <span className="ms-creator-name">
                        <strong>{s.creator.name}</strong>
                        {s.studioName ? ` · ${s.studioName}` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="ms-card-metrics">
                    <div className="ms-card-day-row">
                      <span>
                        DAY <strong>{day}</strong>/{s.durationDays}
                      </span>
                      <span>
                        MILESTONES{" "}
                        <strong>
                          {msDone}/{s.milestones.length}
                        </strong>
                      </span>
                    </div>
                    <DayProgressSegments
                      durationDays={s.durationDays}
                      currentDay={day}
                      shipped={false}
                    />

                    <div className="ms-card-fund-block">
                      {s.goalCents > 0 ? (
                        <>
                          <div className="ms-fund-row">
                            <div className="ms-fund-nums is-sm">
                              <strong>{formatMoneyCents(s.raisedCents)}</strong>
                              <span>/ {formatMoneyCents(s.goalCents)}</span>
                            </div>
                            <span className="ms-fund-pct">{pct}% FUNDED</span>
                          </div>
                          <div className="ms-fund-bar">
                            <span style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                          <div className="ms-fund-sub">
                            {s.backerCount.toLocaleString("en-US")} backers
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="ms-fund-row">
                            <div className="ms-fund-nums is-sm">
                              <strong>{s.backerCount.toLocaleString("en-US")}</strong>
                              <span>backers</span>
                            </div>
                            <span className="ms-rsvp-tag">RSVP FREE</span>
                          </div>
                          <div className="ms-free-banner">FREE COMMUNITY SPRINT</div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ShippedSprintsSection({ items }: { items: CreatorSprintSummary[] }) {
  return (
    <section className="ms-dir-section" aria-label="Shipped sprints">
      <div className="ms-section-bar">
        <h2>SHIPPED</h2>
      </div>

      {items.length === 0 ? (
        <div className="cp-empty-row">
          <span className="cp-muted" style={{ fontSize: 13 }}>
            No shipped sprints yet.
          </span>
        </div>
      ) : (
        <div className="ms-shipped-grid">
          {items.map((s) => (
            <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="ms-shipped-card">
              <div className="ms-card-top-row">
                <span className="ms-shipped-badge">✓ SHIPPED</span>
                <span className="ms-dur-tag">
                  {formatShortMonthDay(s.unlocksAt)} · {s.durationDays}-DAY
                </span>
              </div>
              <span className="ms-shipped-cat">{s.category}</span>
              <h3 className="ms-card-title">{s.title}</h3>
              <p className="ms-shipped-creator">
                {s.creator.name}
                {s.studioName ? ` · ${s.studioName}` : ""}
              </p>
              <p className="ms-shipped-summary">{s.deliverableSummary}</p>

              <div className="ms-shipped-stats">
                <span>
                  <strong>{s.backerCount.toLocaleString("en-US")}</strong> BACKERS
                </span>
                <span>
                  {s.goalCents > 0 ? (
                    <>
                      <strong>{formatMoneyCents(s.raisedCents)}</strong> RAISED
                    </>
                  ) : (
                    <strong>FREE COMMUNITY</strong>
                  )}
                </span>
              </div>

              <div className="ms-shipped-cta">
                <span>OPEN DELIVERABLE</span>
                <span aria-hidden="true">&rarr;</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
