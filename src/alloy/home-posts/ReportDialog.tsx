import { useEffect, useId, useState } from "react";
import { homeApi, type HomePost } from "../homeApi";
import { useAction } from "../state";
import { ErrorNotice, Modal } from "../ui";

export function ReportDialog({ post, close }: { post: HomePost; close: () => void }) {
  const [reasons, setReasons] = useState<{ code: string; label: string }[]>([]);
  const [reason, setReason] = useState(""),
    [details, setDetails] = useState(""),
    [sent, setSent] = useState(false);
  const action = useAction();
  const reasonId = useId(),
    detailsId = useId();
  useEffect(() => {
    const controller = new AbortController();
    homeApi
      .reportReasons(controller.signal)
      .then(result => setReasons(result.reasons))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return (
    <Modal title={post.replyToId ? "Report Reply" : "Report Post"} close={close}>
      {sent ? (
        <div className="alloy-stack">
          <p>Thanks. A Foundry moderator will review it.</p>
          <div className="alloy-actions">
            <button type="button" className="alloy-primary" onClick={close}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form
          className="alloy-stack"
          onSubmit={event => {
            event.preventDefault();
            void action.run(async () => {
              await homeApi.report(post.id, reason, details);
              setSent(true);
            });
          }}
        >
          <label className="alloy-field" htmlFor={reasonId}>
            <span>Reason</span>
            <select
              id={reasonId}
              required
              value={reason}
              onChange={event => setReason(event.target.value)}
            >
              <option value="">Choose a reason</option>
              {reasons.map(item => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="alloy-field" htmlFor={detailsId}>
            <span>Details{reason === "other" ? "" : " (Optional)"}</span>
            <textarea
              id={detailsId}
              maxLength={4000}
              required={reason === "other"}
              value={details}
              onChange={event => setDetails(event.target.value)}
            />
          </label>
          <ErrorNotice error={action.error} />
          <div className="alloy-actions">
            <button type="button" className="alloy-secondary" onClick={close}>
              Cancel
            </button>
            <button className="alloy-primary" disabled={action.pending || !reason}>
              Send Report
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
