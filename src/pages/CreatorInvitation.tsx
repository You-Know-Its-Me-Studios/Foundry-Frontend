import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { authenticationPath } from "../domain/application";
import { request } from "../services/api";

export function CreatorInvitation() {
  const [params] = useSearchParams();
  const { account } = useApp();
  const token = params.get("token") || "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState<{ promotion?: { endsAt: string } } | null>(null);
  // Sign-up and sign-in both return here, through email verification and account setup.
  const invitation = `/creators/invitation?token=${encodeURIComponent(token)}`;

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const result = await request<{ promotion?: { endsAt: string } }>(
        "/creator-program/invitations/accept",
        "POST",
        { token }
      );
      setAccepted(result);
      // Drop the single-use token from the address bar after successful acceptance.
      window.history.replaceState(window.history.state, "", "/creators/invitation");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The invitation could not be accepted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageFrame className="seller-start">
      <h1>Founding Creators Invitation</h1>
      {accepted ? (
        <div role="status">
          <p>
            Your invitation is accepted. Your Pro membership is active
            {accepted.promotion?.endsAt
              ? ` through ${new Date(accepted.promotion.endsAt).toLocaleDateString()}`
              : ""}
            .
          </p>
          <Link className="button" to="/marketplace/sell">
            Go to Start Selling
          </Link>
        </div>
      ) : !token ? (
        <p>This invitation link is missing its token. Ask the Foundry team for a new invitation.</p>
      ) : !account ? (
        <>
          <p>
            This invitation belongs to the email address it was sent to. Create your Foundry account
            with that address, or sign in if you already have one. You come back here to accept.
          </p>
          <div className="actions">
            <Link className="button" to={authenticationPath("/register", "foundry", invitation)}>
              Create Your Account
            </Link>
            <Link
              className="button subtle"
              to={authenticationPath("/sign-in", "foundry", invitation)}
            >
              Sign In to Accept
            </Link>
          </div>
        </>
      ) : !account.emailVerified ? (
        <p>Verify the email on this account before accepting the invitation.</p>
      ) : (
        <>
          <p>
            Accepting starts your Founding Creator promotion: a full Pro membership with no payment.
            You are signed in as <strong>{account.email}</strong>.
          </p>
          <button type="button" className="button" onClick={() => void accept()} disabled={busy}>
            {busy ? "Accepting…" : "Accept Invitation"}
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </PageFrame>
  );
}
