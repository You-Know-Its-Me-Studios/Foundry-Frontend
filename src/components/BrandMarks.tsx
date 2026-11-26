import type { CSSProperties } from "react";
import "./BrandMarks.css";

type MarkProps = {
  size?: number;
  /** Read by assistive technology; without it the mark is decorative. */
  label?: string;
  /** Shown on hover. */
  title?: string;
  className?: string;
};

function markAttributes({ size = 20, label, title, className }: MarkProps, base: string) {
  return {
    className: `brand-mark ${base}${className ? ` ${className}` : ""}`,
    style: { "--brand-mark-size": `${size}px` } as CSSProperties,
    title,
    ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const })
  };
}

/** Package X-Ray: the scanned-package mark in brushed silver, with a white sheen that sweeps across
 * it every few seconds and on hover; under reduced motion the sheen rests across it instead. Size
 * it to the icons beside it. */
export function PackageXRayMark(props: MarkProps) {
  return <span {...markAttributes(props, "package-xray-mark")} />;
}

/** Proofline: approved green once earned, muted while milestones remain. */
export function ProoflineMark({ earned, ...props }: MarkProps & { earned: boolean }) {
  return <span {...markAttributes(props, "proofline-mark")} data-earned={earned ? "true" : "false"} />;
}

export const PROOFLINE_APPROVED_LABEL =
  "Proofline Approved: Verified identity, shipped work, real user traction, and good standing";
