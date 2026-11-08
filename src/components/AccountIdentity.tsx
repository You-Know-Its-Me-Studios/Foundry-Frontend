import { alloyPath } from "../domain/origins";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { useIdentitySync } from "../app/identity";
import { request } from "../services/api";
import { identityLabels, type IdentityStatus } from "../domain/identity";
import { safeAuthenticationDestination } from "../domain/authentication";
import { onboardingPath } from "../domain/application";
import { rememberSetupReturn } from "../services/setupReturn";
import { ErrorBox, Pending } from "./ui";
import { StileVerification, type VerificationSession } from "./StileVerification";
interface Verification {
  available: boolean;
  verified: boolean;
  identityRevision: number;
  identityStatus?: IdentityStatus;
  canResume: boolean;
  providerStatus?: string;
  confirmationPending?: boolean;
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
type IdentityProps = { onboarding?: boolean; beforeStart?: () => Promise<void>; onboardingActionTarget?: HTMLElement | null };
export function AccountIdentity(props: IdentityProps = {}) {
  const { data } = useApp();
  return <AccountIdentityForm key={data.session.profileId} {...props} />;
}
function AccountIdentityForm({ onboarding = false, beforeStart, onboardingActionTarget }: IdentityProps) {
  const { account, application, data } = useApp(),
    sync = useIdentitySync(),
    task = useTask();
  const state = useExpansion("account-identity", () =>
    request<Verification>("/auth/identity"),
  );
  const [disclosure, setDisclosure] = useState(false),
    [session, setSession] = useState<VerificationSession>();
  const pending = task.pending;
  const [params] = useSearchParams(),
    rawReturn = params.get("returnTo") === "/workspace/account#agreements" ? "/workspace/agreements" : params.get("returnTo");
  const returnTo = onboarding ? onboardingPath(application, params.get("next") ? safeAuthenticationDestination(params.get("next"), application) : undefined) : [
    "/workspace/storefront",
    "/workspace/storefront?create=true",
    "/workspace/agreements",
    "/alloy/settings/agreements",
    alloyPath("/alloy/settings/agreements"),
  ].includes(rawReturn || "")
    ? rawReturn
    : null;
  useEffect(() => {
    if (params.has("identity") || window.location.hash === "#identity")
      document.getElementById("identity")?.scrollIntoView();
  }, [params, !!state.data]);
  const v = state.data,
    verified = v && v.identityRevision >= (account?.identityRevision || 0) ? v.verified : account?.identityVerified;
  const modalVerification = onboarding && application === "foundry" && !!session && !verified;
  const error = verified ? undefined : task.error || state.error || (sync.error ? new Error(sync.error) : v ? v.error ? new Error(v.error) : !v.available ? new Error("Identity verification is temporarily unavailable.") : v.providerStatus === "verified" && !v.confirmationPending && v.reason ? new Error(v.reason) : undefined : undefined);
  useEffect(() => {
    if (account?.identityRevision !== undefined && account.identityRevision !== v?.identityRevision) void state.refresh({ background: true });
  }, [account?.identityRevision]);
  const checkOnly = !!v && !v.canResume && ["processing", "under_review", "verified"].includes(v.providerStatus || "");
  const refreshIdentity = async (reconcile = true) => {
    await sync.retry(reconcile);
    await state.refresh();
  };
  const openVerification = async (recoverSessionId?: string) => {
    if (!v) return;
    try {
      await beforeStart?.();
      const result = await request<Partial<VerificationSession> & { returnTo?: string }>("/auth/identity/start", "POST", {
        disclosureVersion: v.disclosure.version,
        disclosureAccepted: disclosure,
        ...(returnTo ? { returnTo } : {}),
        ...(recoverSessionId ? { recoverSessionId } : {}),
      });
      if (onboarding) rememberSetupReturn(result.returnTo, application, data.session.profileId);
      if (result.session_id && result.client_secret && result.methods) {
        const nextSession: VerificationSession = { session_id: result.session_id, client_secret: result.client_secret, methods: result.methods, confirmation_url: result.confirmation_url };
        setSession(previous => previous && previous.session_id === nextSession.session_id && previous.client_secret === nextSession.client_secret && previous.confirmation_url === nextSession.confirmation_url ? previous : nextSession);
      } else setSession(undefined);
    } finally { await refreshIdentity(false); }
  };
  const cancel = () => {
    void task.run(async () => {
      await request("/auth/identity/cancel", "POST", {});
      setSession(undefined);
      await refreshIdentity();
    });
  };
  return (
    <section
      className={`panel form-stack${onboarding && application === "foundry" ? " setup-identity" : ""}`}
      data-verification-active={modalVerification || undefined}
      id="identity"
      aria-label="Identity Verification"
    >
      {!onboarding && <h2>Identity Verification</h2>}
      {!error && !modalVerification && <p role="status">
        {
          identityLabels[
            (verified ? "verified" : v?.identityStatus || account?.identityStatus || "not-started") as IdentityStatus
          ]
        }
      </p>}
      {!verified && v && !session && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (pending) return;
            void task.run(async () => {
              if (checkOnly) { await refreshIdentity(); return; }
              await openVerification();
            });
          }}
        >
          {!error && v.reason && (
            <p role="status">
              {v.reason}
            </p>
          )}
          <p>{v.disclosure.text}</p>
          <p>
            <Link className="text-link" to="/privacy" state={onboarding ? { setupReturn: { application, profileId: data.session.profileId, next: params.get("next") ? safeAuthenticationDestination(params.get("next"), application) : "" } } : undefined}>
              Privacy Policy
            </Link>
            {" · "}
            <a
              className="text-link"
              href={v.disclosure.providerPrivacyUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Stile Privacy Notice
            </a>
          </p>
          <label className="check-label">
            <input
              type="checkbox"
              checked={disclosure}
              onChange={(e) => setDisclosure(e.target.checked)}
              required={!checkOnly}
            />
            I Have Reviewed the Identity Verification Privacy Disclosure
          </label>
          <ErrorBox variant="inline" error={error} />
          <button
            className="button"
            disabled={
              pending || !v.available || (!checkOnly && !disclosure)
            }
          >
            {pending ? (
              <Pending label={checkOnly ? "Checking Verification…" : "Opening Verification…"} />
            ) : checkOnly ? (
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
      {!verified && session && <StileVerification key={session.session_id} session={session} fillAvailable={modalVerification} recovering={pending} onRecover={() => { void task.run(() => openVerification(session.session_id)); }} onUpdate={() => { task.clearError(); void refreshIdentity(); }} onCancel={cancel} />}
      {!verified && session && (modalVerification && onboardingActionTarget
        ? createPortal(<button type="button" className="text-link" disabled={pending} onClick={cancel}>Cancel Verification</button>, onboardingActionTarget)
        : <button type="button" className="text-link" disabled={pending} onClick={cancel}>Cancel Verification</button>)}
      {(verified || !v || session) && <ErrorBox variant="inline" error={error} />}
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
      {returnTo && !onboarding && (
        <Link className="text-link" to={returnTo}>
          {returnTo.includes("storefront")
            ? "Return to Seller Setup"
            : "Return to Agreements"}
        </Link>
      )}
    </section>
  );
}
