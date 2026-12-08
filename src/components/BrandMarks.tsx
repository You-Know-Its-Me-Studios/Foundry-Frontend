import type { CSSProperties } from "react";
import packageXRayIcon from "../assets/icons/package-xray.svg";
import "./BrandMarks.css";

type BadgeProps = {
  /** Read by assistive technology. Defaults to the mark's name; pass "" when decorative. */
  label?: string;
  /** Shown on hover. */
  title?: string;
  className?: string;
  /** Pixel width and height for the mark artwork. */
  iconSize?: number;
};

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

function iconStyle(size: number): CSSProperties {
  return { "--brand-mark-size": `${size}px` } as CSSProperties;
}

export type PackageXRaySize = "hero" | "large" | "small" | "icon";

/** Package X-Ray custom mark:
 * - hero: custom icon alongside "Package X-Ray" and optional SHA-256 readout for inspection headers
 * - large: custom icon beside "Package X-Ray" text (product details, banners, triggers)
 * - small / icon: compact custom icon alone with tooltip and accessible label (cards, embeds, rails) */
export function PackageXRayBadge({
  size,
  sha256,
  label = "Package X-Ray inspected",
  title,
  className,
  iconSize
}: BadgeProps & { size: PackageXRaySize; sha256?: string }) {
  const tip = title ?? (sha256 ? `Package X-Ray: scanned, SHA-256 ${sha256}` : label || undefined);
  if (size === "hero") {
    const px = iconSize ?? 28;
    return (
      <span className={classes("xray-badge xray-hero", className)} title={tip}>
        <img
          className="xray-icon"
          src={packageXRayIcon}
          alt=""
          width={px}
          height={px}
          style={iconStyle(px)}
          aria-hidden="true"
        />
        <span className="xray-hero-copy">
          <span className="xray-hero-name">Package X-Ray</span>
          {sha256 && <span className="xray-hero-meta">{`sha256:${sha256.slice(0, 16)}…`}</span>}
        </span>
      </span>
    );
  }
  if (size === "large") {
    const px = iconSize ?? 20;
    return (
      <span className={classes("xray-badge xray-large", className)} title={tip}>
        <img
          className="xray-icon"
          src={packageXRayIcon}
          alt=""
          width={px}
          height={px}
          style={iconStyle(px)}
          aria-hidden="true"
        />
        <span className="xray-label">Package X-Ray</span>
      </span>
    );
  }
  const px = iconSize ?? (size === "small" ? 18 : 20);
  const announced = Boolean(label);
  return (
    <span
      className={classes("xray-badge", size === "small" ? "xray-small" : "xray-mark-icon", className)}
      title={tip}
      {...(announced ? { role: "img", "aria-label": label } : { "aria-hidden": true as const })}
    >
      <img
        className="xray-icon"
        src={packageXRayIcon}
        alt=""
        width={px}
        height={px}
        style={iconStyle(px)}
        aria-hidden="true"
      />
    </span>
  );
}

export type ProoflineSize = "hero" | "small" | "icon";

export const PROOFLINE_APPROVED_LABEL =
  "Proofline Approved: Verified identity, shipped work, real user traction, and good standing";

/** Proofline Approved custom scalloped seal with 3-node connected-dot checkmark:
 * - hero: custom seal alongside subtle "Proofline Approved" text (trust headers, X-Ray publisher)
 * - small / icon: compact custom seal alone beside usernames (muted grey while milestones remain) */
export function ProoflineBadge({
  size,
  earned = true,
  label = PROOFLINE_APPROVED_LABEL,
  title,
  className,
  iconSize
}: BadgeProps & { size: ProoflineSize; earned?: boolean }) {
  if (size === "hero") {
    const px = iconSize ?? 20;
    return (
      <span
        className={classes("proofline-mark proofline-mark-hero", className)}
        data-earned={earned ? "true" : "false"}
        title={title ?? (label || undefined)}
      >
        <span className="proofline-icon" style={iconStyle(px)} aria-hidden="true" />
        <span className="proofline-label">Proofline Approved</span>
      </span>
    );
  }
  const px = iconSize ?? (size === "small" ? 16 : 18);
  const announced = earned && Boolean(label);
  return (
    <span
      className={classes("proofline-mark proofline-mark-icon", className)}
      data-earned={earned ? "true" : "false"}
      title={title ?? (announced ? label : undefined)}
      {...(announced ? { role: "img", "aria-label": label } : { "aria-hidden": true as const })}
    >
      <span className="proofline-icon" style={iconStyle(px)} aria-hidden="true" />
    </span>
  );
}
