import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { request } from "../services/api";
import { InlineLoader } from "../components/loading/Loaders";

export function CreatorInvitation() {
  const [params] = useSearchParams();
  const { account } = useApp();
  const token = params.get("token") || "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState<{ promotion?: { endsAt: string } } | null>(null);
  const signInPath = `/sign-in?next=${encodeURIComponent(`/creators/invitation?token=${encodeURIComponent(token)}`)}`;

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
            Your invitation is accepted. Your creator access is active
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
            Sign in with the account whose email received this invitation, then return here to
            accept it.
          </p>
          <Link className="button" to={signInPath}>
            Sign In to Accept
          </Link>
        </>
      ) : !account.emailVerified ? (
        <p>Verify the email on this account before accepting the invitation.</p>
      ) : (
        <>
          <p>
            Accepting activates your Founding Creator access and starts your promotional period.
          </p>
          <button type="button" className="button" onClick={() => void accept()} disabled={busy}>
            {busy ? <InlineLoader label="Accepting…" /> : "Accept Invitation"}
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </PageFrame>
  );
}
