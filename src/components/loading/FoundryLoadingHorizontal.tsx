/**
 * FoundryLoadingHorizontal - Block Sequencer
 *
 * Indeterminate loader for full-page route transitions and studio screen loads.
 * Sixteen recessed pads in four bars of four with a Signal Yellow playhead and
 * vermilion downbeat lamp. Pure CSS motion lives in loaders.css.
 */
import type * as React from "react";
import { useFleetingBoil } from "../../app/fleetingBoil";
import "./loaders.css";

export type FoundryLoaderTheme = "light" | "dark";

export interface FoundryLoadingHorizontalProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "role"> {
  /** Status copy under the loader, e.g. "Loading Your Profile...". */
  label?: React.ReactNode;
  /** Maximum width in px (number) or CSS length string. Design range 240-360, holds to 220. Default 320. */
  width?: number | string;
  /** Pin a theme. Omit to inherit from the nearest [data-theme] ancestor. */
  theme?: FoundryLoaderTheme;
  /** Force the reduced-motion fallback. Also applies automatically under prefers-reduced-motion. */
  reducedMotion?: boolean;
  /** Tempo multiplier for the whole loop: 1 = 1.6s with 75ms steps; 1.25 is 25% slower. */
  tempo?: number;
  /** Hide label and status role when wrapped by an outer status container (e.g. PageLoader). */
  decorative?: boolean;
}

type LoaderStyle = React.CSSProperties & {
  "--fl-width"?: string;
  "--fl-tempo"?: number;
};

const PADS = Array.from({ length: 16 }, (_, i) => i);

export function FoundryLoadingHorizontal({
  label = "Loading...",
  width,
  theme,
  reducedMotion = false,
  tempo,
  decorative = false,
  className,
  style,
  ...rest
}: FoundryLoadingHorizontalProps) {
  useFleetingBoil(!reducedMotion);
  const vars: LoaderStyle = { ...style };
  if (width !== undefined) {
    vars["--fl-width"] = typeof width === "number" ? `${width}px` : width;
  }
  if (tempo !== undefined) vars["--fl-tempo"] = tempo;

  const a11y = decorative
    ? { "aria-hidden": true as const }
    : { role: "status" as const, "aria-live": "polite" as const };

  return (
    <div
      {...rest}
      {...a11y}
      className={className ? `foundry-sequencer ${className}` : "foundry-sequencer"}
      data-theme={theme}
      data-motion={reducedMotion ? "reduced" : undefined}
      style={vars}
    >
      <div className="foundry-sequencer__track" aria-hidden="true">
        <span className="foundry-sequencer__lamp" />
        <span className="foundry-sequencer__rule" />
        <span className="foundry-sequencer__pads">
          {PADS.map(i => (
            <span key={i} className="foundry-sequencer__pad" />
          ))}
        </span>
      </div>
      {!decorative && label !== null && label !== false && (
        <span className="foundry-sequencer__label">{label}</span>
      )}
    </div>
  );
}

export interface FoundryLoadingScreenProps extends FoundryLoadingHorizontalProps {
  /** Cover the viewport (position: fixed) instead of filling the page flow. */
  overlay?: boolean;
}

/** Full-canvas wrapper: centres the loader on the theme's canvas colour. */
export function FoundryLoadingScreen({
  overlay = false,
  theme,
  ...loaderProps
}: FoundryLoadingScreenProps) {
  return (
    <div
      className={
        overlay
          ? "foundry-sequencer-screen foundry-sequencer-screen--overlay"
          : "foundry-sequencer-screen"
      }
      data-theme={theme}
    >
      <FoundryLoadingHorizontal {...loaderProps} />
    </div>
  );
}

export default FoundryLoadingHorizontal;
