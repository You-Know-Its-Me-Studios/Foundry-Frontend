import { useSyncExternalStore } from "react";
import { connectionRecovery } from "../services/connection";
import "./connection-status.css";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}
const onlineSnapshot = () => navigator.onLine;

/** Connection recovery stays visible without replacing or locking the current page. */
export function ConnectionStatus() {
  const { status } = useSyncExternalStore(
    connectionRecovery.subscribe,
    connectionRecovery.getSnapshot
  );
  const online = useSyncExternalStore(subscribeOnline, onlineSnapshot);
  if (online && status === "idle") return null;
  return (
    <aside className="connection-status" role="status" aria-live="polite">
      <span>
        {!online
          ? "You’re offline. Reconnecting when your connection returns."
          : status === "recovering"
            ? "Connection interrupted. Reconnecting…"
            : "Foundry could not be reached."}
      </span>
      {online && status === "failed" && (
        <button
          className="button subtle small"
          type="button"
          onClick={() => connectionRecovery.retry()}
        >
          Retry connection
        </button>
      )}
    </aside>
  );
}
