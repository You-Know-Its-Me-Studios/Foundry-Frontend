import { InlineLoader } from "../components/loading/Loaders";
import { useEffect, useState } from "react";
import { API_ROOT } from "../services/connection";
import { ErrorBox } from "../components/ui/errors";
import "../onboarding/onboarding.css";

type Confirmation = {
  status: "pending" | "verified" | "failed";
  outcome: string;
  message?: string;
};
/** Phone handoff only. A receipt can read its result, never sign in or grant access. */
export function IdentityComplete() {
  const [receipt] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).get("receipt")
  );
  const [result, setResult] = useState<Confirmation>(),
    [error, setError] = useState<Error>(),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const policy = document.createElement("meta");
    policy.name = "referrer";
    policy.content = "no-referrer";
    document.head.appendChild(policy);
    return () => {
      policy.remove();
    };
  }, []);
  useEffect(() => {
    if (!receipt) {
      setError(
        new Error(
          "This verification link isn't available. Return to your original browser to check your status."
        )
      );
      return;
    }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined,
      checks = 0;
    const check = async () => {
      try {
        const url = new URL(`${API_ROOT}/identity/confirmation`, window.location.origin);
        url.searchParams.set("receipt", receipt);
        const response = await fetch(url, {
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        });
        if (!response.ok)
          throw new Error(
            response.status === 404
              ? "This verification link is unavailable or has expired. Return to your original browser."
              : "Couldn’t confirm verification. Try again."
          );
        const value: Confirmation = await response.json();
        if (!["pending", "verified", "failed"].includes(value.status))
          throw new Error("Couldn’t confirm verification. Try again.");
        if (controller.signal.aborted) return;
        setResult(value);
        setError(undefined);
        if (value.status === "pending" && checks++ < 60)
          timer = setTimeout(() => void check(), checks < 12 ? 5000 : 15000);
        else if (value.status === "pending")
          setError(
            new Error(
              "Confirmation is taking longer than expected. Check again or return to your original browser."
            )
          );
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause : new Error("Couldn’t confirm verification. Try again.")
          );
      }
    };
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [receipt, retry]);
  const message =
    result?.status === "verified"
      ? "Your identity has been verified. Please return to your original browser to complete sign up."
      : result?.status === "failed"
        ? result.outcome === "cancelled"
          ? "Verification was cancelled. Return to your original browser to continue."
          : result.outcome === "expired"
            ? "Verification expired. Return to your original browser to try again."
            : result.outcome === "unavailable"
              ? "Verification status is unavailable. Return to your original browser to continue."
              : result.message ||
                "Verification was not approved. Return to your original browser to continue."
        : "Waiting for verification to finish.";
  return (
    <main className="container section narrow">
      <section className="panel form-stack" aria-labelledby="identity-complete-title">
        <span className="setup-modal-brand">
          <img className="foundry-wordmark" src="/media/foundry-wordmark.png" alt="Foundry" width="431" height="144" decoding="async" />
        </span>
        <h1 id="identity-complete-title">Identity Verification</h1>
        {!result && !error ? (
          <InlineLoader label="Checking Verification…" />
        ) : (
          !error && <p role="status">{message}</p>
        )}
        <ErrorBox error={error} variant="inline" />
        {error && receipt && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setError(undefined);
              setRetry(value => value + 1);
            }}
          >
            Check Again
          </button>
        )}
      </section>
    </main>
  );
}
