import { useEffect, useId, useState } from "react";
import { request } from "../services/api";
import { ErrorBox } from "../components/ui";

type OwnVisits = { excluded: boolean };

/**
 * "Don't count my visits on this browser". The API keeps a signed cookie for the signed-in account,
 * so this browser's visits to that account's own items stop counting, signed in or out. It is on
 * only when the cookie is present and belongs to this account.
 */
export function OwnVisitsSwitch() {
  const labelId = useId(),
    hintId = useId();
  const [excluded, setExcluded] = useState<boolean>(),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>();
  useEffect(() => {
    let alive = true;
    request<OwnVisits>("/analytics/own-visits").then(
      result => alive && setExcluded(result.excluded),
      cause => alive && setError(cause instanceof Error ? cause : new Error(String(cause)))
    );
    return () => {
      alive = false;
    };
  }, []);
  const change = async (next: boolean) => {
    setPending(true);
    setError(undefined);
    try {
      setExcluded((await request<OwnVisits>("/analytics/own-visits", "PUT", { excluded: next })).excluded);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)));
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="creator-own-visits">
      <div className="creator-own-visits-row">
        <span id={labelId}>Don't count my visits on this browser</span>
        <button
          type="button"
          role="switch"
          aria-checked={!!excluded}
          aria-labelledby={labelId}
          aria-describedby={hintId}
          className="creator-own-visits-switch"
          disabled={pending || excluded === undefined}
          onClick={() => void change(!excluded)}
        >
          <span />
        </button>
      </div>
      <p id={hintId}>
        Applies to this browser only. Your own visits to your items here won't be counted, even
        when you're signed out.
      </p>
      <ErrorBox error={error} />
    </div>
  );
}
