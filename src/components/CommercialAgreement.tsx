import { useEffect, useState } from "react";
import type { AgreementAccountStatus } from "../domain/signing";
import { useTask } from "../app/state";
import { agreementClient } from "../services/agreements";
import { DateLabel, ErrorBox, Pending } from "./ui";

/** The commercial signature is independent of seller clickwrap and shared identity. */
export function CommercialAgreement({ value, done }: {
  value: AgreementAccountStatus;
  done: () => Promise<unknown>;
}) {
  const [consent, setConsent] = useState(false), task = useTask();
  const policy = value.policy, signing = value.signing;
  useEffect(() => setConsent(false), [policy?.digest, signing.attemptId, signing.authorization]);
  if (!policy) return <p role="status">The Commercial Access Agreement is unavailable. Retry status before continuing.</p>;
  const accepted = ["signed-current", "signed-valid"].includes(signing.agreement.state);
  return (
    <section className="panel market-form">
      <h3 id="commercial-access-title">Commercial Access Agreement</h3>
      <p>For the commercial capabilities you requested. Marketplace selling has a separate agreement.</p>
      <p>Version {policy.publicVersion || policy.version} · Effective <DateLabel value={policy.effectiveAt} /></p>
      <a className="text-link" href={policy.url} target="_blank" rel="noopener noreferrer">Read the Commercial Access Agreement</a>
      {accepted ? <p role="status">Commercial Access Agreement signed.</p> : (
        <form aria-labelledby="commercial-access-title" onSubmit={event => {
          event.preventDefault();
          if (!consent || !signing.canSign || !signing.attemptId || task.pending) return;
          void task.run(async () => {
            await agreementClient.consent(policy, { attemptId: signing.attemptId!, consentText: signing.consentText, authorization: signing.authorization });
            setConsent(false);
            await done();
          });
        }}>
          <label className="checkbox-label market-consent">
            <input name="commercialAccessAgreement" type="checkbox" required checked={consent} disabled={task.pending} onChange={event => setConsent(event.target.checked)} />
            <span>{signing.consentText}</span>
          </label>
          <button className="button" type="submit" disabled={task.pending || !signing.canSign}>
            {task.pending ? <Pending /> : "Sign Commercial Access Agreement"}
          </button>
          {!signing.canSign && <p className="small">{signing.verification !== "verified" ? "Complete the single account identity check below before signing." : signing.reason || "Refresh status to confirm signing is available."}</p>}
        </form>
      )}
      <ErrorBox error={task.error} />
    </section>
  );
}
