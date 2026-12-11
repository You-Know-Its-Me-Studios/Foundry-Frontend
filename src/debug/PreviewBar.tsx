import { useEffect, useRef, useState } from "react";
import { hasActiveOverrides, summarizePreview, type PreviewSnapshot } from "./previewStore";
import "./debug.css";

const DEFAULT_BLOCKED_MESSAGE =
  "Blocked in Preview Mode (read-only). Reset to Real Account to make changes.";

export interface PreviewBarProps {
  snapshot: PreviewSnapshot;
  onEdit: () => void;
  onReset: () => void;
}

export function PreviewBar({ snapshot, onEdit, onReset }: PreviewBarProps) {
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const onBlocked = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      setBlockedMessage(detail?.message || DEFAULT_BLOCKED_MESSAGE);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setBlockedMessage(null), 5500);
    };
    window.addEventListener("foundry:preview-blocked", onBlocked);
    return () => {
      clearTimeout(timerRef.current);
      window.removeEventListener("foundry:preview-blocked", onBlocked);
    };
  }, []);

  const active = hasActiveOverrides(snapshot);
  if (!active && !blockedMessage) return null;

  const summary = summarizePreview(snapshot);

  return (
    <div className="dbg-bar-wrap">
      {blockedMessage && (
        <div className="dbg-blocked-toast" role="status" aria-live="polite">
          <span>{blockedMessage}</span>
          <button
            type="button"
            className="dbg-blocked-toast-close"
            onClick={() => setBlockedMessage(null)}
            aria-label="Dismiss blocked notice"
          >
            x
          </button>
        </div>
      )}
      {active && (
        <div className="dbg-bar" role="region" aria-label="Active Preview Mode">
          <span className="dbg-bar-dot" aria-hidden="true" />
          <span className="dbg-bar-label">Previewing as:</span>
          <span className="dbg-bar-summary" title={summary}>
            {summary}
          </span>
          <span className="dbg-bar-badge">Read-Only</span>
          <div className="dbg-bar-actions">
            <button type="button" className="dbg-bar-btn" onClick={onEdit}>
              Edit
            </button>
            <button
              type="button"
              className="dbg-bar-btn dbg-bar-btn-reset"
              onClick={onReset}
            >
              Reset to Real
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
