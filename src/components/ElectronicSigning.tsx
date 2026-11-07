import { useEffect, useState } from "react";
import { Link } from "./ApplicationNavigation";
import type { AgreementAccountStatus, AgreementPolicy } from "../domain/signing";
import { useApp } from "../app/state";
import { agreementClient } from "../services/agreements";
import { Field } from "./ui";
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
  const [name, setName] = useState(identity?.typedName || ""),
    [consent, setConsent] = useState(false);
  const nameError =
    identity?.verification === "name-mismatch" && name === identity.typedName
      ? "This name does not match your verified identity."
      : undefined;
  useEffect(() => {
    setConsent(false);
  }, [policy.digest, identity?.attemptId, identity?.authorization]);
  useEffect(() => {
    if (!name && identity?.typedName) setName(identity.typedName);
  }, [identity?.typedName]);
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
              legalName: name,
              consentText: identity.consentText,
              authorization: identity.authorization,
            },
          );
          setConsent(false);
          return result;
        });
      }}
    >
      <Field label="Full Legal Name" required error={nameError}>
        <input
          autoComplete="name"
          value={name}
          maxLength={200}
          required
          onChange={(e) => {
            setName(e.target.value);
            setConsent(false);
          }}
        />
      </Field>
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
          . I consent to sign it electronically using my full legal name.
        </span>
      </label>
      <button
        className="button"
        disabled={
          pending ||
          !identity.canSign ||
          !consent ||
          !name.trim() ||
          !!nameError
        }
      >
        Sign Agreement
      </button>
      {!identity.canSign && (
        <p className="info-box" role="status">
          {identity.reason || "Signing could not be confirmed. Retry shortly."}
        </p>
      )}
      {identity.verification === "name-mismatch" && (
        <a
          className="text-link"
          href="mailto:youknowitsmestudios@gmail.com?subject=Foundry%20Identity%20Name%20Review"
        >
          Request a Name Review
        </a>
      )}
    </form>
  );
}
