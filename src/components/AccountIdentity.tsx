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
import { ErrorBox, Field, Pending } from "./ui";
interface Verification {
  available: boolean;
  typedName?: string;
  reason?: string;
  verification: string;
  disclosure: {
    version: string;
    text: string;
    privacyUrl: string;
    providerPrivacyUrl: string;
  };
}
type IdentityProps = { onboarding?: boolean; initialName?: string; onNameChange?: (name: string) => void; beforeStart?: () => Promise<void> };
export function AccountIdentity(props: IdentityProps = {}) {
  const { data } = useApp();
  return <AccountIdentityForm key={data.session.profileId} {...props} />;
}
function AccountIdentityForm({ onboarding = false, initialName, onNameChange, beforeStart }: IdentityProps) {
  const { account, application, data } = useApp(),
    sync = useIdentitySync(),
    task = useTask();
  const state = useExpansion("account-identity", () =>
    request<Verification>("/auth/identity"),
  );
  const [name, setName] = useState(initialName || ""),
    [disclosure, setDisclosure] = useState(false),
    [opening, setOpening] = useState(false);
  const pending = task.pending || opening;
  useEffect(() => {
    const resume = () => setOpening(false);
    window.addEventListener("pageshow", resume);
    return () => window.removeEventListener("pageshow", resume);
  }, []);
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
      if (!name && state.data?.typedName) { setName(state.data.typedName); onNameChange?.(state.data.typedName); }
  }, [state.data?.typedName]);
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
      {!verified && v && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (pending) return;
            void task.run(async () => {
              await beforeStart?.();
              const result = await request<{ url?: string; returnTo?: string }>(
                "/auth/identity/start",
                "POST",
                {
                  legalName: name,
                  disclosureVersion: v.disclosure.version,
                  disclosureAccepted: disclosure,
                  ...(returnTo ? { returnTo } : {}),
                },
              );
              if (onboarding) rememberSetupReturn(result.returnTo, application, data.session.profileId);
              if (result.url) {
                setOpening(true);
                try {
                  window.location.assign(result.url);
                } catch (error) {
                  setOpening(false);
                  throw error;
                }
              }
              else await sync.retry();
            });
          }}
        >
          <Field label="Full Legal Name" required>
            <input
              autoComplete="name"
              value={name}
              maxLength={200}
              required
              onChange={(e) => { setName(e.target.value); onNameChange?.(e.target.value); }}
            />
          </Field>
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
              Didit Privacy Notice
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
              pending || !v.available || !disclosure || !name.trim()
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
