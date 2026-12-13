import { FoundryMark } from "../components/FoundryBrand";
import "./brand.css";

/** Standalone Alloy emblem: uses Foundry's unified split-blade F mark. */
export function AlloyMark({
  className = "",
  decorative = true
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <FoundryMark
      className={className ? `alloy-brand-mark ${className}` : "alloy-brand-mark"}
      decorative={decorative}
    />
  );
}

/** Full Alloy horizontal lockup: unified Foundry split-blade F + condensed Alloy wordmark. */
export function AlloyWordmark({
  className = "",
  decorative = false
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <span
      className={className ? `alloy-brand-wordmark ${className}` : "alloy-brand-wordmark"}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Alloy on Foundry"}
      aria-hidden={decorative ? true : undefined}
    >
      <FoundryMark className="alloy-brand-wordmark-icon" decorative />
      <span className="alloy-brand-wordmark-label">Alloy</span>
    </span>
  );
}

/** Alloy condensed lettering alone, for layouts where the mark and name collapse separately. */
export function AlloyWordmarkText({
  className = "",
  decorative = true
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <span
      className={className ? `alloy-brand-wordmark-text ${className}` : "alloy-brand-wordmark-text"}
      aria-hidden={decorative ? true : undefined}
    >
      Alloy
    </span>
  );
}
