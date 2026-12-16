import type { FormEvent } from "react";
import { ArrowRight, Warning, X } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { Field } from "../../components/ui";
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  REJECTION_REASON_LABELS,
  formatCents,
  formatCountdown,
  type ClaimWorkbenchResponse,
  type PublicTestRecording
} from "../../services/testing";
import { SessionRecordingPlayer } from "../SessionRecordingPlayer";
import { StarRatingInput, SubmissionMediaCard } from "../shared";

interface SubmittedReportViewProps {
  claim: ClaimWorkbenchResponse["claim"];
  request: ClaimWorkbenchResponse["request"];
  submission: ClaimWorkbenchResponse["submission"];
  sessionRecording: PublicTestRecording | null;
  nowMs: number;
  justSubmitted: boolean;
  nextStepsDismissed: boolean;
  onDismissNextSteps: () => void;
  isReviewed: boolean;
  appealNote: string;
  setAppealNote: (value: string) => void;
  appealing: boolean;
  onAppeal: (event: FormEvent) => void;
  stability: number;
  setStability: (value: number) => void;
  clarity: number;
  setClarity: (value: number) => void;
  fairness: number;
  setFairness: (value: number) => void;
  creatorNote: string;
  setCreatorNote: (value: string) => void;
  ratingBusy: boolean;
  onRateCreator: (event: FormEvent) => void;
}

