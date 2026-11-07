import { useEffect, useState } from "react";
import { Link } from "./ApplicationNavigation";
import type { AgreementAccountStatus, AgreementPolicy } from "../domain/signing";
import { useApp } from "../app/state";
import { agreementClient } from "../services/agreements";
export function ElectronicSigning({
  value,
  policy,
  pending,
  onAction,
}: {
  value: AgreementAccountStatus;
  policy: AgreementPolicy;
  pending: boolean;
  onAction: (action: () => Promise<unknown>) => void;
}) {
  const identity = value.signing,
    { account, application } = useApp();
  const [consent, setConsent] = useState(false);
  useEffect(() => {
    setConsent(false);
  }, [policy.digest, identity?.attemptId, identity?.authorization]);
  if (!account?.identityVerified)
    return (
      <p>
        <Link
          className="text-link"
          to={application === "alloy" ? "/alloy/settings/security?returnTo=%2Falloy%2Fsettings%2Fagreements#identity" : "/workspace/security?returnTo=%2Fworkspace%2Fagreements#identity"}
        >
          Verify Identity in Security
        </Link>
      </p>
    );
  if (!identity?.available)
    return <p role="status">Signing could not be opened. Try again shortly.</p>;
  return (
    <form
      className="electronic-signing form-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!consent || !identity.attemptId || pending)
          return;
        onAction(async () => {
          const result = await agreementClient.consent(
            policy,
            {
              attemptId: identity.attemptId!,
              consentText: identity.consentText,
              authorization: identity.authorization,
            },
          );
          setConsent(false);
          return result;
        });
      }}
    >
      <label className="check-label">
        <input
          type="checkbox"
          checked={consent}
          required
          disabled={pending}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          I have read and agree to the{" "}
          <a
            className="text-link"
            href={policy.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Foundry Commercial Access Agreement
          </a>
          . I consent to sign it electronically.
        </span>
      </label>
      <button
        className="button"
        disabled={
          pending ||
          !identity.canSign ||
          !consent
        }
      >
        Sign Agreement
      </button>
      {!identity.canSign && (
        <p className="info-box" role="status">
          {identity.reason || "Signing could not be confirmed. Retry shortly."}
        </p>
      )}

    </form>
  );
}
