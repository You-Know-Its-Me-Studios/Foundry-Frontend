import {
  REJECTION_REASON_LABELS,
  TESTING_LIMITS,
  formatCents,
  type ManagedSubmissionItem
} from "../../services/testing";
import { StarRatingInput } from "../shared";

export interface SubmissionReviewPanelProps {
  item: ManagedSubmissionItem;
  awaitingReview: boolean;
  chosenRating: number;
  chosenNote: string;
  actionBusy: string | null;
  onRatingChange: (next: number) => void;
  onNoteChange: (next: string) => void;
  onPayAndUnlock: (item: ManagedSubmissionItem) => Promise<void>;
  onOpenRefuseModal: (item: ManagedSubmissionItem) => void;
  onApproveFree: (item: ManagedSubmissionItem) => Promise<void>;
  onOpenRejectModal: (item: ManagedSubmissionItem) => void;
}

export function SubmissionReviewPanel({
  item,
  awaitingReview,
  chosenRating,
  chosenNote,
  actionBusy,
  onRatingChange,
  onNoteChange,
  onPayAndUnlock,
  onOpenRefuseModal,
  onApproveFree,
  onOpenRejectModal
}: SubmissionReviewPanelProps) {
  const lowRatingNeedsReason =
    chosenRating <= 2 && chosenNote.trim().length < TESTING_LIMITS.minLowRatingNoteChars;

  if (!awaitingReview) {
    return (
      <div className="testing-subpanel">
        {item.paymentStatus === "paid" && (
          <strong>
            Paid &amp; Unlocked · Rated {item.creatorRating ?? 5}/5*
          </strong>
        )}
        {item.paymentStatus === "refused" && (
          <strong>
            Payment Refused · Account Permanently Banned from Paid Tests
          </strong>
        )}
        {!item.isPaid && item.creatorRating !== undefined && (
          <strong>
            Approved · Rated {item.creatorRating}/5*
            {item.autoApproved ? " (Auto-Approved at 5-day deadline)" : ""}
          </strong>
        )}
        {item.creatorRatingNote && (
          <p className="testing-muted">{item.creatorRatingNote}</p>
        )}
        {item.creatorRejection && (
          <>
            <strong>
              Rejected: {REJECTION_REASON_LABELS[item.creatorRejection.reason]}
            </strong>
            <p className="testing-muted">{item.creatorRejection.note}</p>
          </>
        )}
        {item.testerAppeal && (
          <p className="testing-muted">
            Tester Appeal ({item.testerAppeal.status}): {item.testerAppeal.note}
          </p>
        )}
      </div>
    );
  }

  if (item.isPaid) {
    return (
      <div className="testing-subpanel" aria-label={`Pay and unlock submission ${item.id}`}>
        <div className="testing-row-between">
          <div>
            <strong>Approve, Rate &amp; Pay Directly ({formatCents(item.claim.bountyCents)})</strong>
            <p className="testing-muted">
              Stripe Hosted Checkout pays @{item.tester.handle} directly with no Foundry cut and unlocks 100% of this report immediately. Low ratings (1-2*) drop sloppy testers to Probation.
            </p>
          </div>
          <StarRatingInput
            label={`Rating for ${item.tester.name}`}
            value={chosenRating}
            onChange={onRatingChange}
          />
        </div>

        <textarea
          rows={2}
          aria-label={`Review feedback for ${item.tester.name}`}
          value={chosenNote}
          onChange={e => onNoteChange(e.target.value)}
          placeholder={
            chosenRating <= 2
              ? "Required for 1-2* ratings: explain specifically what missed the brief (min 20 chars)"
              : "Optional feedback for the tester"
          }
        />
        {chosenRating <= 2 && (
          <span
            className={`testing-char-meter ${lowRatingNeedsReason ? "is-short" : "is-valid"}`}
          >
            {chosenNote.trim().length} / {TESTING_LIMITS.minLowRatingNoteChars} chars required for 1-2* rating
          </span>
        )}

        <div className="testing-row-between">
          <button
            type="button"
            className="button small"
            disabled={Boolean(actionBusy) || lowRatingNeedsReason}
            onClick={() => void onPayAndUnlock(item)}
          >
            {actionBusy === `pay:${item.id}`
              ? "Opening Stripe Checkout..."
              : `Approve & Pay ${formatCents(item.claim.bountyCents)} (${chosenRating}*)`}
          </button>
          <button
            type="button"
            className="button subtle small testing-danger-btn"
            disabled={Boolean(actionBusy)}
            onClick={() => onOpenRefuseModal(item)}
          >
            Refuse to Pay (Permanent Ban)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="testing-subpanel" aria-label={`Review submission ${item.id}`}>
      <div className="testing-row-between">
        <div>
          <strong>Approve &amp; Rate (1 to 5 Stars)</strong>
          <p className="testing-muted">
            Rate the quality of this report. High ratings help reliable testers earn Trusted and Verified rank; low ratings (1-2*) drop sloppy testers to Probation.
          </p>
        </div>
        <StarRatingInput
          label={`Rating for ${item.tester.name}`}
          value={chosenRating}
          onChange={onRatingChange}
        />
      </div>

      <textarea
        rows={2}
        aria-label={`Review feedback for ${item.tester.name}`}
        value={chosenNote}
        onChange={e => onNoteChange(e.target.value)}
        placeholder={
          chosenRating <= 2
            ? "Required for 1-2* ratings: explain specifically what missed the brief (min 20 chars)"
            : "Optional feedback for the tester"
        }
      />
      {chosenRating <= 2 && (
        <span
          className={`testing-char-meter ${lowRatingNeedsReason ? "is-short" : "is-valid"}`}
        >
          {chosenNote.trim().length} / {TESTING_LIMITS.minLowRatingNoteChars} chars required for 1-2* rating
        </span>
      )}

      <div className="testing-row-between">
        <button
          type="button"
          className="button small"
          disabled={Boolean(actionBusy) || lowRatingNeedsReason}
          onClick={() => void onApproveFree(item)}
        >
          {actionBusy === `approve:${item.id}`
            ? "Approving..."
            : `Approve & Rate (${chosenRating}*)`}
        </button>
        <button
          type="button"
          className="button subtle small"
          disabled={Boolean(actionBusy)}
          onClick={() => onOpenRejectModal(item)}
        >
          Reject (Objective Non-Delivery)
        </button>
      </div>
    </div>
  );
}
