import { hasActiveOverrides, summarizePreview, type PreviewSnapshot } from "./previewStore";
import "./debug.css";

export interface PreviewBarProps {
  snapshot: PreviewSnapshot;
  onEdit: () => void;
  onReset: () => void;
}

export function PreviewBar({ snapshot, onEdit, onReset }: PreviewBarProps) {
  const active = hasActiveOverrides(snapshot);
  if (!active) return null;

  const summary = summarizePreview(snapshot);

  return (
    <div className="dbg-bar-wrap">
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
    </div>
  );
}
