import { lazy, Suspense, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { authenticationPath } from "../domain/application";
import { contentRatingLabel, type ContentRatingView } from "../domain/content-rating";

const AccountIdentity = lazy(() => import("./AccountIdentity").then(module => ({ default: module.AccountIdentity })));

const ACTIONS = { play: "play", download: "download", buy: "get" } as const;

/** In place of the play, download or buy controls of something rated Adult (18+), for anyone
 * without a verified adult identity. Verification runs right here, without leaving the page. */
export function IdentityGate({
  rating,
  action,
  onSignIn,
  className = "identity-gate"
}: {
  rating: ContentRatingView;
  action: keyof typeof ACTIONS;
  /** Where signing in happens; Foundry's sign-in page when not given. */
  onSignIn?: () => void;
  className?: string;
}) {
  const { account } = useApp(),
    location = useLocation(),
    [verifying, setVerifying] = useState(false);
  const label = contentRatingLabel(rating.rating);
  return (
    <section className={className} aria-labelledby="identity-gate-title">
      <h3 id="identity-gate-title">Rated {label}</h3>
      <p>
        {account
          ? `Verify your identity to ${ACTIONS[action]} anything rated ${label}. You only do this once.`
          : `Sign in and verify your identity to ${ACTIONS[action]} anything rated ${label}.`}
      </p>
      {!account ? (
        onSignIn ? (
          <button type="button" className="button" onClick={onSignIn}>
            Sign In
          </button>
        ) : (
          <Link className="button" to={authenticationPath("/sign-in", "foundry", location.pathname + location.search)}>
            Sign In
          </Link>
        )
      ) : verifying ? (
        <Suspense fallback={<p className="small muted">Loading verification…</p>}>
          <AccountIdentity />
        </Suspense>
      ) : (
        <button type="button" className="button" onClick={() => setVerifying(true)}>
          Verify My Identity
        </button>
      )}
    </section>
  );
}
