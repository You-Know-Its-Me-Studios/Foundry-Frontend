import { Warning } from "@/components/icons";
import { Field, Modal } from "../../components/ui";
import {
  REJECTION_REASON_LABELS,
  type ManagedSubmissionItem,
  type TestRejectionReason
} from "../../services/testing";
import { REJECTION_OPTIONS } from "./exports";

export interface ManageModalsProps {
  isPaid: boolean;
  actionBusy: string | null;
  refuseTarget: ManagedSubmissionItem | null;
  refuseAckChecked: boolean;
  refuseNote: string;
  onCloseRefuse: () => void;
  onRefuseAckChange: (checked: boolean) => void;
  onRefuseNoteChange: (note: string) => void;
  onConfirmRefuse: () => Promise<void>;
  rejectTarget: ManagedSubmissionItem | null;
  rejectReason: TestRejectionReason;
  rejectNote: string;
  onCloseReject: () => void;
  onRejectReasonChange: (reason: TestRejectionReason) => void;
  onRejectNoteChange: (note: string) => void;
  onConfirmReject: () => Promise<void>;
  showCloseModal: boolean;
  onCloseRequestModal: () => void;
  onConfirmClose: () => Promise<void>;
}

export function ManageModals({
  isPaid,
  actionBusy,
  refuseTarget,
  refuseAckChecked,
  refuseNote,
  onCloseRefuse,
  onRefuseAckChange,
  onRefuseNoteChange,
  onConfirmRefuse,
  rejectTarget,
  rejectReason,
  rejectNote,
  onCloseReject,
  onRejectReasonChange,
  onRejectNoteChange,
  onConfirmReject,
  showCloseModal,
  onCloseRequestModal,
  onConfirmClose
}: ManageModalsProps) {
  return (
    <>
      {/* One-Strike Permanent Ban Warning Modal for Refuse to Pay */}
      {refuseTarget && (
        <Modal
          title="Refuse to Pay: One-Strike Permanent Ban"
          onClose={onCloseRefuse}
        >
          <div className="testing-stack">
            <div className="testing-banner is-error">
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Warning size={16} aria-hidden="true" />
                This action permanently bans your account from paid testing.
              </strong>
              <p>
                Refusing to pay a submitted paid report immediately and permanently removes your access to paid tests on Foundry, closes all of your open paid tests, and keeps the masked portion of this report locked forever. If the report was thin, use Approve &amp; Pay with a 1-2* rating instead to drop the tester to Probation.
              </p>
            </div>

            <Field label="Optional Note" name="refuseNote">
              <textarea
                rows={2}
                value={refuseNote}
                onChange={e => onRefuseNoteChange(e.target.value)}
                placeholder="Optional reason for refusing payment"
              />
            </Field>

            <label className="testing-task-toggle">
              <input
                type="checkbox"
                checked={refuseAckChecked}
                onChange={e => onRefuseAckChange(e.target.checked)}
              />
              <span>
                I understand refusing to pay permanently bans my account from paid tests.
              </span>
            </label>

            <div className="testing-row">
              <button
                type="button"
                className="button testing-danger-btn"
                disabled={!refuseAckChecked || Boolean(actionBusy)}
                onClick={() => void onConfirmRefuse()}
              >
                {actionBusy?.startsWith("refuse:")
                  ? "Applying Ban..."
                  : "Confirm Refuse to Pay & Permanent Ban"}
              </button>
              <button
                type="button"
                className="button subtle"
                onClick={onCloseRefuse}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Free Test Objective Non-Delivery Rejection Modal */}
      {rejectTarget && (
        <Modal
          title="Reject Submission (Objective Non-Delivery Only)"
          onClose={onCloseReject}
        >
          <div className="testing-stack">
            <p className="testing-muted">
              Rejections are strictly for objective non-delivery. If the tester delivered Proof of Work that was thin or unpolished, use Approve &amp; Rate (1-2*) instead. Testers get a 48-hour appeal window.
            </p>

            <Field label="Objective Non-Delivery Reason" name="rejectReason" required>
              <select
                value={rejectReason}
                onChange={e => onRejectReasonChange(e.target.value as TestRejectionReason)}
              >
                {REJECTION_OPTIONS.map(code => (
                  <option key={code} value={code}>
                    {REJECTION_REASON_LABELS[code]}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Specific Evidence Note (min 10 characters)"
              name="rejectNote"
              required
            >
              <textarea
                rows={3}
                value={rejectNote}
                onChange={e => onRejectNoteChange(e.target.value)}
                placeholder="Cite the exact missing proof, wrong app shown, or copied filler."
                required
              />
            </Field>

            <div className="testing-row">
              <button
                type="button"
                className="button"
                disabled={Boolean(actionBusy)}
                onClick={() => void onConfirmReject()}
              >
                {actionBusy?.startsWith("reject:") ? "Rejecting..." : "Confirm Rejection"}
              </button>
              <button
                type="button"
                className="button subtle"
                onClick={onCloseReject}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Close Request Confirmation Modal */}
      {showCloseModal && (
        <Modal title="Close Test Request" onClose={onCloseRequestModal}>
          <div className="testing-stack">
            <p className="testing-muted">
              Closing stops new claims immediately. Any already-submitted reports stay available here for review{isPaid ? " and direct payment within their 72-hour window" : ""}.
            </p>
            <div className="testing-row">
              <button
                type="button"
                className="button"
                disabled={actionBusy === "close"}
                onClick={() => void onConfirmClose()}
              >
                {actionBusy === "close" ? "Closing..." : "Confirm Close"}
              </button>
              <button
                type="button"
                className="button subtle"
                onClick={onCloseRequestModal}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
