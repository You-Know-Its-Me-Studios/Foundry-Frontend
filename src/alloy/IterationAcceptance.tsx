import { useState } from "react";
import { ArrowSquareOut, SealCheck } from "@/components/icons";
import { browserHostname, FOUNDRY_ORIGIN, isAlloyHostname } from "../domain/origins";
import { receiptPath, receiptsApi } from "../services/receipts";
import { alloyApi, type Conversation } from "./api";
import { humanDate, useAction, useResource } from "./state";
import { ErrorNotice, Field, Modal } from "./ui";
import styles from "./WorkbenchMedia.module.css";

/** The receipt page lives in Foundry; from Alloy's own address it opens there. */
const receiptHref = (id: string) =>
  isAlloyHostname(browserHostname()) ? `${FOUNDRY_ORIGIN}${receiptPath(id)}` : receiptPath(id);

/** Whether the displayed Iteration is accepted and what this viewer may do about it. */
export function useIterationAcceptance(
  artifactId: string,
  versionId: string | undefined,
  conversation: Conversation
) {
  return useResource(
    signal => alloyApi.receiptStatus(artifactId, versionId!, signal),
    `receipt:${artifactId}:${versionId || ""}`,
    { enabled: !!versionId, roomId: conversation.id, hubId: conversation.communityId }
  );
}
type AcceptanceState = ReturnType<typeof useIterationAcceptance>;
/** False when the panel would be empty for this viewer, so its tab can stay out of the way. */
export function hasIterationAcceptance(state: AcceptanceState) {
  const status = state.data;
  if (state.error) return true;
  if (!status?.available) return false;
  if (status.receipt) return true;
  return status.viewer === "owner" && (status.canAccept || !!status.reason);
}