export function SubmittedReportView({
  claim,
  request,
  submission,
  sessionRecording,
  nowMs,
  justSubmitted,
  nextStepsDismissed,
  onDismissNextSteps,
  isReviewed,
  appealNote,
  setAppealNote,
  appealing,
  onAppeal,
  stability,
  setStability,
  clarity,
  setClarity,
  fairness,
  setFairness,
  creatorNote,
  setCreatorNote,
  ratingBusy,
  onRateCreator
}: SubmittedReportViewProps) {
  return (
    <div className="testing-stack">
      {(justSubmitted || claim.status === "submitted") && !nextStepsDismissed && (
        <section
          className="next-step-bar"
          role="status"
          aria-label="Next steps after submitting test report"
        >
          <div className="next-step-bar-head">
            <div className="next-step-bar-copy">
              <span className="next-step-bar-eyebrow">Report submitted</span>
              <h2 className="next-step-bar-title">
                {claim.bountyCents > 0
                  ? "Your paid test report is with the creator"
                  : "Your test report is in review"}
              </h2>
              <p className="next-step-bar-body">
                {claim.bountyCents > 0
                  ? "Claim another open test while the creator reviews and sends your payout."
                  : "Pick up another open test to build your rank, or track your review status."}
              </p>
            </div>
            <button
              type="button"
              className="next-step-bar-dismiss"
              aria-label="Dismiss next steps"
              onClick={onDismissNextSteps}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="next-step-bar-actions">
            <Link className="button small" to="/testing">
              Browse More Open Tests
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link className="button subtle small" to="/workspace/testing">
              Track Rank &amp; Payouts
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
      {submission?.isPaid && submission.paymentStatus === "awaiting_payment" && (
        <section className="testing-banner is-info">
          <strong>Awaiting Creator Payment ({formatCountdown(claim.reviewDeadlineAt, nowMs)})</strong>
          <p>
            The creator sees a randomized 50% preview until they pay {formatCents(claim.bountyCents)} directly to your Stripe account. If they refuse or let the 72-hour window expire, they are permanently banned from paid testing.
          </p>
        </section>
      )}

      {submission?.isPaid && submission.paymentStatus === "paid" && (
        <section className="testing-banner is-success">
          <strong>
            Paid Directly ({formatCents(submission.paidAmountCents ?? claim.bountyCents)})
          </strong>
          <p>
            Your report is approved and payment went straight to your connected Stripe account with no Foundry cut.
          </p>
        </section>
      )}

      {submission?.isPaid && submission.paymentStatus === "refused" && (
        <section className="testing-banner is-warning">
          <strong>Creator Did Not Pay (Creator Permanently Banned)</strong>
          <p>
            This creator refused or missed payment on your report and has been permanently banned from paid tests. Your reliability score and completion rate were not penalized.
          </p>
        </section>
      )}

      {submission?.creatorRejection && (
        <section className="testing-banner is-error" role="alert">
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Warning size={16} aria-hidden="true" />
            Submission Rejected:{" "}
            {REJECTION_REASON_LABELS[submission.creatorRejection.reason]}
          </strong>
          <p>Creator note: {submission.creatorRejection.note}</p>
          <p>
            Appeal window:{" "}
            {formatCountdown(submission.creatorRejection.appealDeadlineAt, nowMs)}
          </p>
        </section>
      )}

      {claim.status === "rejected_pending_appeal" &&
        submission &&
        !submission.testerAppeal && (
          <form
            className="testing-panel"
            onSubmit={onAppeal}
            aria-label="48-Hour Rejection Appeal"
          >
            <h2>File 48-Hour Appeal</h2>
            <p className="testing-muted">
              If you delivered Proof of Work and followed the required tasks, submit an appeal. Frivolous appeals incur +2 quality strikes.
            </p>
            <Field label="Appeal Statement (min 20 characters)" name="appealNote" required>
              <textarea
                rows={4}
                value={appealNote}
                onChange={e => setAppealNote(e.target.value)}
                placeholder="Point directly to the timestamps, screenshots, or task notes proving completion."
                minLength={20}
                required
              />
            </Field>
            <div className="testing-row">
              <button type="submit" className="button" disabled={appealing}>
                {appealing ? "Submitting Appeal..." : "Submit Appeal"}
              </button>
            </div>
          </form>
        )}

      {submission?.testerAppeal && (
        <section className="testing-banner is-info">
          <strong>Appeal Status: {submission.testerAppeal.status}</strong>
          <p>{submission.testerAppeal.note}</p>
          {submission.testerAppeal.resolutionNote && (
            <p>Resolution: {submission.testerAppeal.resolutionNote}</p>
          )}
        </section>
      )}

      {submission && (
        <section className="testing-panel" aria-label="Submitted Test Report">
          <div className="testing-row-between">
            <h2>Submitted Report</h2>
            {claim.status === "submitted" && claim.reviewDeadlineAt && (
              <span className="testing-chip is-info">
                {submission.isPaid
                  ? `Pay deadline: ${formatCountdown(claim.reviewDeadlineAt, nowMs)}`
                  : `Auto-approve in ${formatCountdown(claim.reviewDeadlineAt, nowMs)}`}
              </span>
            )}
            {submission.creatorRating !== undefined && (
              <span className="testing-chip is-success">
                Creator Rating: {submission.creatorRating}/5*
              </span>
            )}
          </div>

          {submission.creatorRatingNote && (
            <p className="testing-muted">Creator feedback: {submission.creatorRatingNote}</p>
          )}

          {sessionRecording && (
            <SessionRecordingPlayer
              recording={sessionRecording}
              bountyLabel={claim.bountyCents > 0 ? formatCents(claim.bountyCents) : undefined}
            />
          )}

          <div className="testing-stack-sm">
            {submission.scenarioResults.map((result, idx) => {
              const scenario = request.scenarios.find(s => s.id === result.scenarioId);
              return (
                <div key={result.scenarioId} className="testing-subpanel">
                  <div className="testing-row-between">
                    <strong>
                      {idx + 1}. {scenario?.title || result.scenarioId}
                    </strong>
                    {result.skipped ? (
                      <span className="testing-chip">SKIPPED</span>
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

          {submission.bugs.length > 0 && (
            <div className="testing-stack-sm">
              <h3>Logged Bugs &amp; Friction ({submission.bugs.length})</h3>
              {submission.bugs.map(bug => (
                <div key={bug.id} className="testing-bug-card">
                  <div className="testing-row">
                    <span className="testing-chip">{BUG_CATEGORY_LABELS[bug.category]}</span>
                    <span className="testing-chip is-warning">
                      {BUG_SEVERITY_LABELS[bug.severity]}
                    </span>
                    <strong>{bug.summary}</strong>
                  </div>
                  <p className="testing-muted">{bug.reproSteps}</p>
                </div>
              ))}
            </div>
          )}

          {submission.mediaIds.length > 0 && (
            <div className="testing-media-grid">
              {submission.mediaIds.map(mediaId => {
                const meta = submission.media?.find(entry => entry.id === mediaId);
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
          )}
        </section>
      )}

      {isReviewed && submission && !submission.testerCreatorRating && (
        <form
          className="testing-panel"
          onSubmit={onRateCreator}
          aria-label="Rate Creator Reliability"
        >
          <h2>Rate Creator (1 to 5 Stars)</h2>
          <p className="testing-muted">
            Your scores update this host&apos;s public Reliability badge on future test requests.
          </p>
          <div className="testing-form-grid-3">
            <div className="testing-stack-sm">
              <strong>Build Stability</strong>
              <StarRatingInput
                label="Build stability rating"
                value={stability}
                onChange={setStability}
              />
            </div>
            <div className="testing-stack-sm">
              <strong>Brief Clarity</strong>
              <StarRatingInput
                label="Brief clarity rating"
                value={clarity}
                onChange={setClarity}
              />
            </div>
            <div className="testing-stack-sm">
              <strong>Review Fairness</strong>
              <StarRatingInput
                label="Review fairness rating"
                value={fairness}
                onChange={setFairness}
              />
            </div>
          </div>
          <Field label="Optional Note" name="creatorRatingNote">
            <textarea
              rows={2}
              value={creatorNote}
              onChange={e => setCreatorNote(e.target.value)}
              placeholder="Concise feedback about this host's brief or build quality"
            />
          </Field>
          <div className="testing-row">
            <button type="submit" className="button" disabled={ratingBusy}>
              {ratingBusy ? "Saving..." : "Submit Creator Rating"}
            </button>
          </div>
        </form>
      )}

      {submission?.testerCreatorRating && (
        <section className="testing-subpanel">
          <strong>
            Your Creator Rating: {submission.testerCreatorRating.overall.toFixed(1)}/5* (Stability{" "}
            {submission.testerCreatorRating.stability} · Clarity{" "}
            {submission.testerCreatorRating.clarity} · Fairness{" "}
            {submission.testerCreatorRating.fairness})
          </strong>
          {submission.testerCreatorRating.note && (
            <p className="testing-muted">{submission.testerCreatorRating.note}</p>
          )}
        </section>
      )}
    </div>
  );
}
