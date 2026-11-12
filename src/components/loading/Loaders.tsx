import FoundryLoadingHorizontal from "./FoundryLoadingHorizontal";
import FoundryLoadingIcon from "./FoundryLoadingIcon";
import "./loaders.css";

/* Loading states built on the two Foundry loaders. None of these draw a
 * background, border or shadow: the animation sits on the surrounding surface.
 *
 * `label` is what assistive technology announces. It is rendered as text (visible
 * for inline use, visually hidden otherwise) inside the status region, which live
 * regions announce more reliably than an image's name, so the artwork itself is
 * hidden from the accessibility tree. */

type WideProps = {
  label: string;
  /** Width of the horizontal loader. */
  width?: string;
  /** Icon size used instead when the space is narrower than the horizontal loader allows. */
  narrowSize?: number;
  className?: string;
};

function Wide({ label, width, narrowSize, className }: Required<Omit<WideProps, "className">> & { className: string }) {
  // Both variants are rendered; a container query shows exactly one, so the
  // horizontal loader is never squeezed below its readable width.
  return (
    <div className={className} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <span className="foundry-loader-wide" aria-hidden="true"><FoundryLoadingHorizontal width={width} style={{ width }} label={label} /></span>
      <span className="foundry-loader-narrow" aria-hidden="true"><FoundryLoadingIcon size={narrowSize} label={label} /></span>
    </div>
  );
}

/** A whole page or route is loading. */
export function PageLoader({ label, width = "max(320px, min(640px, 90%))", narrowSize = 96, className = "" }: WideProps) {
  return <Wide label={label} width={width} narrowSize={narrowSize} className={`foundry-loader foundry-loader-page ${className}`.trim()} />;
}

/** A panel, card, modal body or other major section is loading. */
export function SectionLoader({ label, width = "min(440px, 100%)", narrowSize = 64, className = "" }: WideProps) {
  return <Wide label={label} width={width} narrowSize={narrowSize} className={`foundry-loader foundry-loader-section ${className}`.trim()} />;
}

/** A small block (sidebar group, list, small card) that is too narrow for the horizontal loader. */
export function BlockLoader({ label, size = 56, className = "" }: { label: string; size?: number; className?: string }) {
  return (
    <div className={`foundry-loader-block ${className}`.trim()} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true"><FoundryLoadingIcon size={size} label={label} /></span>
    </div>
  );
}

/** The icon on its own, for spots that already provide their own text or status
 * region (for example an image placeholder). Hidden from assistive technology. */
export function LoadingIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return <span className={`foundry-loader-glyph ${className}`.trim()} aria-hidden="true"><FoundryLoadingIcon size={size} label="" /></span>;
}

/** Inline with text or inside a button. `text` keeps the label visible beside the
 * icon; without it the label is visually hidden but still announced. */
export function InlineLoader({ label, size = 20, text = true, status = false, className = "" }: { label: string; size?: number; text?: boolean; status?: boolean; className?: string }) {
  return (
    <span className={`foundry-loader-inline ${className}`.trim()} role={status ? "status" : undefined}>
      <LoadingIcon size={size} />
      <span className={text ? undefined : "sr-only"}>{label}</span>
    </span>
  );
}
