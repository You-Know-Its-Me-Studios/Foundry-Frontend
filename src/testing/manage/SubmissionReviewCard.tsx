import { Check, Clock, Kanban, LockSimple, UserPlus } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { profilePath } from "../../domain/profile-path";
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  formatCents,
  formatCompletionRate,
  formatCountdown,
  formatDurationClock,
  formatElapsedHuman,
  formatQualityScore,
  hasTesterClaimHistory,
  hasTesterRatings,
  type ManageSubmissionsResponse,
  type ManagedSubmissionItem
} from "../../services/testing";
import { SubmissionMediaCard, TierBadge } from "../shared";
import { SessionRecordingPlayer } from "../SessionRecordingPlayer";
import { SubmissionReviewPanel } from "./SubmissionReviewPanel";

export interface SubmissionReviewCardProps {
  request: ManageSubmissionsResponse["request"];
  item: ManagedSubmissionItem;
  selectedHubId: string;
  chosenRating: number;
  chosenNote: string;
  actionBusy: string | null;
  onUpdateTesterList: (
    testerId: string,
    testerHandle: string,
    action: "bench" | "block" | "remove"
  ) => Promise<void>;
  onPromoteKnownIssue: (summary: string) => Promise<void>;
  onExportKanban: (submissionId: string, bugId: string) => Promise<void>;
  onRatingChange: (next: number) => void;
  onNoteChange: (next: string) => void;
  onPayAndUnlock: (item: ManagedSubmissionItem) => Promise<void>;
  onOpenRefuseModal: (item: ManagedSubmissionItem) => void;
  onApproveFree: (item: ManagedSubmissionItem) => Promise<void>;
  onOpenRejectModal: (item: ManagedSubmissionItem) => void;
}

