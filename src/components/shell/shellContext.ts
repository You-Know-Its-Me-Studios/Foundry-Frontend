import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";

export type UnifiedShellContextValue = {
  /** True when rendered inside Foundry's unified <Layout> shell (shared left siderail + top breadcrumb bar). */
  isInsideUnifiedLayout: boolean;
  /** True when the active route requests full-bleed width inside the unified shell content area. */
  fullBleed: boolean;
  /** Opt the current route into full-bleed width inside <Layout>. */
  setFullBleed: (active: boolean) => void;
};

const DEFAULT_UNIFIED_SHELL: UnifiedShellContextValue = {
  isInsideUnifiedLayout: false,
  fullBleed: false,
  setFullBleed: () => {}
};

const UnifiedShellContext = createContext<UnifiedShellContextValue>(DEFAULT_UNIFIED_SHELL);

export function UnifiedShellProvider({ children }: { children: ReactNode }) {
  const [fullBleed, setFullBleedState] = useState(false);
  const setFullBleed = useCallback((active: boolean) => {
    setFullBleedState(active);
  }, []);
  const value = useMemo<UnifiedShellContextValue>(
    () => ({
      isInsideUnifiedLayout: true,
      fullBleed,
      setFullBleed
    }),
    [fullBleed, setFullBleed]
  );
  return createElement(UnifiedShellContext.Provider, { value }, children);
}

/** Detect whether the current tree is already rendered inside Foundry's unified <Layout> shell,
 * allowing Alloy and Glint apps to skip rendering duplicate top bars, siderails, and phone navs. */
export function useUnifiedShellContext(): UnifiedShellContextValue {
  return useContext(UnifiedShellContext);
}

/** Opt a routed view into full-bleed width inside the unified <Layout> while mounted. */
export function useShellFullBleed(active = true) {
  const { isInsideUnifiedLayout, setFullBleed } = useUnifiedShellContext();
  useEffect(() => {
    if (!isInsideUnifiedLayout || !active) return;
    setFullBleed(true);
    return () => setFullBleed(false);
  }, [isInsideUnifiedLayout, active, setFullBleed]);
}

export type ShellBreadcrumbSegment = {
  label: string;
  href?: string;
};

export type ShellBreadcrumbInput = string | ShellBreadcrumbSegment;

type BreadcrumbEntry = {
  owner: string;
  segments: readonly ShellBreadcrumbSegment[];
};

type ShellBreadcrumbStore = {
  segments: readonly ShellBreadcrumbSegment[] | null;
  set: (owner: string, segments: readonly ShellBreadcrumbSegment[] | null) => void;
  clear: (owner: string) => void;
};

const NOOP_BREADCRUMB_STORE: ShellBreadcrumbStore = {
  segments: null,
  set: () => {},
  clear: () => {}
};

const ShellBreadcrumbContext = createContext<ShellBreadcrumbStore>(NOOP_BREADCRUMB_STORE);

export function ShellBreadcrumbProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<BreadcrumbEntry | null>(null);
  const entryRef = useRef<BreadcrumbEntry | null>(null);
  entryRef.current = entry;

  const set = useCallback((owner: string, segments: readonly ShellBreadcrumbSegment[] | null) => {
    if (!segments || segments.length === 0) {
      if (entryRef.current?.owner === owner) setEntry(null);
      return;
    }
    setEntry({ owner, segments });
  }, []);

  const clear = useCallback((owner: string) => {
    if (entryRef.current?.owner === owner) setEntry(null);
  }, []);

  const value = useMemo<ShellBreadcrumbStore>(
    () => ({
      segments: entry?.segments ?? null,
      set,
      clear
    }),
    [entry, set, clear]
  );

  return createElement(ShellBreadcrumbContext.Provider, { value }, children);
}

function normalizeBreadcrumb(
  segments: readonly ShellBreadcrumbInput[] | null | undefined
): readonly ShellBreadcrumbSegment[] | null {
  if (!segments || segments.length === 0) return null;
  const normalized: ShellBreadcrumbSegment[] = [];
  for (const item of segments) {
    if (typeof item === "string") {
      const label = item.trim();
      if (label) normalized.push({ label });
    } else if (item && item.label.trim()) {
      normalized.push({ label: item.label.trim(), href: item.href });
    }
  }
  return normalized.length ? normalized : null;
}

/** Push route-specific breadcrumb segments (e.g. ["Alloy", "Hubs", "Tidewater"] or
 * [{ label: "Alloy", href: "/alloy" }, { label: "Hubs", href: "/alloy" }, { label: "Tidewater" }])
 * into the slim 48px unified top bar. Automatically clears on unmount without clobbering newer routes. */
export function useShellBreadcrumb(segments: readonly ShellBreadcrumbInput[] | null | undefined) {
  const owner = useId();
  const { set, clear } = useContext(ShellBreadcrumbContext);
  const normalized = normalizeBreadcrumb(segments);
  const serialized = normalized ? JSON.stringify(normalized) : "";

  useEffect(() => {
    if (!serialized) {
      clear(owner);
      return;
    }
    const parsed = JSON.parse(serialized) as ShellBreadcrumbSegment[];
    set(owner, parsed);
    return () => clear(owner);
  }, [owner, serialized, set, clear]);
}

/** Read the currently pushed custom breadcrumb segments, or null to fall back to route defaults. */
export function useCurrentShellBreadcrumb(): readonly ShellBreadcrumbSegment[] | null {
  return useContext(ShellBreadcrumbContext).segments;
}
