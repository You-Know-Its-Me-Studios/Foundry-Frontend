import { useParams } from "react-router-dom";
import { SealCheck, WarningCircle } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { DateLabel, PageHead } from "../components/ui";
import { profilePath } from "../domain/profile-path";
import { receiptsApi } from "../services/receipts";
import styles from "./ReceiptVerification.module.css";

/** A public page that shows one Contribution receipt and whether its record still verifies. */
export function ReceiptVerification() {
  const { receiptId = "" } = useParams();
  const state = useExpansion(`receipt-verification:${receiptId}`, () =>
    receiptsApi.verification(receiptId)
  );
  const receipt = state.data;
  return (
    <PageFrame className="detail-page">
      <div className={styles.receipt}>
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
            <>
              <p
                className={`${styles.verdict} ${receipt.verified ? styles.verified : styles.unverified}`}
                role="status"
              >
                {receipt.verified ? (
                  <>
                    <SealCheck size={18} weight="fill" aria-hidden="true" />
                    <span>Verified: this record is unchanged since the project owner accepted it.</span>
                  </>
                ) : (
                  <>
                    <WarningCircle size={18} weight="fill" aria-hidden="true" />
                    <span>
                      {receipt.withdrawn
                        ? "The project owner withdrew this acceptance."
                        : "This record changed after it was accepted and no longer verifies."}
                    </span>
                  </>
                )}
              </p>
              <div className={styles.card}>
                <dl className={styles.facts}>
                  <div>
                    <dt>Contributor</dt>
                    <dd>
                      <Link to={profilePath(receipt.contributor)}>{receipt.contributor.name}</Link>
                    </dd>
                  </div>
                  <div>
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
                  </div>
                  <div>
                    <dt>Role</dt>
                    <dd>{receipt.role}</dd>
                  </div>
                  <div>
                    <dt>Accepted</dt>
                    <dd>
                      Iteration {receipt.version}, <DateLabel value={receipt.acceptedAt} />
                      {receipt.acceptedByName && ` by ${receipt.acceptedByName}`}
                    </dd>
                  </div>
                  <div>
                    <dt>AI Workflow Disclosed</dt>
                    <dd>{receipt.aiDisclosure || "None disclosed"}</dd>
                  </div>
                  <div>
                    <dt>Content Fingerprint</dt>
                    <dd className={styles.digest}>{receipt.contentDigest}</dd>
                  </div>
                  <div>
                    <dt>Receipt Signature</dt>
                    <dd className={styles.digest}>{receipt.digest}</dd>
                  </div>
                </dl>
              </div>
              <p className={styles.note}>
                Foundry signs a receipt when a project owner accepts an Iteration, with a content
                fingerprint for that exact version. Project files remain private.
              </p>
            </>
          )}
        </DataState>
      </div>
    </PageFrame>
  );
}
