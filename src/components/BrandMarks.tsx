import "./BrandMarks.css";

/* The two trust marks, drawn to the brand reference board ("Trust marks"). They render the same on
 * every surface; only the Proofline green swaps to its dark value on dark grounds. Each placement
 * uses the largest size that fits its space. */

type BadgeProps = {
  /** Read by assistive technology. Defaults to the mark's name. */
  label?: string;
  /** Shown on hover. */
  title?: string;
  className?: string;
};

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** Hero: dark disc, the scanned box with its dashed green scan line. */
function XRayHeroIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#EEF1F3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
      <path d="M3 8l9 5 9-5" />
      <path d="M12 13v8" />
      <path d="M2 12h20" stroke="#9AD4AE" strokeDasharray="2 2" />
    </svg>
  );
}

/** Pill and round sizes: the box cut by the scan line. */
function XRayIcon({ size, stroke }: { size: number; stroke: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#2A2F35" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
      <path d="M2 12h20" />
    </svg>
  );
}

export type PackageXRaySize = "hero" | "large" | "small" | "icon";

/** Package X-Ray: brushed silver with a sheen that sweeps every 3.6s (still under reduced
 * motion). The hero carries the inspected file's SHA-256; the pills read "Package X-Ray" and
 * "X-Ray"; the round badge is the icon alone. */
export function PackageXRayBadge({ size, sha256, label = "Package X-Ray inspected", title, className }: BadgeProps & { size: PackageXRaySize; sha256?: string }) {
  const tip = title ?? (sha256 ? `Package X-Ray: scanned, SHA-256 ${sha256}` : label);
  if (size === "hero")
    return (
      <span className={classes("xray-badge xray-sheen xray-hero", className)} title={tip}>
        <span className="xray-hero-disc">
          <XRayHeroIcon />
        </span>
        <span className="xray-hero-copy">
          <span className="xray-hero-name">Package X-Ray</span>
          <span className="xray-hero-meta">scanned{sha256 ? ` · sha256:${sha256.slice(0, 16)}…` : ""}</span>
        </span>
      </span>
    );
  if (size === "icon")
    return (
      <span className={classes("xray-badge xray-sheen xray-round", className)} role="img" aria-label={label} title={tip}>
        <XRayIcon size={16} stroke={2.2} />
      </span>
    );
  const large = size === "large";
  return (
    <span className={classes("xray-badge xray-sheen", large ? "xray-large" : "xray-small", className)} title={tip}>
      <XRayIcon size={large ? 20 : 15} stroke={large ? 2 : 2.2} />
      {large ? "Package X-Ray" : <><span aria-hidden="true">X-Ray</span><span className="sr-only">{label}</span></>}
    </span>
  );
}

function SealIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2.5l2.4 1.8 3 .1.9 2.9 2.4 1.8-.9 2.9.9 2.9-2.4 1.8-.9 2.9-3 .1L12 21.5l-2.4-1.8-3-.1-.9-2.9-2.4-1.8.9-2.9-.9-2.9 2.4-1.8.9-2.9 3-.1z" />
      <path d="M8.2 12.2l2.5 2.5 5-5" />
    </svg>
  );
}

export type ProoflineSize = "hero" | "small" | "icon";

export const PROOFLINE_APPROVED_LABEL =
  "Proofline Approved: Verified identity, shipped work, real user traction, and good standing";

/** Proofline Approved: forest green (#9AD4AE with dark ink on dark grounds). The hero lists what
 * it certifies; the pill reads "Approved"; the icon is the seal alone, for the tightest rows and,
 * in grey, for progress not yet earned. */
export function ProoflineBadge({ size, earned = true, label = PROOFLINE_APPROVED_LABEL, title, className, iconSize = 18 }: BadgeProps & { size: ProoflineSize; earned?: boolean; iconSize?: number }) {
  if (size === "hero")
    return (
      <span className={classes("proofline-badge proofline-hero", className)} title={title ?? label}>
        <span className="proofline-hero-disc">
          <SealIcon size={30} />
        </span>
        <span className="proofline-hero-copy">
          <span className="proofline-hero-name">Proofline Approved</span>
          <span className="proofline-hero-meta">Identity · Shipped · Traction · Standing</span>
        </span>
      </span>
    );
  if (size === "small")
    return (
      <span className={classes("proofline-badge proofline-small", className)} title={title ?? label}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <span aria-hidden="true">Approved</span>
        <span className="sr-only">{label}</span>
      </span>
    );
  return (
    <span
      className={classes("proofline-seal", className)}
      data-earned={earned ? "true" : "false"}
      title={title ?? (earned ? label : undefined)}
      {...(earned ? { role: "img", "aria-label": label } : { "aria-hidden": true as const })}
    >
      <SealIcon size={iconSize} />
    </span>
  );
}
