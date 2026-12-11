import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link } from "./ApplicationNavigation";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import {
  getClientPreviewOverrides,
  subscribeClientPreviewOverrides,
  type ClientPreviewOverrides
} from "../debug/bridge";
import { DateLabel } from "./ui/core";
import { ErrorBox } from "./ui/errors";
import { ConsentBox, ConsentStatement } from "./ConsentText";

const EMPTY_CLIENT_PREVIEW: Readonly<ClientPreviewOverrides> = Object.freeze({});
const readClientPreview = () => getClientPreviewOverrides();
const subscribeClientPreview = (listener: () => void) =>
  subscribeClientPreviewOverrides(listener);

/** The statements the server records, word for word, when a member agrees to a revision. */
const revisionConsent = (kind: string) =>
  kind === "privacy"
    ? "By selecting “Agree and Continue”, I agree to the personal-information processing described in this revision of the Privacy Policy."
    : "By selecting “Agree and Continue”, I agree to this revision of the Terms of Service.";
type Notice = {
  id: string;
  policyId: string;
  policyKind: string;
  digest: string;
  title: string;
  version: string;
  url: string;
  kind: "material" | "express";
  effectiveAt: string;
  delivered: boolean;
};
export function PolicyNotices() {
  const { data } = useApp();
  const clientPreview = useSyncExternalStore(
    subscribeClientPreview,
    readClientPreview,
    () => EMPTY_CLIENT_PREVIEW
  );
  if (clientPreview.policyNotice === "none") return null;
  if (clientPreview.policyNotice === "material" || clientPreview.policyNotice === "express") {
    return <PreviewPolicyNotice kind={clientPreview.policyNotice} />;
  }
  if (!data.session.profileId) return null;
  return <MemberNotices key={data.session.profileId} />;
}
function PreviewPolicyNotice({ kind }: { kind: "material" | "express" }) {
  const effectiveAt = useMemo(() => new Date().toISOString(), []);
  const notifyReadOnly = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("foundry:preview-blocked", {
          detail: {
            message:
              "Blocked in Preview Mode (read-only). Reset to Real Account to make changes."
          }
        })
      );
    }
  };
  const title = kind === "express" ? "Terms of Service" : "Privacy Policy";
  const policyKind = kind === "express" ? "terms" : "privacy";
  const url = kind === "express" ? "/terms" : "/privacy";
  return (
    <aside className="container policy-notices form-stack" aria-label="Policy Updates">
      <section className="info-box form-stack">
        <strong>{title} Updated · Version Preview</strong>
        <p>
          Effective for your account from <DateLabel value={effectiveAt} />.
          {kind === "express" &&
            " You need to accept this update separately before it applies to your account."}
        </p>
        {kind === "express" && (
          <>
            <ConsentBox>
              <p>
                <ConsentStatement
                  text={revisionConsent(policyKind)}
                  links={[{ phrase: "Terms of Service", to: url, external: true }]}
                />
              </p>
            </ConsentBox>
            <button type="button" className="button" onClick={notifyReadOnly}>
              Agree and Continue
            </button>
          </>
        )}
        <div className="actions">
          <a className="text-link" href={url} target="_blank" rel="noopener noreferrer">
            Read the Changes
          </a>
          {kind !== "express" && (
            <button type="button" className="text-link" onClick={notifyReadOnly}>
              Dismiss Notice
            </button>
          )}
        </div>
      </section>
    </aside>
  );
}
function MemberNotices() {
  const task = useTask(),
    state = useExpansion("policy-notices", () => request<Notice[]>("/auth/policy-notices"));
  const notices = state.data;
  const unseen = useMemo(() => notices?.filter(notice => !notice.delivered) || [], [notices]);
  const refresh = state.refresh;
  const [deliveryError, setDeliveryError] = useState<Error>();
  useEffect(() => {
    let active = true;
    const deliver = () => {
      if (!unseen.length || document.visibilityState !== "visible") return;
      void Promise.all(unseen.map(n => request("/auth/policy-notices/seen", "POST", { id: n.id })))
        .then(() => {
          if (active) {
            setDeliveryError(undefined);
            void refresh({ background: true });
          }
        })
        .catch(error => {
          if (active)
            setDeliveryError(
              error instanceof Error
                ? error
                : new Error("Couldn't update your policy notice status. Try again.")
            );
        });
    };
    deliver();
    document.addEventListener("visibilitychange", deliver);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", deliver);
    };
  }, [unseen, refresh]);
  if (state.error)
    return (
      <aside className="container policy-notices form-stack" aria-label="Policy Updates">
        <ErrorBox error={state.error} />
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry Policy Updates
        </button>
      </aside>
    );
  if (!notices?.length) return null;
  return (
    <aside className="container policy-notices form-stack" aria-label="Policy Updates">
      {notices.map(n => (
        <section className="info-box form-stack" key={n.id}>
          <strong>
            {n.title} Updated · Version {n.version}
          </strong>
          <p>
            Effective for your account from <DateLabel value={n.effectiveAt} />.
            {n.kind === "express" &&
              Date.parse(n.effectiveAt) <= Date.now() &&
              " You need to accept this update separately before it applies to your account."}
          </p>
          {n.kind === "express" && n.policyKind === "commercial-access" && (
            <p>
              <Link className="text-link" to="/workspace/agreements">
                Review Commercial Agreement
              </Link>
            </p>
          )}
          {n.kind === "express" && ["privacy", "terms"].includes(n.policyKind) && (
            <>
              <ConsentBox>
                <p>
                  <ConsentStatement
                    text={revisionConsent(n.policyKind)}
                    links={[
                      {
                        phrase: n.policyKind === "privacy" ? "Privacy Policy" : "Terms of Service",
                        to: n.url,
                        external: true
                      }
                    ]}
                  />
                </p>
              </ConsentBox>
              <button
                type="button"
                className="button"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await request("/auth/policy-consent", "POST", {
                      policyId: n.policyId,
                      digest: n.digest,
                      accepted: true,
                      text: revisionConsent(n.policyKind)
                    });
                    await request("/auth/policy-notices/seen", "POST", {
                      id: n.id,
                      dismiss: true
                    });
                    await state.refresh();
                  }, "Consent saved.")
                }
              >
                Agree and Continue
              </button>
            </>
          )}
          <div className="actions">
            <a className="text-link" href={n.url} target="_blank" rel="noopener noreferrer">
              Read the Changes
            </a>
            {n.kind !== "express" && (
              <button
                type="button"
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await request("/auth/policy-notices/seen", "POST", {
                      id: n.id,
                      dismiss: true
                    });
                    await state.refresh();
                  })
                }
              >
                Dismiss Notice
              </button>
            )}
          </div>
        </section>
      ))}
      <ErrorBox error={task.error || deliveryError} />
      {deliveryError && (
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry Notice Update
        </button>
      )}
    </aside>
  );
}
