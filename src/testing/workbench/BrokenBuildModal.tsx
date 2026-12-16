import { Field, Modal } from "../../components/ui";

interface BrokenBuildModalProps {
  brokenReason: string;
  setBrokenReason: (value: string) => void;
  releasing: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function BrokenBuildModal({
  brokenReason,
  setBrokenReason,
  releasing,
  onConfirm,
  onClose
}: BrokenBuildModalProps) {
  return (
    <Modal title="Flag Broken Build & Release Slot" onClose={onClose}>
      <div className="testing-stack">
        <p className="testing-muted">
          Use this when the build fails to boot, crashes immediately, or the target link is unreachable. Two independent broken-build flags within 24 hours automatically pause the request and alert the creator.
        </p>
        <Field label="What is broken?" name="brokenReason" required>
          <textarea
            rows={3}
            value={brokenReason}
            onChange={e => setBrokenReason(e.target.value)}
            placeholder="Example: WebGL build throws a 404 for data.wasm on load and hangs on a black screen."
            required
          />
        </Field>
        <div className="testing-row">
          <button
            type="button"
            className="button"
            disabled={releasing}
            onClick={onConfirm}
          >
            {releasing ? "Flagging..." : "Flag Broken Build & Release"}
          </button>
          <button
            type="button"
            className="button subtle"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
