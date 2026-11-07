import { alloyPath } from "../domain/origins";
import { useEffect, useState } from "react";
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
  reason?: string;
  verification: string;
  disclosure: {
    version: string;
    text: string;
    privacyUrl: string;
    providerPrivacyUrl: string;
  };
}
type IdentityProps = { onboarding?: boolean; beforeStart?: () => Promise<void> };
export function AccountIdentity(props: IdentityProps = {}) {
  const { data } = useApp();
  return <AccountIdentityForm key={data.session.profileId} {...props} />;
}
function AccountIdentityForm({ onboarding = false, beforeStart }: IdentityProps) {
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
  const verified = account?.identityVerified,
    v = state.data;
  return (
    <section
      className="panel form-stack"
      id="identity"
      aria-label="Identity Verification"
    >
      {!onboarding && <h2>Identity Verification</h2>}
      <p role="status">
        {
          identityLabels[
            (account?.identityStatus || "not-started") as IdentityStatus
          ]
        }
      </p>
      {!verified && v && !session && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (pending) return;
            void task.run(async () => {
              await beforeStart?.();
              const result = await request<Partial<VerificationSession> & { returnTo?: string }>(
                "/auth/identity/start",
                "POST",
                {
                  disclosureVersion: v.disclosure.version,
                  disclosureAccepted: disclosure,
                  ...(returnTo ? { returnTo } : {}),
                },
              );
              if (onboarding) rememberSetupReturn(result.returnTo, application, data.session.profileId);
              if (result.session_id && result.client_secret && result.methods) setSession({ session_id: result.session_id, client_secret: result.client_secret, methods: result.methods });
              else await sync.retry();
            });
          }}
        >
          {v.reason && (
            <p className="info-box" role="status">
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
              required
            />
            I Have Reviewed the Identity Verification Privacy Disclosure
          </label>
          <button
            className="button"
            disabled={
              pending || !v.available || !disclosure
            }
          >
            {pending ? (
              <Pending label="Opening Verification…" />
            ) : account?.identityPending ? (
              "Continue Verification"
            ) : (
              "Verify Identity"
            )}
          </button>
          {!v.available && (
            <p role="status">
              Verification could not be opened. Try again shortly.
            </p>
          )}
        </form>
      )}
      {!verified && session && <StileVerification session={session} onUpdate={() => { void sync.retry(); void state.refresh(); }} onCancel={() => { void task.run(async () => { await request("/auth/identity/cancel", "POST", {}); setSession(undefined); await sync.retry(); await state.refresh(); }); }} />}
      {!verified && session && <button type="button" className="text-link" disabled={pending} onClick={() => { void task.run(async () => { await request("/auth/identity/cancel", "POST", {}); setSession(undefined); await sync.retry(); await state.refresh(); }); }}>Cancel Verification</button>}
      <ErrorBox
        variant={onboarding ? "inline" : "section"}
        error={
          task.error ||
          state.error ||
          (sync.error ? new Error(sync.error) : undefined)
        }
      />
      {(state.error || sync.error) && (
        <button
          className="text-link"
          onClick={() => {
            void state.refresh();
            void sync.retry();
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
