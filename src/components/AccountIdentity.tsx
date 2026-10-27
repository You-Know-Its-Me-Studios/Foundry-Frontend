import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { useIdentitySync } from "../app/identity";
import { request } from "../services/api";
import { identityLabels, type IdentityStatus } from "../domain/identity";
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
export function AccountIdentity() {
  const { data } = useApp();
  return <AccountIdentityForm key={data.session.profileId} />;
}
function AccountIdentityForm() {
  const { account } = useApp(),
    sync = useIdentitySync(),
    task = useTask();
  const state = useExpansion("account-identity", () =>
    request<Verification>("/auth/identity"),
  );
  const [name, setName] = useState(""),
    [disclosure, setDisclosure] = useState(false);
  const [params] = useSearchParams(),
    rawReturn = params.get("returnTo");
  const returnTo = [
    "/workspace/storefront",
    "/workspace/account#discord",
  ].includes(rawReturn || "")
    ? rawReturn
    : null;
  useEffect(() => {
    if (!name && state.data?.typedName) setName(state.data.typedName);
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
      aria-label="Account Identity"
    >
      <h2>Identity Verification</h2>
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
            void task.run(async () => {
              const result = await request<{ url?: string }>(
                "/auth/identity/start",
                "POST",
                {
                  legalName: name,
                  disclosureVersion: v.disclosure.version,
                  disclosureAccepted: disclosure,
                  ...(returnTo ? { returnTo } : {}),
                },
              );
              if (result.url) window.location.assign(result.url);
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
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          {v.reason && (
            <p className="info-box" role="status">
              {v.reason}
            </p>
          )}
          <p>{v.disclosure.text}</p>
          <p>
            <Link className="text-link" to="/privacy">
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
              task.pending || !v.available || !disclosure || !name.trim()
            }
          >
            {task.pending ? (
              <Pending />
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
      {returnTo && (
        <Link className="text-link" to={returnTo}>
          {returnTo.includes("storefront")
            ? "Return to Seller Setup"
            : "Return to Discord Connection"}
        </Link>
      )}
    </section>
  );
}
