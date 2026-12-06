import { useId } from "react";
import "./brand.css";

function AlloyEmblemPaths({ uid }: { uid: string }) {
  const accentId = `alloy-accent-${uid}`;
  const steelId = `alloy-steel-${uid}`;
  return (
    <>
      <defs>
        <linearGradient id={accentId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop className="alloy-accent-stop-1" offset="0%" />
          <stop className="alloy-accent-stop-2" offset="58%" />
          <stop className="alloy-accent-stop-3" offset="100%" />
        </linearGradient>
        <linearGradient id={steelId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop className="alloy-steel-stop-1" offset="0%" />
          <stop className="alloy-steel-stop-2" offset="100%" />
        </linearGradient>
      </defs>
      <g>
        <path
          className="alloy-brand-accent"
          fill={`url(#${accentId})`}
          d="M62.84 4.00L27.35 4.00L3.10 46.00L27.35 88.00L75.85 88.00L100.10 46.00L82.62 15.73L74.66 29.53L84.16 46.00L67.88 74.20L35.32 74.20L19.04 46.00L35.32 17.80L54.87 17.80Z"
        />
        <path
          className="alloy-brand-steel"
          fill={`url(#${steelId})`}
          d="M81.16 88.00L116.65 88.00L140.90 46.00L116.65 4.00L68.15 4.00L43.90 46.00L61.38 76.27L69.34 62.47L59.84 46.00L76.12 17.80L108.68 17.80L124.96 46.00L108.68 74.20L89.13 74.20Z"
        />
      </g>
    </>
  );
}

function AlloyLetterPaths() {
  return (
    <g className="alloy-brand-letters" fillRule="evenodd">
      <path d="M179.00 15.00L190.00 15.00L206.00 77.00L194.80 77.00L191.30 63.00L177.70 63.00L174.20 77.00L163.00 77.00ZM184.50 29.00L179.80 53.00L189.20 53.00Z" />
      <path d="M214.00 15.00L224.60 15.00L224.60 66.80L247.50 66.80L247.50 77.00L214.00 77.00Z" />
      <path d="M257.50 15.00L268.10 15.00L268.10 66.80L291.00 66.80L291.00 77.00L257.50 77.00Z" />
      <path d="M316.50 14.20H325.50A16.00 16.00 0 0 1 341.50 30.20V61.80A16.00 16.00 0 0 1 325.50 77.80H316.50A16.00 16.00 0 0 1 300.50 61.80V30.20A16.00 16.00 0 0 1 316.50 14.20ZM317.30 24.20A6.20 6.20 0 0 0 311.10 30.40V61.60A6.20 6.20 0 0 0 317.30 67.80H324.70A6.20 6.20 0 0 0 330.90 61.60V30.40A6.20 6.20 0 0 0 324.70 24.20Z" />
      <path d="M349.00 15.00L360.60 15.00L370.50 39.00L380.40 15.00L392.00 15.00L375.80 50.00L375.80 77.00L365.20 77.00L365.20 50.00Z" />
    </g>
  );
}

/** Standalone Alloy emblem: Luminous Glass cyan-teal and frosted-chrome interlocking hexagonal bond. */
export function AlloyMark({
  className = "",
  decorative = true
}: {
  className?: string;
  decorative?: boolean;
}) {
  const uid = useId();
  return (
    <svg
      className={className ? `alloy-brand-mark ${className}` : "alloy-brand-mark"}
      viewBox="0 0 144 92"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Alloy"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <AlloyEmblemPaths uid={uid} />
    </svg>
  );
}

/** Full Alloy horizontal lockup: Luminous Glass hexagonal bond emblem + geometric ALLOY wordmark. */
export function AlloyWordmark({
  className = "",
  decorative = false
}: {
  className?: string;
  decorative?: boolean;
}) {
  const uid = useId();
  return (
    <svg
      className={className ? `alloy-brand-wordmark ${className}` : "alloy-brand-wordmark"}
      viewBox="0 0 396 92"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Alloy"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <AlloyEmblemPaths uid={uid} />
      <AlloyLetterPaths />
    </svg>
  );
}

/** Alloy geometric ALLOY lettering alone, for layouts where the emblem and name collapse separately. */
export function AlloyWordmarkText({
  className = "",
  decorative = true
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <svg
      className={className ? `alloy-brand-wordmark-text ${className}` : "alloy-brand-wordmark-text"}
      viewBox="161 13 233 66"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Alloy"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <AlloyLetterPaths />
    </svg>
  );
}
