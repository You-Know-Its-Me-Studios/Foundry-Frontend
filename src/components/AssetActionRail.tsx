import type { ReactNode } from "react";
import "./AssetActionRail.css";

export type AssetSummaryRow = {
  label: string;
  value: ReactNode;
  mono?: boolean;
};

export interface AssetEditorShellProps {
  children: ReactNode;
  rail: ReactNode;
  className?: string;
}

/** Two-column asset management layout: scrolling main content left, sticky condensed action rail right. */
export function AssetEditorShell({ children, rail, className }: AssetEditorShellProps) {
  return (
    <div className={className ? `asset-rail-layout ${className}` : "asset-rail-layout"}>
      <div className="asset-rail-main">{children}</div>
      <div className="asset-rail-aside">{rail}</div>
    </div>
  );
}

export interface AssetActionRailProps {
  eyebrow: string;
  status?: ReactNode;
  statusNote?: ReactNode;
  summary: AssetSummaryRow[];
  readiness?: ReactNode;
  actions: ReactNode;
  footerActions?: ReactNode;
  below?: ReactNode;
  ariaLabel?: string;
}

/** Condensed sticky right-hand summary and single-source CTA card shared across all asset managers. */
export function AssetActionRail({
  eyebrow,
  status,
  statusNote,
  summary,
  readiness,
  actions,
  footerActions,
  below,
  ariaLabel = "Asset summary and actions"
}: AssetActionRailProps) {
  return (
    <aside className="asset-rail-stack" aria-label={ariaLabel}>
      <section className="asset-rail-card">
        <header className="asset-rail-head">
          <span className="asset-rail-eyebrow">{eyebrow}</span>
          {status ? <div className="asset-rail-status">{status}</div> : null}
        </header>

        {statusNote ? <div className="asset-rail-note">{statusNote}</div> : null}

        {summary.length > 0 && (
          <dl className="asset-rail-summary">
            {summary.map(row => (
              <div className="asset-rail-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd className={row.mono ? "asset-rail-mono" : undefined}>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {readiness ? <div className="asset-rail-readiness">{readiness}</div> : null}

        <div className="asset-rail-actions">{actions}</div>

        {footerActions ? <div className="asset-rail-footer">{footerActions}</div> : null}
      </section>

      {below ? <div className="asset-rail-below">{below}</div> : null}
    </aside>
  );
}
