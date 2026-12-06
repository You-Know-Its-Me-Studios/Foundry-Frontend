import { useId, type CSSProperties } from "react";
import "./loaders.css";

export interface FoundryLoadingIconProps {
  /** Rendered width/height; px when a number. Default 64. */
  size?: number | string;
  /** Accessible label. Default "Loading". */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** Compact section and narrow-viewport loader: twin chasing luminous comet arcs around a pulsing core. */
export default function FoundryLoadingIcon({
  size = 64,
  label = "Loading",
  className,
  style
}: FoundryLoadingIconProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const arc1Id = `fli-${uid}-arc1`;
  const arc2Id = `fli-${uid}-arc2`;
  const coreId = `fli-${uid}-core`;
  const glowId = `fli-${uid}-glow`;

  return (
    <svg
      viewBox="0 0 80 80"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={className ? `foundry-comet-svg ${className}` : "foundry-comet-svg"}
      style={{ display: "inline-block", overflow: "visible", background: "transparent", ...style }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={arc1Id} gradientUnits="userSpaceOnUse" x1="40" y1="13" x2="67" y2="40">
          <stop offset="0%" className="foundry-loader-stop-1" stopOpacity="0" />
          <stop offset="100%" className="foundry-loader-stop-1" />
        </linearGradient>
        <linearGradient id={arc2Id} gradientUnits="userSpaceOnUse" x1="40" y1="67" x2="13" y2="40">
          <stop offset="0%" className="foundry-loader-stop-2" stopOpacity="0" />
          <stop offset="100%" className="foundry-loader-stop-2" />
        </linearGradient>
        <linearGradient id={coreId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" className="foundry-loader-stop-1" />
          <stop offset="100%" className="foundry-loader-stop-2" />
        </linearGradient>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>

      <circle
        className="foundry-ribbon-track"
        cx="40"
        cy="40"
        r="27"
        fill="none"
        strokeWidth="1.5"
      />
      <g className="foundry-comet-orbit">
        <path
          className="foundry-comet-glow"
          d="M40 13 A 27 27 0 0 1 67 40"
          fill="none"
          stroke={`url(#${arc1Id})`}
          strokeWidth="6.5"
          strokeLinecap="round"
          filter={`url(#${glowId})`}
        />
        <path
          className="foundry-comet-glow"
          d="M40 67 A 27 27 0 0 1 13 40"
          fill="none"
          stroke={`url(#${arc2Id})`}
          strokeWidth="6.5"
          strokeLinecap="round"
          filter={`url(#${glowId})`}
        />
        <path
          d="M40 13 A 27 27 0 0 1 67 40"
          fill="none"
          stroke={`url(#${arc1Id})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M40 67 A 27 27 0 0 1 13 40"
          fill="none"
          stroke={`url(#${arc2Id})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle className="foundry-comet-lead-1" cx="67" cy="40" r="3.1" />
        <circle className="foundry-comet-lead-2" cx="13" cy="40" r="3.1" />
      </g>
      <circle
        className="foundry-comet-core-halo"
        cx="40"
        cy="40"
        r="10.5"
        filter={`url(#${glowId})`}
      />
      <circle className="foundry-comet-core" cx="40" cy="40" r="5.5" fill={`url(#${coreId})`} />
    </svg>
  );
}
