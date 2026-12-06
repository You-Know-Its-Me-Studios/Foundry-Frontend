import { useId, type CSSProperties } from "react";
import "./loaders.css";

export interface FoundryLoadingHorizontalProps {
  /** Displayed width; px when a number. Default 380. */
  width?: number | string;
  /** Accessible description. Default "Loading". */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** Wide full-page aurora Light Ribbon loader. Accent stops follow the active surface and theme. */
export default function FoundryLoadingHorizontal({
  width = 380,
  label = "Loading",
  className,
  style
}: FoundryLoadingHorizontalProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gradId = `flh-${uid}-grad`;
  const trailGradId = `flh-${uid}-trail`;
  const glowId = `flh-${uid}-glow`;

  return (
    <svg
      viewBox="0 0 360 110"
      width={width}
      role="img"
      aria-label={label}
      className={className ? `foundry-ribbon-svg ${className}` : "foundry-ribbon-svg"}
      style={{
        display: "block",
        height: "auto",
        maxWidth: "100%",
        overflow: "visible",
        background: "transparent",
        ...style
      }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1="12"
          y1="55"
          x2="348"
          y2="55"
        >
          <stop offset="0%" className="foundry-loader-stop-1" stopOpacity="0" />
          <stop offset="28%" className="foundry-loader-stop-1" />
          <stop offset="68%" className="foundry-loader-stop-2" />
          <stop offset="100%" className="foundry-loader-stop-3" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={trailGradId}
          gradientUnits="userSpaceOnUse"
          x1="12"
          y1="62"
          x2="348"
          y2="62"
        >
          <stop offset="0%" className="foundry-loader-stop-2" stopOpacity="0" />
          <stop offset="35%" className="foundry-loader-stop-2" stopOpacity="0.82" />
          <stop offset="72%" className="foundry-loader-stop-3" stopOpacity="0.72" />
          <stop offset="100%" className="foundry-loader-stop-3" stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-15%" y="-80%" width="130%" height="260%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      <path
        className="foundry-ribbon-track"
        d="M12 64 C 84 26, 146 92, 214 48 C 266 15, 308 66, 348 44"
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        className="foundry-ribbon-glow"
        d="M12 64 C 84 26, 146 92, 214 48 C 266 15, 308 66, 348 44"
        pathLength={320}
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="10"
        strokeLinecap="round"
        filter={`url(#${glowId})`}
      />
      <path
        className="foundry-ribbon-beam"
        d="M12 64 C 84 26, 146 92, 214 48 C 266 15, 308 66, 348 44"
        pathLength={320}
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        className="foundry-ribbon-trail"
        d="M12 72 C 92 42, 154 98, 226 56 C 276 26, 314 72, 348 54"
        pathLength={320}
        fill="none"
        stroke={`url(#${trailGradId})`}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
