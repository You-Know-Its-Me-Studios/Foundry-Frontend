import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { useLineBoil } from "../../app/lineBoil";
import FoundryLoadingHorizontal from "./FoundryLoadingHorizontal";
import FoundryLoadingIcon from "./FoundryLoadingIcon";
import "./loaders.css";

/* ------------------------------------------------------------------ */
/* One loader per page                                                 */
/*                                                                     */
/* A PageLoadingScope wraps a route. Only essential PageLoaders hold   */
/* its initial reveal. Section and inline loaders never hold up the   */
/* page; they draw in place after the essential content is ready.      */
/* The covered content stays mounted so its requests can run. Once the */
/* page is revealed, later loads (a tab, a modal, more results) use    */
/* their own loaders so visible content is never blanked.              */
/* ------------------------------------------------------------------ */

type Scope = { active: boolean; register: (label: string) => () => void };
const LoadingScopeContext = createContext<Scope | null>(null);

/** Never hold a page longer than this for a slow route; any loader still
 * running after it shows in place. */
const MAX_HOLD_MS = 8000;

/** True while an enclosing page scope is covering this spot with its loader;
 * only essential route loaders count toward the page's initial reveal. */
function useCoveredByPageScope(label: string, essential = false) {
  const scope = useContext(LoadingScopeContext);
  const covered = !!scope?.active;
  useLayoutEffect(
    () => (covered && essential && scope ? scope.register(label) : undefined),
    [covered, essential, scope, label]
  );
  return covered;
}

/** `resetKey` (the route) starts a new first load when it changes. It is not a
 * React key, so a router transition can keep the current page on screen until
 * the next one is ready. */
export function PageLoadingScope({
  label = "Loading page…",
  resetKey,
  children
}: {
  label?: string;
  resetKey?: string;
  children: ReactNode;
}) {
  const pending = useRef<string[]>([]);
  const [tick, setTick] = useState(0);
  const [phase, setPhase] = useState<"checking" | "loading" | "ready">("checking");
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    // A new route committed: render once as covered so its loaders report in.
    setSeenKey(resetKey);
    setPhase("checking");
  }
  const scope = useMemo<Scope>(
    () => ({
      active: phase !== "ready",
      register: name => {
        const entry = name;
        pending.current = [...pending.current, entry];
        setTick(n => n + 1);
        return () => {
          const at = pending.current.indexOf(entry);
          pending.current = pending.current.filter((_, i) => i !== at);
          setTick(n => n + 1);
        };
      }
    }),
    [phase]
  );
  // Children's layout effects (their registrations and releases) run before
  // this one, so the page is revealed in the same commit its last loader
  // finishes, and a page with nothing loading never shows the loader at all.
  useLayoutEffect(() => {
    if (phase === "ready") return;
    if (pending.current.length === 0) setPhase("ready");
    else if (phase === "checking") setPhase("loading");
  }, [phase, tick]);
  useEffect(() => {
    if (phase !== "loading") return;
    const cap = setTimeout(() => setPhase("ready"), MAX_HOLD_MS);
    return () => clearTimeout(cap);
  }, [phase]);
  const covering = phase !== "ready";
  // While a page is covered, the footer is hidden (see loaders.css) so it is not
  // drawn under the loader and then pushed down when the page appears.
  useLayoutEffect(() => {
    if (!covering) return;
    const root = document.documentElement;
    root.dataset.pageLoading = String(Number(root.dataset.pageLoading || 0) + 1);
    return () => {
      const remaining = Number(root.dataset.pageLoading || 1) - 1;
      if (remaining > 0) root.dataset.pageLoading = String(remaining);
      else delete root.dataset.pageLoading;
    };
  }, [covering]);
  return (
    <LoadingScopeContext.Provider value={scope}>
      {covering && (
        <Wide
          label={pending.current[0] || label}
          width="max(320px, min(640px, 90%))"
          narrowSize={96}
          className="foundry-loader foundry-loader-page"
        />
      )}
      <div
        className="foundry-loading-scope"
        data-covered={covering || undefined}
        aria-hidden={covering || undefined}
      >
        {children}
      </div>
    </LoadingScopeContext.Provider>
  );
}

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