/** Acceptance of the displayed Iteration: the owner accepts or withdraws, the contributor chooses where it is shown. */
export function IterationAcceptance({
  state,
  artifactId,
  versionId,
  version,
  initialAccepting = false,
  onDone
}: {
  state: AcceptanceState;
  artifactId: string;
  versionId: string;
  version: number;
  initialAccepting?: boolean;
  onDone?: () => void;
}) {
  const action = useAction(state.refresh);
  const [accepting, setAccepting] = useState(initialAccepting),
    [sharing, setSharing] = useState<"" | "yes" | "no">(""),
    [withdrawing, setWithdrawing] = useState(false),
    [reason, setReason] = useState("");
  const status = state.data;
  if (state.error) return <ErrorNotice error={state.error} retry={() => void state.refresh()} />;
  if (!status?.available) return null;
  const receipt = status.receipt;
  if (receipt)
    return (
      <section className={styles.acceptance} aria-label="Iteration Acceptance">
        <p className={styles.acceptanceStatus}>
          <SealCheck size={20} weight="fill" />
          <span>
            <strong>Accepted by {status.projectName}</strong> · Iteration {version} ·{" "}
            <time dateTime={receipt.acceptedAt}>{humanDate(receipt.acceptedAt)}</time>
            {!receipt.verified && " · Receipt verification failed"}
          </span>
        </p>
        <ErrorNotice error={action.error} />
        {status.viewer === "contributor" &&
          (receipt.publicSharing ? (
            <div className={styles.acceptanceActions}>
              <button
                type="button"
                className={receipt.promotedAt ? "alloy-secondary" : "alloy-primary"}
                disabled={action.pending}
                onClick={() =>
                  void action.run(() => receiptsApi.promote(receipt.id, !receipt.promotedAt))
                }
              >
                {receipt.promotedAt ? "Remove From Profile" : "Add to Profile"}
              </button>
              <span className="alloy-muted">
                {receipt.promotedAt
                  ? "Shown on your profile, portfolio and resume as a Project-Confirmed Contribution."
                  : "Show it on your profile, portfolio and resume as a Project-Confirmed Contribution."}
              </span>
            </div>
          ) : (
            <p className="alloy-muted">
              This Iteration stays private because the project owner did not approve public sharing
              under the agreed Portfolio Use term.
            </p>
          ))}
        {receipt.promotedAt && (
          <a
            className="alloy-text-action"
            href={receiptHref(receipt.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            View Receipt <ArrowSquareOut size={15} />
          </a>
        )}
        {status.viewer === "owner" &&
          (withdrawing ? (
            <form
              className="alloy-stack"
              onSubmit={event => {
                event.preventDefault();
                void action.run(async () => {
                  await receiptsApi.withdraw(receipt.id, reason);
                  setWithdrawing(false);
                  setReason("");
                });
              }}
            >
              <Field label="Why Are You Withdrawing This Acceptance?">
                <textarea
                  required
                  rows={2}
                  maxLength={500}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                />
              </Field>
              <p className="alloy-muted">
                We'll notify the contributor and remove this Iteration from their profile. The acceptance record is kept.
              </p>
              <div className={styles.acceptanceActions}>
                <button className="alloy-primary" disabled={action.pending}>
                  Withdraw Acceptance
                </button>
                <button
                  type="button"
                  className="alloy-secondary"
                  onClick={() => setWithdrawing(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="alloy-text-action"
              onClick={() => setWithdrawing(true)}
            >
              Withdraw Acceptance
            </button>
          ))}
      </section>
    );
  if (status.viewer !== "owner") return null;
  if (!status.canAccept)
    return status.reason ? <p className="alloy-muted">{status.reason}</p> : null;
  return (
    <section className={styles.acceptance} aria-label="Iteration Acceptance">
      {accepting ? (
        <form
          className="alloy-stack"
          onSubmit={event => {
            event.preventDefault();
            void action.run(async () => {
              if (!sharing) throw new Error("Choose whether this Iteration may be shown publicly.");
              await alloyApi.acceptIteration(artifactId, {
                versionId,
                publicSharing: sharing === "yes"
              });
              setAccepting(false);
              onDone?.();
            });
          }}
        >
          <h3>Accept Iteration {version}</h3>
          <p>
            Accepting records this exact Iteration, the contributor, their role and their disclosed
            AI workflow in a receipt for {status.projectName}.
          </p>
          <div className={styles.acceptanceTerm}>
            <strong>Agreed Portfolio Use</strong>
            <p>{status.portfolioUse || "No Portfolio Use term was set."}</p>
          </div>
          <fieldset className={styles.acceptanceChoice}>
            <legend>Does this term allow the contributor to show this Iteration publicly?</legend>
            <label>
              <input
                type="radio"
                name={`sharing-${versionId}`}
                checked={sharing === "yes"}
                onChange={() => setSharing("yes")}
              />
              Yes, it may be shown publicly
            </label>
            <label>
              <input
                type="radio"
                name={`sharing-${versionId}`}
                checked={sharing === "no"}
                onChange={() => setSharing("no")}
              />
              No, keep it private
            </label>
          </fieldset>
          <ErrorNotice error={action.error} />
          <div className={styles.acceptanceActions}>
            <button className="alloy-primary" disabled={action.pending}>
              {action.pending ? "Accepting…" : "Accept Iteration"}
            </button>
            <button
              type="button"
              className="alloy-secondary"
              onClick={() => {
                setAccepting(false);
                if (initialAccepting) onDone?.();
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className={styles.acceptanceActions}>
          <button type="button" className="alloy-secondary" onClick={() => setAccepting(true)}>
            <SealCheck size={18} />
            Accept Iteration
          </button>
          <span className="alloy-muted">
            Confirms this Iteration as the contributor's work for {status.projectName}.
          </span>
        </div>
      )}
    </section>
  );
}

/** Modal host for confirming Portfolio Use sharing and accepting an Iteration from the review toolbar. */
export function IterationAcceptanceDialog({
  state,
  artifactId,
  versionId,
  version,
  close
}: {
  state: AcceptanceState;
  artifactId: string;
  versionId: string;
  version: number;
  close: () => void;
}) {
  const status = state.data;
  const title =
    status?.available && status.receipt
      ? `Accepted · Iteration ${version}`
      : `Accept Iteration ${version}`;
  return (
    <Modal title={title} close={close}>
      <IterationAcceptance
        state={state}
        artifactId={artifactId}
        versionId={versionId}
        version={version}
        initialAccepting={!!(status?.available && !status.receipt && status.canAccept)}
        onDone={close}
      />
    </Modal>
  );
}
