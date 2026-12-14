/**
 * FoundryLoadingIcon - Module shuffle
 * Three studio modules shuffle counter-clockwise through a 2x2 rack, one slide at a time.
 */
import type * as React from "react";
import { useFleetingBoil } from "../../app/fleetingBoil";
import "./loaders.css";

export type FoundryLoadingIconTone = "light" | "dark";

export interface FoundryLoadingIconProps
  extends Omit<React.SVGProps<SVGSVGElement>, "children" | "ref"> {
  /** Rendered width and height; px when a number. Tuned for 16, 24, 40, 48 and 56. Default 48. */
  size?: number | string;
  /** Optional colour override. Omit to follow the active [data-theme] on the page. */
  tone?: FoundryLoadingIconTone;
  /** Accessible name when the icon stands alone. Default "Loading". */
  label?: string;
  /** Hide from assistive tech when a visible status label sits beside the icon. */
  decorative?: boolean;
  /** Force the reduced-motion pose: modules seated, the yellow one breathing. */
  still?: boolean;
}

const SLOTS: ReadonlyArray<readonly [number, number]> = [
  [3, 3],
  [27, 3],
  [27, 27],
  [3, 27]
];

function isCompactSize(size: number | string): boolean {
  if (typeof size === "number") return size <= 24;
  const parsed = Number.parseFloat(size);
  return Number.isFinite(parsed) && parsed <= 24;
}

export function FoundryLoadingIcon({
  size = 48,
  tone,
  label = "Loading",
  decorative = false,
  still = false,
  className,
  ...rest
}: FoundryLoadingIconProps) {
  useFleetingBoil(!still);
  const classes = [
    "foundry-loading-icon",
    tone && `foundry-loading-icon--${tone}`,
    isCompactSize(size) && "foundry-loading-icon--compact",
    still && "foundry-loading-icon--still",
    className
  ]
    .filter(Boolean)
    .join(" ");

  const a11y = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label };

  return (
    <svg
      className={classes}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y}
      {...rest}
    >
      {SLOTS.map(([x, y]) => (
        <rect key={`${x}-${y}`} className="fli-socket" x={x} y={y} width={18} height={18} />
      ))}
      {/* Each module is drawn in the top-left slot. Its transform attribute holds the
          reduced-motion seated pose; the CSS animation takes over while it runs. */}
      <g className="fli-tile fli-tile--frame" transform="translate(24 24)">
        <rect className="fli-frame" x={3} y={3} width={18} height={18} />
        <circle className="fli-jack fli-jack--frame" cx={12} cy={12} r={3.5} />
      </g>
      <g className="fli-tile fli-tile--solid" transform="translate(24 0)">
        <rect className="fli-solid" x={3} y={3} width={18} height={18} />
        <circle className="fli-jack fli-jack--solid" cx={12} cy={12} r={3.5} />
      </g>
      <g className="fli-tile fli-tile--accent">
        <rect className="fli-accent" x={3} y={3} width={18} height={18} />
        <circle className="fli-jack fli-jack--accent" cx={12} cy={12} r={3.5} />
      </g>
    </svg>
  );
}

export default FoundryLoadingIcon;
