import type { CreatorSprintDetail } from "../api";
import { formatLogStamp, formatShortMonthDay, formatWeekdayMonthDay } from "./helpers";

interface SprintContentSectionsProps {
  detail: CreatorSprintDetail;
  isShipped: boolean;
  milestonesDone: number;
  hasFreeRsvpTier: boolean;
  logsByDay: Map<number, string>;
  milestoneIndexByTitle: Map<string, { index: number; targetDay: number }>;
  onToggleMilestone: (milestoneId: string, currentStatus: string) => void;
}

export function SprintContentSections({
  detail,
  isShipped,
  milestonesDone,
  hasFreeRsvpTier,
  logsByDay,
  milestoneIndexByTitle,
  onToggleMilestone,
}: SprintContentSectionsProps) {
  const { sprint } = detail;

  return (
    <>
      {/* Build Log Timeline */}
      <section className="ms-logs-section" aria-label="Build log">
        <div className="ms-section-bar">
          <h2>BUILD LOG</h2>
          <span className="ms-section-meta">
            {detail.logs.length} {detail.logs.length === 1 ? "ENTRY" : "ENTRIES"} · NEWEST FIRST
          </span>
        </div>

        {detail.logs.length === 0 ? (
          <div className="ms-empty-box">
            No daily logs published yet. Check back as the creator builds in the open.
          </div>
        ) : (
          <div className="ms-log-timeline">
            {detail.logs.map((log, idx) => {
              const isTodayLog = !isShipped && log.dayNumber === detail.currentDay && idx === 0;
              const matchedMs = log.milestoneLabel
                ? milestoneIndexByTitle.get(log.milestoneLabel.trim().toLowerCase())
                : undefined;
              const anchorId =
                logsByDay.get(log.dayNumber) === log.id ? `sprint-log-day-${log.dayNumber}` : undefined;

              return (
                <article key={log.id} id={anchorId} className="ms-log-entry">
                  <div className="ms-log-rail">
                    <span className={`ms-log-day-pill ${isTodayLog ? "is-today" : ""}`}>
                      DAY {log.dayNumber}
                    </span>
                  </div>
                  <div className="ms-log-content">
                    <div className="ms-log-meta">{formatLogStamp(log.createdAt)}</div>
                    <h3 className="ms-log-title">{log.title}</h3>
                    <p className="ms-log-body">{log.body}</p>

                    {log.captureImageUrl && (
                      <figure className="ms-log-figure">
                        <img
                          src={log.captureImageUrl}
                          alt={log.captureCaption || log.title}
                          className="ms-capture-img"
                        />
                        {log.captureCaption && <figcaption>{log.captureCaption}</figcaption>}
                      </figure>
                    )}

                    {log.milestoneLabel && (
                      <div className="ms-log-milestone-banner">
                        <span className="ms-log-ms-check" aria-hidden="true">
                          ✓
                        </span>
                        <span className="ms-log-ms-label">MILESTONE REACHED</span>
                        <strong>
                          {matchedMs ? `M${matchedMs.index} · ` : ""}
                          {log.milestoneLabel}
                        </strong>
                        {matchedMs && (
                          <span className="ms-log-ms-target">TARGET DAY {matchedMs.targetDay}</span>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Deliverable & Milestone Checklist */}
      <section className="ms-deliverable-section" aria-label="Deliverable and milestones">
        <div className="ms-section-bar">
          <h2>DELIVERABLE</h2>
          <span className="ms-section-meta">
            {isShipped
              ? `SHIPPED ${formatShortMonthDay(sprint.unlocksAt)}`
              : `UNLOCKS ${formatWeekdayMonthDay(sprint.unlocksAt)} · SHIP DAY`}
          </span>
        </div>

        <div className="ms-deliverable-card">
          <div className="ms-deliverable-summary-col">
            <span className={`ms-lock-badge ${detail.deliverableUnlocked ? "is-open" : ""}`}>
              {detail.deliverableUnlocked ? "✓ DELIVERABLE AVAILABLE" : "🔒 LOCKED UNTIL SHIP DAY"}
            </span>
            <p className="ms-deliverable-copy">{sprint.deliverableSummary}</p>

            <div className="ms-deliverable-meta">
              <div>
                <span>ACCESS</span>
                <strong>
                  {hasFreeRsvpTier
                    ? "Included for every backer ($0 RSVP included)."
                    : "Included for every backer of this sprint."}
                </strong>
              </div>
              <div>
                <span>SHIP DATE</span>
                <strong>{formatWeekdayMonthDay(sprint.unlocksAt)}</strong>
              </div>
            </div>

            {detail.deliverableUnlocked && sprint.deliverableUrl ? (
              <a
                href={sprint.deliverableUrl}
                target="_blank"
                rel="noreferrer"
                className="cp-btn cp-btn-primary ms-deliverable-btn"
              >
                Open finished build &rarr;
              </a>
            ) : (
              <span className="ms-deliverable-note">
                Released to backers when the creator publishes the sprint build.
              </span>
            )}
          </div>

          <div className="ms-deliverable-ms-col">
            <div className="ms-subhead">
              <span>MILESTONE CHECKLIST</span>
              <strong>
                {milestonesDone}/{sprint.milestones.length}
              </strong>
            </div>

            {sprint.milestones.length > 0 && (
              <div
                className="ms-ms-bar"
                style={{ gridTemplateColumns: `repeat(${sprint.milestones.length}, minmax(0, 1fr))` }}
              >
                {sprint.milestones.map((m) => (
                  <span key={m.id} className={`ms-ms-bar-seg is-${m.status}`} />
                ))}
              </div>
            )}

            <div className="cp-table-wrap">
              <table className="cp-table ms-ms-table">
                <thead>
                  <tr>
                    <th>Milestone</th>
                    <th>Target</th>
                    <th>Status</th>
                    {detail.isCreator && <th />}
                  </tr>
                </thead>
                <tbody>
                  {sprint.milestones.map((m, idx) => (
                    <tr key={m.id}>
                      <td>
                        <span className="ms-ms-idx">M{idx + 1}</span>
                        <span className={m.status === "done" ? "ms-ms-name-done" : ""}>{m.title}</span>
                      </td>
                      <td className="cp-mono">
                        Day {m.status === "done" ? (m.completedDay ?? m.targetDay) : m.targetDay}
                      </td>
                      <td>
                        <span className={`ms-ms-status-pill is-${m.status}`}>
                          {m.status === "done"
                            ? "✓ DONE"
                            : m.status === "in_progress"
                              ? "■ ACTIVE"
                              : "PLANNED"}
                        </span>
                      </td>
                      {detail.isCreator && (
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="cp-btn cp-btn-sm cp-btn-ghost"
                            onClick={() => onToggleMilestone(m.id, m.status)}
                          >
                            Toggle
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
