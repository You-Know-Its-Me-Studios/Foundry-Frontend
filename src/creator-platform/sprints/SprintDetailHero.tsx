import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import type { CreatorSprintDetail, SprintMilestone } from "../api";
import type { formatCountdownParts } from "../CreatorShell";
import { DayProgressSegments } from "./DayProgressSegments";
import { formatDayDateShort, getInitials } from "./helpers";
import { SprintCreatorDrawer } from "./SprintCreatorDrawer";
import type { SprintLogFormState, SprintVoteFormState } from "./useSprintDetail";

interface SprintDetailHeroProps {
  detail: CreatorSprintDetail;
  isShipped: boolean;
  countdown: ReturnType<typeof formatCountdownParts>;
  logsByDay: Map<number, string>;
  milestonesByDay: Map<number, { index: number; milestone: SprintMilestone }[]>;
  showStudio: boolean;
  onToggleStudio: () => void;
  onJumpToDayLog: (day: number) => void;
  logForm: SprintLogFormState;
  setLogForm: React.Dispatch<React.SetStateAction<SprintLogFormState>>;
  voteForm: SprintVoteFormState;
  setVoteForm: React.Dispatch<React.SetStateAction<SprintVoteFormState>>;
  deliverableUrlInput: string;
  setDeliverableUrlInput: (value: string) => void;
  onPostLog: (e: React.FormEvent) => void;
  onCreateVote: (e: React.FormEvent) => void;
  onUnlockBuild: (e: React.FormEvent) => void;
}

export function SprintDetailHero({
  detail,
  isShipped,
  countdown,
  logsByDay,
  milestonesByDay,
  showStudio,
  onToggleStudio,
  onJumpToDayLog,
  logForm,
  setLogForm,
  voteForm,
  setVoteForm,
  deliverableUrlInput,
  setDeliverableUrlInput,
  onPostLog,
  onCreateVote,
  onUnlockBuild,
}: SprintDetailHeroProps) {
  const { sprint } = detail;

  return (
    <section className="ms-detail-hero">
      <div className="ms-back-bar">
        <Link to="/sprints" className="cp-back-link">
          &larr; Micro-Sprints
        </Link>
      </div>

      <div className="ms-detail-badges">
        <span className="ms-tag-box">{sprint.category}</span>
        <span className="ms-tag-box">{sprint.durationDays}-DAY SPRINT</span>
        <span className={`ms-state-pill is-${sprint.status}`}>
          {sprint.status === "unlocked"
            ? "✓ SHIPPED"
            : sprint.status === "cancelled"
              ? "CANCELLED"
              : "■ ACTIVE"}
        </span>
      </div>

      <h1 className="ms-detail-title">{sprint.title}</h1>
      <p className="ms-detail-tagline">{sprint.tagline}</p>

      <div className="ms-detail-creator-row">
        <div className="ms-creator-row">
          <span className="ms-monogram" aria-hidden="true">
            {getInitials(detail.creator.name)}
          </span>
          <span className="ms-creator-name">
            <strong>{detail.creator.name}</strong>
            {sprint.studioName ? ` · ${sprint.studioName}` : ""}
          </span>
        </div>

        <div className="ms-detail-creator-actions">
          {sprint.streamSlug && (
            <Link to={`/live/${encodeURIComponent(sprint.streamSlug)}`} className="cp-btn cp-btn-sm">
              ▶ Watch build stream
            </Link>
          )}
          {detail.isCreator && (
            <button
              type="button"
              className={`cp-btn cp-btn-sm ${showStudio ? "cp-btn-primary" : ""}`}
              onClick={onToggleStudio}
            >
              {showStudio ? "Close controls" : "Creator controls"}
            </button>
          )}
        </div>
      </div>

      {/* Desktop Interactive Sprint Arc */}
      <div className="ms-arc-wrap">
        <div className="ms-subhead">
          <span>SPRINT ARC</span>
          <span className="ms-arc-hint">Select a day to jump to its log</span>
        </div>
        <div
          className="ms-arc-grid"
          style={{ gridTemplateColumns: `repeat(${Math.min(sprint.durationDays, 14)}, minmax(96px, 1fr))` }}
        >
          {Array.from({ length: sprint.durationDays }, (_, idx) => {
            const day = idx + 1;
            const isDone = isShipped || day < detail.currentDay;
            const isToday = !isShipped && day === detail.currentDay;
            const isShipDay = day === sprint.durationDays;
            const dayMilestones = milestonesByDay.get(day) ?? [];
            const hasLog = logsByDay.has(day);

            return (
              <div
                key={day}
                className={`ms-arc-cell ${isDone ? "is-done" : isToday ? "is-today" : "is-future"}`}
              >
                <div className="ms-arc-cell-top">
                  <span className="ms-arc-day-label">
                    DAY {day}
                    {isToday ? " · TODAY" : isShipDay ? " · SHIP" : ""}
                  </span>
                  <span className="ms-arc-date">{formatDayDateShort(sprint.startsAt, day)}</span>
                </div>

                <div className="ms-arc-cell-body">
                  {dayMilestones.map(({ index, milestone }) => (
                    <div key={milestone.id} className={`ms-arc-ms is-${milestone.status}`}>
                      <span className="ms-arc-ms-kicker">
                        {milestone.status === "done"
                          ? `◆ M${index} DONE`
                          : milestone.status === "in_progress"
                            ? `◆ M${index} ACTIVE`
                            : `◇ M${index} PLANNED`}
                      </span>
                      <span className="ms-arc-ms-title">{milestone.title}</span>
                    </div>
                  ))}
                  {isToday && dayMilestones.length === 0 && detail.activeVote && (
                    <span className="ms-arc-note">Day {day} vote open.</span>
                  )}
                </div>

                {hasLog && (
                  <button
                    type="button"
                    className="ms-arc-log-btn"
                    onClick={() => onJumpToDayLog(day)}
                  >
                    LOG &darr;
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Compact Countdown & Day Bar */}
      <div className="ms-mob-progress-card">
        <div className="ms-mob-progress-head">
          <div className="ms-mob-ship-clock">
            <span className="ms-mob-ship-kicker">{isShipped ? "SHIPPED" : "SHIPS IN"}</span>
            {!isShipped && (
              <strong>
                {Number(countdown.days)}
                <em>D</em> {countdown.hours}
                <em>H</em> {countdown.minutes}
                <em>M</em>
              </strong>
            )}
          </div>
          <span className="ms-mob-day-count">
            DAY {detail.currentDay}/{sprint.durationDays}
          </span>
        </div>
        <DayProgressSegments
          durationDays={sprint.durationDays}
          currentDay={detail.currentDay}
          shipped={isShipped}
          showLabels
        />
      </div>

      {/* Creator Controls Drawer */}
      {detail.isCreator && showStudio && (
        <SprintCreatorDrawer
          durationDays={sprint.durationDays}
          logForm={logForm}
          setLogForm={setLogForm}
          voteForm={voteForm}
          setVoteForm={setVoteForm}
          deliverableUrlInput={deliverableUrlInput}
          setDeliverableUrlInput={setDeliverableUrlInput}
          onPostLog={onPostLog}
          onCreateVote={onCreateVote}
          onUnlockBuild={onUnlockBuild}
        />
      )}
    </section>
  );
}
