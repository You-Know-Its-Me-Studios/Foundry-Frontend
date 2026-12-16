import type { CreatorSprintDetail } from "../api";
import { formatMoneyCents, type formatCountdownParts } from "../CreatorShell";
import { formatShortMonthDay, type VoteRailTab } from "./helpers";

interface SprintRightRailProps {
  detail: CreatorSprintDetail;
  signedIn: boolean;
  isShipped: boolean;
  countdown: ReturnType<typeof formatCountdownParts>;
  fundedPct: number;
  hasFreeRsvpTier: boolean;
  selectedTier: number;
  setSelectedTier: (tier: number) => void;
  onBack: () => void;
  voteTab: VoteRailTab;
  setVoteTab: (tab: VoteRailTab) => void;
  voteCloseDelta: { text: string; urgent: boolean } | null;
  onBallot: (voteId: string, optionId: string) => void;
}

export function SprintRightRail({
  detail,
  signedIn,
  isShipped,
  countdown,
  fundedPct,
  hasFreeRsvpTier,
  selectedTier,
  setSelectedTier,
  onBack,
  voteTab,
  setVoteTab,
  voteCloseDelta,
  onBallot,
}: SprintRightRailProps) {
  const { sprint } = detail;

  return (
    <aside className="ms-detail-right" aria-label="Backing and daily votes">
      {/* Countdown & Pledge Card */}
      <section className="ms-pledge-card">
        <div className="ms-pledge-clock-block">
          <span className="ms-pledge-kicker">{isShipped ? "BUILD RELEASED" : "SHIPS IN"}</span>
          {isShipped ? (
            <div className="ms-shipped-headline">✓ Shipped {formatShortMonthDay(sprint.unlocksAt)}</div>
          ) : (
            <div className="ms-inline-clock" aria-label="Countdown to ship day">
              <span>
                <strong>{Number(countdown.days)}</strong>
                <em>D</em>
              </span>
              <span>
                <strong>{countdown.hours}</strong>
                <em>H</em>
              </span>
              <span>
                <strong>{countdown.minutes}</strong>
                <em>M</em>
              </span>
            </div>
          )}
        </div>

        {sprint.goalCents > 0 ? (
          <div className="ms-pledge-funding">
            <div className="ms-fund-row">
              <div className="ms-fund-nums">
                <strong>{formatMoneyCents(sprint.raisedCents)}</strong>
                <span>of {formatMoneyCents(sprint.goalCents)}</span>
              </div>
              <span className="ms-fund-pct">{fundedPct}% FUNDED</span>
            </div>
            <div className="ms-fund-bar">
              <span style={{ width: `${Math.min(100, fundedPct)}%` }} />
            </div>
            <div className="ms-fund-sub">
              {sprint.backerCount.toLocaleString("en-US")} backers · Ships{" "}
              {formatShortMonthDay(sprint.unlocksAt)}
            </div>
          </div>
        ) : (
          <div className="ms-pledge-funding">
            <div className="ms-fund-row">
              <div className="ms-fund-nums">
                <strong>{sprint.backerCount.toLocaleString("en-US")}</strong>
                <span>backers</span>
              </div>
              <span className="ms-rsvp-tag">FREE COMMUNITY</span>
            </div>
            <div className="ms-fund-sub">
              Ships {formatShortMonthDay(sprint.unlocksAt)} · $0 RSVP unlocks voting &amp; deliverable
            </div>
          </div>
        )}

        {detail.isBacker ? (
          <div className="ms-backed-banner">
            {detail.viewerPledgeCents && detail.viewerPledgeCents > 0
              ? `✓ Backed (${formatMoneyCents(detail.viewerPledgeCents)}) · Daily voting open`
              : "✓ Backed · Daily voting open"}
          </div>
        ) : (
          <div className="ms-tier-block">
            <span className="ms-pledge-kicker">CHOOSE A TIER</span>
            <div
              className="ms-tier-grid"
              style={{
                gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, sprint.pledgeTiersCents.length))}, minmax(0, 1fr))`,
              }}
            >
              {sprint.pledgeTiersCents.map((tier) => {
                const active = selectedTier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    aria-pressed={active}
                    className={`ms-tier-btn ${active ? "is-selected" : ""}`}
                    onClick={() => setSelectedTier(tier)}
                  >
                    <strong>{tier === 0 ? "$0" : formatMoneyCents(tier)}</strong>
                    <span>{tier === 0 ? "RSVP" : "BACKER"}</span>
                  </button>
                );
              })}
            </div>

            <p className="ms-tier-caption">
              {selectedTier === 0
                ? "Free RSVP unlocks daily backer votes and the finished deliverable on ship day."
                : detail.paidCheckoutAvailable
                  ? `Paid directly to ${detail.creator.name}'s connected Stripe account. Unlocks daily votes and the ship-day deliverable.`
                  : detail.paidCheckoutReason ||
                    "Paid Stripe checkout is unavailable for this sprint right now. Choose $0 RSVP if available."}
            </p>

            <button
              type="button"
              className="cp-btn cp-btn-primary ms-back-cta"
              disabled={!signedIn || (selectedTier > 0 && !detail.paidCheckoutAvailable)}
              onClick={onBack}
            >
              <span>{selectedTier === 0 ? "JOIN FREE SPRINT" : "BACK THIS SPRINT"}</span>
              <strong>{selectedTier === 0 ? "$0 RSVP" : formatMoneyCents(selectedTier)}</strong>
            </button>
          </div>
        )}
      </section>

      {/* Tabbed Today's Vote / Past Votes Card */}
      <section className="ms-votes-card" aria-label="Backer votes">
        <div className="ms-vote-tabs" role="tablist" aria-label="Sprint vote history">
          <button
            type="button"
            role="tab"
            aria-selected={voteTab === "today"}
            className={`ms-vote-tab ${voteTab === "today" ? "is-active" : ""}`}
            onClick={() => setVoteTab("today")}
          >
            Today&apos;s Vote
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={voteTab === "past"}
            className={`ms-vote-tab ${voteTab === "past" ? "is-active" : ""}`}
            onClick={() => setVoteTab("past")}
          >
            Past Votes ({detail.earlierVotes.length})
          </button>
        </div>

        {voteTab === "today" ? (
          detail.activeVote ? (
            <div className="ms-vote-body">
              <div className="ms-subhead">
                <span>DAY {detail.activeVote.dayNumber} VOTE</span>
                {voteCloseDelta?.text && <span>CLOSES IN {voteCloseDelta.text}</span>}
              </div>
              <h3 className="ms-vote-question">{detail.activeVote.question}</h3>
              <p className="ms-vote-sub">
                {detail.activeVote.subtitle} · {detail.activeVote.totalVotes} of{" "}
                {sprint.backerCount.toLocaleString("en-US")} backers voted
              </p>

              <div className="ms-vote-options">
                {detail.activeVote.options.map((opt) => {
                  const count = detail.activeVote!.counts[opt.id] ?? 0;
                  const pct = detail.activeVote!.totalVotes
                    ? Math.round((count / detail.activeVote!.totalVotes) * 100)
                    : 0;
                  const selected = detail.activeVote!.viewerOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`cp-poll-option ms-vote-opt ${selected ? "is-selected" : ""}`}
                      onClick={() => onBallot(detail.activeVote!.id, opt.id)}
                      disabled={!detail.isBacker && !detail.isCreator}
                    >
                      <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                      <div className="cp-poll-option-body">
                        <div className="ms-vote-opt-copy">
                          <strong>{opt.title}</strong>
                          {opt.description && <span>{opt.description}</span>}
                          <em className="ms-vote-opt-count">
                            {count} {count === 1 ? "vote" : "votes"}
                          </em>
                        </div>
                        <strong className="cp-mono">{pct}%</strong>
                      </div>
                    </button>
                  );
                })}
              </div>

              {!detail.isBacker && !detail.isCreator && (
                <div className="ms-vote-lock-note">
                  <span aria-hidden="true">🔒</span>
                  <span>
                    {hasFreeRsvpTier
                      ? "Back to unlock voting. $0 RSVP counts."
                      : "Voting is reserved for backers of this sprint."}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="ms-vote-empty">
              No open vote right now.
              {detail.earlierVotes.length > 0 && (
                <button
                  type="button"
                  className="cp-btn cp-btn-sm"
                  onClick={() => setVoteTab("past")}
                >
                  View {detail.earlierVotes.length} past{" "}
                  {detail.earlierVotes.length === 1 ? "vote" : "votes"}
                </button>
              )}
            </div>
          )
        ) : detail.earlierVotes.length === 0 ? (
          <div className="ms-vote-empty">No past votes recorded yet.</div>
        ) : (
          <div className="ms-past-votes-list">
            {detail.earlierVotes.map((v) => {
              let winnerId: string | null = null;
              let maxCount = -1;
              for (const opt of v.options) {
                const c = v.counts[opt.id] ?? 0;
                if (c > maxCount) {
                  maxCount = c;
                  winnerId = opt.id;
                }
              }
              return (
                <div key={v.id} className="ms-past-vote-item">
                  <div className="ms-subhead">
                    <span>DAY {v.dayNumber} · CLOSED</span>
                    <span>
                      {v.totalVotes} {v.totalVotes === 1 ? "VOTE" : "VOTES"}
                    </span>
                  </div>
                  <strong className="ms-past-vote-q">{v.question}</strong>
                  <div className="ms-past-vote-opts">
                    {v.options.map((opt) => {
                      const count = v.counts[opt.id] ?? 0;
                      const pct = v.totalVotes ? Math.round((count / v.totalVotes) * 100) : 0;
                      const isWinner = v.totalVotes > 0 && opt.id === winnerId;
                      return (
                        <div key={opt.id} className={`ms-past-opt ${isWinner ? "is-winner" : ""}`}>
                          <span className="ms-past-opt-fill" style={{ width: `${pct}%` }} />
                          <div className="ms-past-opt-row">
                            <span>
                              {isWinner ? "✓ " : ""}
                              {opt.title}
                            </span>
                            <strong>{pct}%</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </aside>
  );
}
