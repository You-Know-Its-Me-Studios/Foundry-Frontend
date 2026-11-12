import { useState } from "react";
import { X } from "@phosphor-icons/react";
import { usePlatformState } from "./state";
import "./platform.css";

const DISMISS_KEY = "foundry.maintenance.dismissed";

function dismissedMessage(): string | null {
  try {
    return sessionStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

/** Operator maintenance banner. Dismissal lasts for this browser session and
 * only for the exact message shown; a changed message appears again. */
export function MaintenanceNotice() {
  const state = usePlatformState();
  const [dismissed, setDismissed] = useState<string | null>(dismissedMessage);
  const maintenance = state?.maintenance;
  const message = maintenance?.message.trim();
  if (!maintenance?.active || !message) return null;
  const signature = `${maintenance.level}:${message}`;
  // Critical notices stay visible until the operator clears them.
  if (maintenance.level !== "critical" && dismissed === signature) return null;
  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, signature);
    } catch {
      /* storage unavailable */
    }
    setDismissed(signature);
  };
  return (
    <div
      className={`maintenance-notice maintenance-notice-${maintenance.level}`}
      role={maintenance.level === "info" ? "status" : "alert"}
    >
      <p>{message}</p>
      {maintenance.level !== "critical" && (
        <button
          type="button"
          className="maintenance-notice-dismiss"
          onClick={dismiss}
          aria-label="Dismiss notice"
        >
          <X aria-hidden="true" size={16} />
        </button>
      )}
    </div>
  );
}
