import { useEffect, useState } from "react";
import { Link } from "./ApplicationNavigation";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request, isDemoMode } from "../services/api";
import { DateLabel, ErrorBox } from "./ui";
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
export function PolicyNotices({
  onboarding = false,
}: { onboarding?: boolean } = {}) {
  const { data, account } = useApp();
  if (
    isDemoMode ||
    !data.session.profileId ||
    (account?.onboardingRequired && !onboarding)
  )
    return null;
  return <MemberNotices key={data.session.profileId} onboarding={onboarding} />;
}
function MemberNotices({ onboarding }: { onboarding: boolean }) {
  const task = useTask(),
    state = useExpansion("policy-notices", () =>
      request<Notice[]>("/auth/policy-notices"),
    );
  const notices = state.data?.filter(
    (notice) =>
      !onboarding ||
      (notice.policyKind === "terms" &&
        notice.kind === "express" &&
        Date.parse(notice.effectiveAt) <= Date.now()),
  );
  const [consent, setConsent] = useState<string[]>([]);
  const [deliveryError, setDeliveryError] = useState<Error>();
  useEffect(() => {
    let active = true;
    const unseen = notices?.filter((n) => !n.delivered) || [];
    const deliver = () => {
      if (!unseen.length || document.visibilityState !== "visible") return;
      void Promise.all(
        unseen.map((n) =>
          request("/auth/policy-notices/seen", "POST", { id: n.id }),
        ),
      )
        .then(() => {
          if (active) {
            setDeliveryError(undefined);
            void state.refresh({ background: true });
          }
        })
        .catch((error) => {
          if (active)
            setDeliveryError(
              error instanceof Error
                ? error
                : new Error("Your policy notice could not be saved. Retry."),
            );
        });
    };
    deliver();
    document.addEventListener("visibilitychange", deliver);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", deliver);
    };
  }, [state.data, onboarding]);
  if (state.error)
    return (
      <aside
        className="container policy-notices form-stack"
        aria-label="Policy Updates"
      >
        <ErrorBox error={state.error} />
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry Policy Updates
        </button>
      </aside>
    );
  if (!notices?.length) return null;
  return (
    <aside
      className="container policy-notices form-stack"
      aria-label="Policy Updates"
    >
      {notices.map((n) => (
        <section className="info-box form-stack" key={n.id}>
          <strong>
            {n.title}
            {onboarding ? "" : " Updated"} · Version {n.version}
          </strong>
          <p>
            Effective for your account from <DateLabel value={n.effectiveAt} />.
            {n.kind === "express" &&
              Date.parse(n.effectiveAt) <= Date.now() &&
              " Separate agreement is required before the change applies to your access."}
          </p>
          {n.kind === "express" && n.policyKind === "commercial-access" && (
            <p>
              <Link className="text-link" to="/workspace/agreements">
                Review Commercial Agreement
              </Link>
            </p>
          )}
          {n.kind === "express" &&
            ["privacy", "terms"].includes(n.policyKind) && (
              <>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={consent.includes(n.id)}
                    onChange={(e) =>
                      setConsent(
                        e.target.checked
                          ? [...consent, n.id]
                          : consent.filter((id) => id !== n.id),
                      )
                    }
                  />
                  {n.policyKind === "privacy"
                    ? "I agree to the personal-information processing described in this Privacy Policy revision."
                    : "I have read and agree to this revision of the Terms of Service."}
                </label>
                <button
                  type="button"
                  className="button"
                  disabled={task.pending || !consent.includes(n.id)}
                  onClick={() =>
                    void task.run(async () => {
                      await request("/auth/policy-consent", "POST", {
                        policyId: n.policyId,
                        digest: n.digest,
                        accepted: true,
                        text:
                          n.policyKind === "privacy"
                            ? "I agree to the personal-information processing described in this Privacy Policy revision."
                            : "I have read and agree to this revision of the Terms of Service.",
                      });
                      await request("/auth/policy-notices/seen", "POST", {
                        id: n.id,
                        dismiss: true,
                      });
                      await state.refresh();
                    }, "Consent saved.")
                  }
                >
                  Confirm Consent
                </button>
              </>
            )}
          <div className="actions">
            <a
              className="text-link"
              href={n.url}
              target="_blank"
              rel="noopener noreferrer"
            >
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
                      dismiss: true,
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