export function SubmissionReviewCard({
  request,
  item,
  selectedHubId,
  chosenRating,
  chosenNote,
  actionBusy,
  onUpdateTesterList,
  onPromoteKnownIssue,
  onExportKanban,
  onRatingChange,
  onNoteChange,
  onPayAndUnlock,
  onOpenRefuseModal,
  onApproveFree,
  onOpenRejectModal
}: SubmissionReviewCardProps) {
  const awaitingReview = item.claim.status === "submitted";
  const stats = item.previewStats;

  return (
    <article className="testing-panel" aria-label={`Submission by ${item.tester.name}`}>
      <div className="testing-row-between">
        <div className="testing-row">
          <Link className="text-link" to={profilePath(item.tester)}>
            <strong>{item.tester.name}</strong> (@{item.tester.handle})
          </Link>
          <TierBadge tier={item.testerReputation.tier} />
          <span className="testing-chip testing-num">
            {hasTesterRatings(item.testerReputation)
              ? `Score ${formatQualityScore(item.testerReputation)}`
              : "Unrated"}
          </span>
          {hasTesterClaimHistory(item.testerReputation) && (
            <span className="testing-chip testing-num">
              {formatCompletionRate(item.testerReputation)} completion
            </span>
          )}
        </div>

        <div className="testing-row">
          <button
            type="button"
            className="button subtle small"
            disabled={Boolean(actionBusy)}
            onClick={() =>
              void onUpdateTesterList(
                item.testerId,
                item.tester.handle,
                item.creatorListStatus === "bench" ? "remove" : "bench"
              )
            }
          >
            <UserPlus size={13} aria-hidden="true" />
            {item.creatorListStatus === "bench" ? "On Bench" : "Save to Bench"}
          </button>
          <button
            type="button"
            className="button subtle small"
            disabled={Boolean(actionBusy)}
            onClick={() =>
              void onUpdateTesterList(
                item.testerId,
                item.tester.handle,
                item.creatorListStatus === "blocked" ? "remove" : "block"
              )
            }
          >
            {item.creatorListStatus === "blocked" ? "Blocked (Undo)" : "Block Tester"}
          </button>
          {awaitingReview && item.claim.reviewDeadlineAt && (
            <span className="testing-chip is-warning testing-num">
              <Clock size={12} aria-hidden="true" />
              {item.isPaid
                ? `Pay deadline: ${formatCountdown(item.claim.reviewDeadlineAt)}`
                : `Auto-approve: ${formatCountdown(item.claim.reviewDeadlineAt)}`}
            </span>
          )}
          {item.isPaid && (
            <span
              className={`testing-chip ${
                item.paymentStatus === "paid"
                  ? "is-success"
                  : item.paymentStatus === "refused"
                    ? "is-error"
                    : "is-warning"
              }`}
            >
              {item.paymentStatus === "paid"
                ? `Paid ${formatCents(item.paidAmountCents ?? item.claim.bountyCents)}`
                : item.paymentStatus === "refused"
                  ? "Payment Refused"
                  : item.paymentStatus === "checkout_pending"
                    ? "Checkout Open"
                    : "Partial Preview"}
            </span>
          )}
          {!item.isPaid && (
            <span
              className={`testing-chip ${
                item.claim.status === "approved" || item.claim.status === "auto_approved"
                  ? "is-success"
                  : item.claim.status.startsWith("rejected")
                    ? "is-error"
                    : "is-info"
              }`}
            >
              {item.claim.status.replace(/_/g, " ")}
            </span>
          )}
        </div>
      </div>

      {/* Verified Environment & Quality Scorecard Strip */}
      <div className="testing-env-strip" aria-label="Verified test environment and summary">
        <span className="testing-chip is-info testing-num">
          Duration: {formatElapsedHuman(stats?.elapsedSeconds ?? item.elapsedSeconds)}
        </span>
        {request.targetKind === "glint" && (
          <span className="testing-chip is-info testing-num">
            Glint Playtime: {formatDurationClock(item.verifiedGlintSeconds)}
          </span>
        )}
        {item.environment?.device && (
          <span className="testing-chip">{item.environment.device}</span>
        )}
        {item.environment?.viewport && (
          <span className="testing-chip testing-mono">{item.environment.viewport}</span>
        )}
        {item.environment?.browser && (
          <span className="testing-chip">{item.environment.browser}</span>
        )}
        {item.environment?.os && (
          <span className="testing-chip">{item.environment.os}</span>
        )}
        {stats && (
          <>
            <span className="testing-chip testing-num">{stats.totalWords} words</span>
            <span className="testing-chip testing-num">
              {stats.screenshotCount} shot{stats.screenshotCount === 1 ? "" : "s"} ·{" "}
              {stats.clipCount} clip{stats.clipCount === 1 ? "" : "s"}
            </span>
            {stats.bugCount > 0 && (
              <span className="testing-chip is-warning testing-num">
                {stats.bugCount} bug{stats.bugCount === 1 ? "" : "s"}
              </span>
            )}
          </>
        )}
      </div>

      {/* Randomized Partial Preview Banner for Unpaid Paid Submissions */}
      {item.redacted && (
        <div className="testing-banner is-info" role="status">
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <LockSimple size={15} aria-hidden="true" />
            Randomized Partial Preview ({stats?.revealedTasks ?? 0} of{" "}
            {stats?.answeredTasks ?? item.scenarioResults.length} tasks shown)
          </strong>
          <p>
            Preview tasks are chosen randomly per report so testers cannot predict which answers show up. Pay {formatCents(item.claim.bountyCents)} directly to @{item.tester.handle} via Stripe Checkout (no Foundry cut) to unlock all remaining tasks, bug reproduction steps, full session recording, and locked proof.
          </p>
        </div>
      )}

      {item.sessionRecording && (
        <SessionRecordingPlayer
          recording={item.sessionRecording}
          bountyLabel={item.isPaid ? formatCents(item.claim.bountyCents) : undefined}
        />
      )}

      {item.crashes.length > 0 && (
        <div className="testing-banner is-warning">
          <strong>Auto-Attached Glint Crashes ({item.crashes.length})</strong>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {item.crashes.map(crash => (
              <li key={crash.id} className="testing-mono">
                {crash.locked ? "Locked until report payment completes" : crash.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Scenario Results (Revealed + Locked Cards) */}
      <div className="testing-stack-sm">
        <strong>Task Results</strong>
        {item.scenarioResults.map((result, idx) => {
          const scenario = request.scenarios.find(s => s.id === result.scenarioId);
          if (result.locked) {
            return (
              <div
                key={result.scenarioId}
                className="testing-locked-card"
                aria-label={`Locked task ${idx + 1}`}
              >
                <div className="testing-row-between">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <LockSimple size={14} aria-hidden="true" />
                    {idx + 1}. {scenario?.title || result.scenarioId}
                  </strong>
                  <span className="testing-chip testing-num">
                    Locked · {result.charCount ?? 0} chars
                    {result.evidenceCount ? ` · ${result.evidenceCount} proof` : ""}
                  </span>
                </div>
                <div className="testing-redacted-bar" style={{ width: "86%" }} />
                <div className="testing-redacted-bar" style={{ width: "62%" }} />
              </div>
            );
          }

          return (
            <div key={result.scenarioId} className="testing-subpanel">
              <div className="testing-row-between">
                <strong>
                  {idx + 1}. {scenario?.title || result.scenarioId}
                </strong>
                {result.skipped ? (
                  <span className="testing-chip">SKIPPED (OPTIONAL)</span>
                ) : result.verdict ? (
                  <span
                    className={`testing-chip ${
                      result.verdict === "pass"
                        ? "is-success"
                        : result.verdict === "fail"
                          ? "is-error"
                          : "is-warning"
                    }`}
                  >
                    {result.verdict.toUpperCase()}
                  </span>
                ) : typeof result.rating === "number" ? (
                  <span className="testing-chip is-info">{result.rating}/5*</span>
                ) : typeof result.yesNo === "boolean" ? (
                  <span className={`testing-chip ${result.yesNo ? "is-success" : "is-error"}`}>
                    {result.yesNo ? "YES" : "NO"}
                  </span>
                ) : null}
              </div>
              {!result.skipped && (
                <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                  {result.note}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Media Proof Playback */}
      {item.mediaIds.length > 0 && (
        <div className="testing-stack-sm">
          <strong>
            {item.redacted
              ? `Preview Proof (${item.mediaIds.length} shown)`
              : `Attached Proof (${item.mediaIds.length})`}
          </strong>
          <div className="testing-media-grid">
            {item.mediaIds.map(mediaId => {
              const meta = item.media?.find(entry => entry.id === mediaId);
              return (
                <SubmissionMediaCard
                  key={mediaId}
                  mediaId={mediaId}
                  knownMime={meta?.mime}
                  knownName={meta?.name}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Structured Bugs */}
      {item.bugs.length > 0 && (
        <div className="testing-stack-sm">
          <strong>Reported Bugs &amp; Friction ({item.bugs.length})</strong>
          {item.bugs.map(bug => {
            if (bug.locked) {
              return (
                <div key={bug.id} className="testing-locked-card">
                  <div className="testing-row-between">
                    <div className="testing-row">
                      <span className="testing-chip">{BUG_CATEGORY_LABELS[bug.category]}</span>
                      <span className="testing-chip is-warning">
                        {BUG_SEVERITY_LABELS[bug.severity]}
                      </span>
                      <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <LockSimple size={13} aria-hidden="true" />
                        Bug summary &amp; reproduction steps locked until paid
                      </strong>
                    </div>
                  </div>
                </div>
              );
            }
            const exportKey = `kanban:${item.id}:${bug.id}`;
            const canExport = Boolean(request.alloyHubId || selectedHubId);
            return (
              <div key={bug.id} className="testing-bug-card">
                <div className="testing-row-between">
                  <div className="testing-row">
                    <span className="testing-chip">
                      {BUG_CATEGORY_LABELS[bug.category]}
                    </span>
                    <span className="testing-chip is-warning">
                      {BUG_SEVERITY_LABELS[bug.severity]}
                    </span>
                    <strong>{bug.summary}</strong>
                    {bug.clipTimestampSec !== undefined && (
                      <span className="testing-chip testing-mono">
                        @{formatDurationClock(bug.clipTimestampSec)}
                      </span>
                    )}
                  </div>

                  <div className="testing-row">
                    <button
                      type="button"
                      className="button subtle small"
                      disabled={
                        Boolean(actionBusy) ||
                        Boolean(
                          request.knownIssues?.some(
                            ki => ki.toLowerCase() === bug.summary.trim().toLowerCase()
                          )
                        )
                      }
                      onClick={() => void onPromoteKnownIssue(bug.summary)}
                    >
                      {request.knownIssues?.some(
                        ki => ki.toLowerCase() === bug.summary.trim().toLowerCase()
                      )
                        ? "In Known Issues"
                        : "Add to Known Issues"}
                    </button>
                    {bug.alloyTaskId ? (
                      <span className="testing-chip is-success">
                        <Check size={13} aria-hidden="true" />
                        Exported: {bug.alloyTaskId}
                      </span>
                    ) : canExport ? (
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={actionBusy === exportKey}
                        onClick={() => void onExportKanban(item.id, bug.id)}
                      >
                        <Kanban size={14} aria-hidden="true" />
                        {actionBusy === exportKey ? "Exporting..." : "Send to Hub Board"}
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                  {bug.reproSteps}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Review / Payment Controls */}
      <SubmissionReviewPanel
        item={item}
        awaitingReview={awaitingReview}
        chosenRating={chosenRating}
        chosenNote={chosenNote}
        actionBusy={actionBusy}
        onRatingChange={onRatingChange}
        onNoteChange={onNoteChange}
        onPayAndUnlock={onPayAndUnlock}
        onOpenRefuseModal={onOpenRefuseModal}
        onApproveFree={onApproveFree}
        onOpenRejectModal={onOpenRejectModal}
      />
    </article>
  );
}
