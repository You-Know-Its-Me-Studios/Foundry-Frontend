import { useParams } from "react-router-dom";
import { SealCheck, WarningCircle } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { DateLabel, PageHead } from "../components/ui";
import { profilePath } from "../domain/profile-path";
import { receiptsApi } from "../services/receipts";
import styles from "../components/ConfirmedContributions.module.css";

/** A public page that shows one Contribution receipt and whether its record still verifies. */
export function ReceiptVerification() {
  const { receiptId = "" } = useParams();
  const state = useExpansion(`receipt-verification:${receiptId}`, () =>
    receiptsApi.verification(receiptId)
  );
  const receipt = state.data;
  return (
    <PageFrame className="detail-page">
      <PageHead
        eyebrow="Contribution Receipt"
        title={receipt ? receipt.contributionTitle : "Contribution Receipt"}
        body={
          receipt
            ? `${receipt.contributor.name} · ${receipt.role} · ${receipt.projectName}`
            : undefined
        }
      />
      <DataState
        loading={state.loading}
        hasData={!!receipt}
        error={state.error}
        retry={() => void state.refresh()}
        loadingLabel="Checking Receipt…"
      >
        {receipt && (
          <section className="detail-section">
            <p
              className={`${styles.verdict} ${receipt.verified ? styles.verified : styles.unverified}`}
              role="status"
            >
              {receipt.verified ? (
                <>
                  <SealCheck size={22} weight="fill" aria-hidden="true" />
                  Verified: this record is unchanged since the project owner accepted it.
                </>
              ) : (
                <>
                  <WarningCircle size={22} weight="fill" aria-hidden="true" />
                  {receipt.withdrawn
                    ? "The project owner withdrew this acceptance."
                    : "This record changed after it was accepted and no longer verifies."}
                </>
              )}
            </p>
            <dl className={styles.facts}>
              <dt>Contributor</dt>
              <dd>
                <Link to={profilePath(receipt.contributor)}>{receipt.contributor.name}</Link>
              </dd>
              <dt>Project</dt>
              <dd>
                {receipt.publicProjectId ? (
                  <Link to={`/projects/${encodeURIComponent(receipt.publicProjectId)}`}>
                    {receipt.projectName}
                  </Link>
                ) : (
                  receipt.projectName
                )}
              </dd>
              <dt>Role</dt>
              <dd>{receipt.role}</dd>
              <dt>Accepted</dt>
              <dd>
                Iteration {receipt.version}, <DateLabel value={receipt.acceptedAt} />
                {receipt.acceptedByName && ` by ${receipt.acceptedByName}`}
              </dd>
              <dt>AI Workflow Disclosed</dt>
              <dd>{receipt.aiDisclosure || "None disclosed"}</dd>
              <dt>Content Fingerprint</dt>
              <dd className={styles.digest}>{receipt.contentDigest}</dd>
              <dt>Receipt Signature</dt>
              <dd className={styles.digest}>{receipt.digest}</dd>
            </dl>
            <p className="muted small">
              Foundry signs each receipt when a project owner accepts an Iteration. The content
              fingerprint identifies the exact Iteration that was accepted. The work itself stays
              private to the project.
            </p>
          </section>
        )}
      </DataState>
    </PageFrame>
  );
}
