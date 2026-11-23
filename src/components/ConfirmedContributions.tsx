import { SealCheck } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { receiptPath, receiptsApi } from "../services/receipts";
import { Link } from "./ApplicationNavigation";
import { DateLabel, ErrorBox } from "./ui";
import styles from "./ConfirmedContributions.module.css";

/** Iterations a project owner accepted and the contributor chose to show, each linking to its receipt. */
export function ConfirmedContributions({ profileId }: { profileId: string }) {
  const state = useExpansion(`confirmed-contributions:${profileId}`, () =>
    receiptsApi.confirmed(profileId)
  );
  if (!state.data?.receipts.length && !state.error) return null;
  return (
    <section className="detail-section" aria-labelledby={`confirmed-${profileId}`}>
      <h2 id={`confirmed-${profileId}`}>Project-Confirmed Contributions</h2>
      <ErrorBox error={state.error} />
      {state.error && (
        <button type="button" className="text-link" onClick={() => void state.refresh()}>
          Retry
        </button>
      )}
      <ul className={styles.list}>
        {state.data?.receipts.map(receipt => (
          <li key={receipt.id} className={styles.item}>
            <SealCheck size={20} weight="fill" aria-hidden="true" />
            <div>
              <strong>{receipt.contributionTitle}</strong>
              <span>
                {receipt.role} · {receipt.projectName} · Iteration {receipt.version}
              </span>
              <span className="muted">
                Accepted <DateLabel value={receipt.acceptedAt} />
              </span>
              {receipt.aiDisclosure && (
                <span className="muted">AI Workflow Disclosed: {receipt.aiDisclosure}</span>
              )}
              <Link className="text-link" to={receiptPath(receipt.id)}>
                Verify Receipt
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
