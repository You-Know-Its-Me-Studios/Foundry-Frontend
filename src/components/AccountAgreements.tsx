import { useEffect, useState } from "react";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { agreementClient } from "../services/agreements";
import { isDemoMode } from "../services/api";
import { ElectronicSigning } from "./ElectronicSigning";
import { ErrorBox } from "./ui";

export function AccountAgreements() {
  if (isDemoMode) return null;
  return <Agreements />;
}

function Agreements() {
  const { account } = useApp();
  const task = useTask();
  const [sign, setSign] = useState(false);
  const state = useExpansion(`account-agreements:${account?.identityRevision}`, agreementClient.account);
  const value = state.data;
  useEffect(() => {
    if (value && window.location.hash === "#agreements")
      document.getElementById("agreements")?.scrollIntoView({ block: "start" });
  }, [!!value]);
  return <section id="agreements" className="detail-section form-stack">
    <h2>Platform Commercial Agreement</h2>
    <ErrorBox error={state.error || task.error} />
    {!value && !state.error && <p role="status">Loading agreements…</p>}
    {state.error && <button className="button secondary" onClick={() => void state.refresh()}>Retry Loading Agreements</button>}
    {value && <>
      {value.policy ? <>
        <p><a className="text-link" href={value.policy.url} target="_blank" rel="noopener noreferrer">{value.policy.title}</a>{" · "}Version {value.policy.publicVersion || value.policy.version}</p>
        <a className="text-link" href={agreementClient.agreementDownloadUrl(value.policy.digest)}>Download Current Agreement</a><a className="text-link" target="_blank" rel="noopener noreferrer" href={`${agreementClient.agreementDownloadUrl(value.policy.digest)}&view=1`}>View Current Agreement</a>
      </> : <p role="status">The current agreement is unavailable. Your saved signed copies remain below.</p>}
      {["signed-current", "signed-valid"].includes(value.signing.agreement.state)
        ? <p role="status">Your signed agreement is valid.</p>
        : value.signing.agreement.state === "unavailable" && value.signing.agreement.unavailableReason === "receipt"
          ? <p role="alert">Your signing receipt could not be verified. Contact support before signing again.</p>
          : value.policy && <>
            {value.signing.agreement.state === "signed-older" && <p>Review the current agreement before signing. Your previous copy remains available below.</p>}
            {account?.identityVerified ? <><button className="button subtle" onClick={() => setSign(!sign)}>{sign ? "Close Signing" : "Sign Agreement"}</button>{sign && <ElectronicSigning value={value} policy={value.policy} pending={task.pending} onAction={(action) => void task.run(async () => { await action(); await state.refresh(); }, "Agreement signed.")} />}</> : <p>Not signed. Signing requires verified identity; reading and downloading do not.</p>}
          </>}
      {!!value.signing.history.length && <div className="form-stack"><h3>Signed Copies</h3>
        {value.signing.history.map(record => <div key={record.id} className="agreement-document"><a target="_blank" rel="noopener noreferrer" className="text-link" href={`${agreementClient.signedDownloadUrl(record.id)}&view=1`}>View Signed Version {record.publicVersion}</a><a className="text-link" href={agreementClient.signedDownloadUrl(record.id)}>Download Signed Agreement{record.publicVersion ? ` ${record.publicVersion}` : ""} · {new Date(record.signedAt).toLocaleDateString()}</a></div>)}
      </div>}
    </>}
  </section>;
}