function Wide({
  label,
  width,
  narrowSize,
  className
}: Required<Omit<WideProps, "className">> & { className: string }) {
  const { enabled } = useLineBoil();
  // Both variants are rendered; a container query shows exactly one, so the
  // horizontal loader is never squeezed below its readable width.
  return (
    <div className={className} role="status" aria-busy="true">
      <span className="foundry-loader-wide" aria-hidden="true">
        <FoundryLoadingHorizontal
          width={width}
          style={{ width }}
          label={label}
          boilEnabled={enabled}
        />
      </span>
      <span className="foundry-loader-narrow" aria-hidden="true">
        <FoundryLoadingIcon size={narrowSize} label={label} boilEnabled={enabled} />
      </span>
      <span className="foundry-loader-label">{label}</span>
    </div>
  );
}

function PickaxeArtwork({ size, label }: { size: number; label: string }) {
  const { enabled } = useLineBoil();
  return <FoundryLoadingIcon size={size} label={label} boilEnabled={enabled} />;
}

/** A whole page or route is loading. */
export function PageLoader({
  label,
  width = "max(320px, min(640px, 90%))",
  narrowSize = 96,
  className = ""
}: WideProps) {
  if (useCoveredByPageScope(label, true)) return null;
  return (
    <Wide
      label={label}
      width={width}
      narrowSize={narrowSize}
      className={`foundry-loader foundry-loader-page ${className}`.trim()}
    />
  );
}

/** A panel, card, modal body or other major section is loading. The horizontal
 * loader is reserved for whole pages; sections that load after the page is shown
 * (often several at once) use the pickaxe icon. `width` is accepted for older
 * call sites and ignored. */
export function SectionLoader({ label, narrowSize = 64, className = "" }: WideProps) {
  if (useCoveredByPageScope(label)) return null;
  return (
    <div
      className={`foundry-loader foundry-loader-section ${className}`.trim()}
      role="status"
      aria-busy="true"
    >
      <span className="foundry-loader-icon" aria-hidden="true">
        <PickaxeArtwork size={narrowSize} label={label} />
      </span>
      <span className="foundry-loader-label">{label}</span>
    </div>
  );
}

/** A small block (sidebar group, list, small card) that is too narrow for the horizontal loader. */
export function BlockLoader({
  label,
  size = 56,
  className = ""
}: {
  label: string;
  size?: number;
  className?: string;
}) {
  if (useCoveredByPageScope(label)) return null;
  return (
    <div className={`foundry-loader-block ${className}`.trim()} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">
        <PickaxeArtwork size={size} label={label} />
      </span>
    </div>
  );
}

/** The icon on its own, for spots that already provide their own text or status
 * region (for example an image placeholder). Hidden from assistive technology. */
export function LoadingIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`foundry-loader-glyph ${className}`.trim()} aria-hidden="true">
      <PickaxeArtwork size={size} label="" />
    </span>
  );
}

/** Inline content feedback. `text` keeps the label visible beside the
 * icon; without it the label is visually hidden but still announced. */
export function InlineLoader({
  label,
  size = 20,
  text = true,
  status = false,
  className = ""
}: {
  label: string;
  size?: number;
  text?: boolean;
  status?: boolean;
  className?: string;
}) {
  return status ? (
    <StatusLine label={label} size={size} text={text} className={className} />
  ) : (
    <InlineMark label={label} size={size} text={text} className={className} />
  );
}
/** A standalone section status; it never delays the enclosing page. */
function StatusLine(props: { label: string; size: number; text: boolean; className: string }) {
  if (useCoveredByPageScope(props.label)) return null;
  return <InlineMark {...props} status />;
}
/** Inline feedback that stays visible independently of page loading. */
function InlineMark({
  label,
  size,
  text,
  status = false,
  className
}: {
  label: string;
  size: number;
  text: boolean;
  status?: boolean;
  className: string;
}) {
  return (
    <span
      className={`foundry-loader-inline ${className}`.trim()}
      role={status ? "status" : undefined}
    >
      <LoadingIcon size={size} />
      <span className={text ? undefined : "sr-only"}>{label}</span>
    </span>
  );
}
