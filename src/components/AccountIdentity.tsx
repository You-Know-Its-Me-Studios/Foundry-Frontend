import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { useIdentitySync } from "../app/identity";
import { request } from "../services/api";
import { identityLabels, type IdentityStatus } from "../domain/identity";
import { ErrorBox } from "./ui";
import { DiditVerification, type VerificationSession } from "./DiditVerification";
interface Verification {
  available: boolean;
  verified: boolean;
  identityRevision: number;
  identityStatus?: IdentityStatus;
  canResume: boolean;
  providerStatus?: string;
  error?: string;
  reason?: string;
  verification: string;
  disclosure: {
    version: string;
    text: string;
    privacyUrl: string;
    providerPrivacyUrl: string;
  };
}
/** Government-ID verification, shown only inside the task that requires it (paid selling,
 * an agreement signature or a creator partnership). `onVerified` lets that task continue. */
type IdentityProps = { onVerified?: () => void };
export function AccountIdentity(props: IdentityProps = {}) {
  const { data } = useApp();
  return <AccountIdentityForm key={data.session.profileId} {...props} />;
}
function AccountIdentityForm({ onVerified }: IdentityProps) {
  const onVerifiedRef = useRef(onVerified);
  onVerifiedRef.current = onVerified;
  const { account } = useApp(),
    sync = useIdentitySync(),
    task = useTask();
  const state = useExpansion("account-identity", () => request<Verification>("/auth/identity"));
  const [disclosure, setDisclosure] = useState(false),
    [session, setSession] = useState<VerificationSession>();
  const pending = task.pending;
  // The server accepts only Foundry task pages as the orientation for a phone handoff.
  const location = useLocation(),
    returnTo = location.pathname + location.search;
  const v = state.data,
    verified =
      v && v.identityRevision >= (account?.identityRevision || 0)
        ? v.verified
        : account?.identityVerified;
  useEffect(() => {
    if (verified) onVerifiedRef.current?.();
  }, [verified]);
  const error = verified
    ? undefined
    : task.error ||
      state.error ||
      (sync.error
        ? new Error(sync.error)
        : v
          ? v.error
            ? new Error(v.error)
            : !v.available
              ? new Error("Identity verification is temporarily unavailable.")
              : v.providerStatus === "Approved" && v.reason
                ? new Error(v.reason)
                : undefined
          : undefined);
  const accountRevision = account?.identityRevision,
    verificationRevision = v?.identityRevision,
    refresh = state.refresh;
  useEffect(() => {
    if (accountRevision !== undefined && accountRevision !== verificationRevision)
      void refresh({ background: true });
  }, [accountRevision, verificationRevision, refresh]);
  const checkOnly =
    !!v && !v.canResume && ["In Review", "Approved"].includes(v.providerStatus || "");
  const refreshIdentity = async (reconcile = true) => {
    await sync.retry(reconcile);
    await state.refresh();
  };
  const openVerification = async (recoverSessionId?: string) => {
    if (!v) return;
    try {
      const result = await request<Partial<VerificationSession> & { returnTo?: string }>(
        "/auth/identity/start",
        "POST",
        {
          disclosureVersion: v.disclosure.version,
          disclosureAccepted: disclosure,
          returnTo,
          ...(recoverSessionId ? { recoverSessionId } : {})
        }
      );
      if (result.session_id && result.verification_url) {
        const nextSession: VerificationSession = {
          session_id: result.session_id,
          verification_url: result.verification_url,
          confirmation_url: result.confirmation_url
        };
        setSession(previous =>
          previous &&
          previous.session_id === nextSession.session_id &&
          previous.verification_url === nextSession.verification_url &&
          previous.confirmation_url === nextSession.confirmation_url
            ? previous
            : nextSession
        );
        return true;
      } else {
        setSession(undefined);
        return false;
      }
    } finally {
      await refreshIdentity(false);
    }
  };
  const cancel = () => {
    void task.run(async () => {
      await request("/auth/identity/cancel", "POST", {});
      setSession(undefined);
      await refreshIdentity();
    });
  };
  return (
    <section className="panel form-stack" id="identity" aria-label="Identity Verification">
      <h2>Identity Verification</h2>
      {!error && (
        <p role="status">
          {
            identityLabels[
              (verified
                ? "verified"
                : v?.identityStatus || account?.identityStatus || "not-started") as IdentityStatus
            ]
          }
        </p>
      )}
      {!verified && v && !session && (
        <form
          className="form-stack"
          onSubmit={e => {
            e.preventDefault();
            if (pending) return;
            void task.run(async () => {
              if (checkOnly) {
                await refreshIdentity();
                return;
              }
              await openVerification();
            });
          }}
        >
          {!error && v.reason && <p role="status">{v.reason}</p>}
          <p>{v.disclosure.text}</p>
          <p>
            <Link
              className="text-link"
              to="/biometric-data-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Biometric Data Policy
            </Link>
            {" · "}
            <Link className="text-link" to="/privacy" target="_blank" rel="noopener noreferrer">
              Privacy Policy
            </Link>
            {" · "}
            <a
              className="text-link"
              href={v.disclosure.providerPrivacyUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Didit Privacy Policy
            </a>
          </p>
          <label className="check-label">
            <input
              type="checkbox"
              checked={disclosure}
              onChange={e => setDisclosure(e.target.checked)}
              required={!checkOnly}
            />
            I agree to this collection and use of my ID images and face data
          </label>
          <ErrorBox variant="inline" error={error} />
          <button
            className="button"
            disabled={pending || !v.available || (!checkOnly && !disclosure)}
          >
            {checkOnly ? (
              "Check Verification"
            ) : v.canResume ? (
              "Continue Verification"
            ) : error ? (
              "Retry Verification"
            ) : (
              "Verify Identity"
            )}
          </button>
        </form>
      )}
      {!verified && session && (
        <DiditVerification
          key={session.session_id}
          session={session}
          fillAvailable={false}
          recovering={pending}
          requestError={error}
          onRecover={() => task.run(() => openVerification(session.session_id))}
          onUpdate={() => {
            task.clearError();
            void refreshIdentity();
          }}
          onCancel={cancel}
        />
      )}
      {!verified && session && (
        <button type="button" className="text-link" disabled={pending} onClick={cancel}>
          Cancel Verification
        </button>
      )}
      {(verified || !v) && <ErrorBox variant="inline" error={error} />}
      {!v && (state.error || sync.error) && (
        <button
          className="text-link"
          onClick={() => {
            void task.run(() => refreshIdentity());
          }}
        >
          Retry
        </button>
      )}
    </section>
  );
}
