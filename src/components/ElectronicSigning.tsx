import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { DiscordAccountStatus, DiscordPolicy } from "../domain/discord";
import { verificationLabels } from "../domain/signing";
import { discordClient } from "../services/discord";
import { Badge, Field } from "./ui";
export function ElectronicSigning({
  value,
  policy,
  pending,
  onAction,
}: {
  value: DiscordAccountStatus;
  policy: DiscordPolicy;
  pending: boolean;
  onAction: (action: () => Promise<unknown>) => void;
}) {
  const identity = value.signing;
  const [name, setName] = useState(identity?.typedName || ""),
    [disclosure, setDisclosure] = useState(false),
    [consent, setConsent] = useState(false);
  const [params] = useSearchParams(),
    checkedReturn = useRef(false);
  useEffect(() => {
    setConsent(false);
  }, [policy.digest, value.discordUserId, identity?.attemptId]);
  useEffect(() => {
    if (!name && identity?.typedName) setName(identity.typedName);
  }, [identity?.typedName]);
  useEffect(() => {
    if (
      params.get("identity") !== "return" ||
      checkedReturn.current ||
      !identity?.available
    )
      return;
    checkedReturn.current = true;
    onAction(() => discordClient.checkIdentity());
  }, [identity?.available]);
  if (!identity?.available)
    return (
      <p className="info-box" role="status">
        Identity verification is not available yet. You can continue without
        signing for public-channel access.
      </p>
    );
  const verified = identity.verification === "approved",
    mismatch = identity.verification === "name-mismatch";
  return (
    <div className="electronic-signing">
      {identity.legacyAcceptance && !identity.signed && (
        <p className="info-box">
          Your earlier acceptance is retained. Verify your identity and sign
          electronically to renew agreement-channel access.
        </p>
      )}
      <h4>Identity and Signature</h4>
      <p>
        Identity verification confirms who is signing. Your legal name stays
        private to you and authorized administrators.
      </p>
      <Field label="Full Legal Name" required>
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
      <div className="setting-row">
        <strong>Identity Verification</strong>
        <Badge>{verificationLabels[identity.verification]}</Badge>
      </div>
      {identity.verifiedName && (
        <p className="small">Verified Legal Name: {identity.verifiedName}</p>
      )}
      {identity.reason &&
        !["not-started", "approved"].includes(identity.verification) && (
          <p
            className={
              mismatch || identity.verification === "failed"
                ? "error-box"
                : "info-box"
            }
            role={mismatch ? "alert" : "status"}
          >
            {identity.reason}
          </p>
        )}
      {mismatch && (
        <p>
          Correct your name to match your identity document. For a legal name or
          transliteration that still differs,{" "}
          <a
            className="text-link"
            href="mailto:youknowitsmestudios@gmail.com?subject=Foundry%20Identity%20Name%20Review"
          >
            Request a Name Review
          </a>
          . Do not email identity photographs.
        </p>
      )}
      {!verified && (
        <>
          <section
            className="identity-disclosure"
            aria-label="Identity Verification Privacy Disclosure"
          >
            <h4>Identity Verification and Privacy</h4>
            <p className="small">{identity.disclosure.text}</p>
            <p className="small">
              <a className="text-link" href={identity.disclosure.privacyUrl}>
                Foundry Privacy Policy
              </a>{" "}
              ·{" "}
              <a
                className="text-link"
                href={identity.disclosure.providerPrivacyUrl}
              >
                Didit Verification Privacy Notice
              </a>
            </p>
            <label className="check-label">
              <input
                type="checkbox"
                checked={disclosure}
                onChange={(e) => setDisclosure(e.target.checked)}
              />
              I Have Reviewed the Identity Verification Privacy Disclosure
            </label>
          </section>
          <div className="actions">
            <button
              type="button"
              className="button subtle"
              disabled={pending || !name.trim() || !disclosure}
              onClick={() =>
                onAction(async () => {
                  const result = await discordClient.startIdentity(
                    name,
                    identity.disclosure.version,
                  );
                  if (result.url) window.location.assign(result.url);
                })
              }
            >
              {mismatch ? "Correct Name" : "Verify Identity With Didit"}
            </button>
            {identity.attemptId && (
              <button
                type="button"
                className="button subtle"
                disabled={pending}
                onClick={() => onAction(() => discordClient.checkIdentity())}
              >
                Check Verification
              </button>
            )}
          </div>
        </>
      )}
      {!value.accepted && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!consent || !identity.attemptId || !value.discordUserId) return;
            onAction(async () => {
              await discordClient.consent(policy, value.discordUserId, {
                attemptId: identity.attemptId!,
                legalName: name,
                consentText: identity.consentText,
              });
              setConsent(false);
            });
          }}
        >
          <label className="check-label">
            <input
              type="checkbox"
              checked={consent}
              required
              disabled={!verified || pending}
              onChange={(e) => setConsent(e.target.checked)}
            />
            {identity.consentText}
          </label>
          <button
            className="button"
            disabled={
              pending ||
              !verified ||
              !identity.canSign ||
              !consent ||
              !name.trim()
            }
          >
            Sign Agreement
          </button>
        </form>
      )}
      {verified && !identity.canSign && !value.accepted && (
        <p className="info-box">
          Complete Discord’s membership screening and check access before
          signing.
        </p>
      )}
      {verified && (
        <button
          type="button"
          className="text-link"
          disabled={pending}
          onClick={() => onAction(() => discordClient.checkIdentity())}
        >
          Check Verification
        </button>
      )}
    </div>
  );
}
