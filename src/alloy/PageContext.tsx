import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction
} from "react";
import { useLocation } from "react-router-dom";

export type AlloyBreadcrumb = { label: string; to?: string };
export type AlloyPageContext = { key: string; crumbs: AlloyBreadcrumb[] };
export const AlloyPageContextSetter = createContext<Dispatch<
  SetStateAction<AlloyPageContext | undefined>
> | null>(null);

/** Only the mounted, authorized view supplies entity names to the shared header. */
export function useAlloyBreadcrumbs(crumbs: AlloyBreadcrumb[] | undefined) {
  const set = useContext(AlloyPageContextSetter),
    { key } = useLocation(),
    value = crumbs ? JSON.stringify(crumbs) : undefined;
  useLayoutEffect(() => {
    if (!set || !value) return;
    set({ key, crumbs: JSON.parse(value) as AlloyBreadcrumb[] });
    return () => set(current => (current?.key === key ? undefined : current));
  }, [key, value, set]);
}

const transientCollapseHolders = new Set<symbol>();
const collapseListeners = new Set<() => void>();

function notifyCollapse() {
  collapseListeners.forEach(listener => listener());
}

/**
 * Temporarily collapses Alloy's AppRail to its 64px icon strip while `active` is true,
 * without mutating the shared `foundry_rail` cookie or Foundry/Glint preferences.
 */
export function useTransientRailCollapse(active: boolean): void {
  const tokenRef = useRef<symbol | null>(null);
  if (!tokenRef.current) tokenRef.current = Symbol("alloy-transient-rail-collapse");
  useLayoutEffect(() => {
    const token = tokenRef.current!;
    if (active) {
      if (!transientCollapseHolders.has(token)) {
        transientCollapseHolders.add(token);
        notifyCollapse();
      }
      return () => {
        if (transientCollapseHolders.delete(token)) notifyCollapse();
      };
    }
    if (transientCollapseHolders.delete(token)) notifyCollapse();
    return undefined;
  }, [active]);
}

/** Whether any mounted Alloy surface is currently requesting transient rail collapse. */
export function useIsTransientRailCollapsed(): boolean {
  return useSyncExternalStore(
    listener => {
      collapseListeners.add(listener);
      return () => void collapseListeners.delete(listener);
    },
    () => transientCollapseHolders.size > 0,
    () => false
  );
}

const rememberedRooms = new Map<string, string>();
const roomListeners = new Set<() => void>();
const ROOM_STORAGE_PREFIX = "foundry:alloy:hub-room:";

/** Remembers the last visited Room for a Hub so the HubHeader Rooms tab returns directly to it. */
export function rememberHubRoom(communityId: string, roomId: string): void {
  if (!communityId || !roomId) return;
  if (rememberedRooms.get(communityId) === roomId) return;
  rememberedRooms.set(communityId, roomId);
  try {
    sessionStorage.setItem(`${ROOM_STORAGE_PREFIX}${communityId}`, roomId);
  } catch {
    // Session storage is optional.
  }
  roomListeners.forEach(listener => listener());
}

/** Reads the last visited Room ID for a Hub, if one has been recorded in this session. */
export function rememberedHubRoom(communityId: string): string | undefined {
  if (!communityId) return undefined;
  const cached = rememberedRooms.get(communityId);
  if (cached) return cached;
  try {
    const stored = sessionStorage.getItem(`${ROOM_STORAGE_PREFIX}${communityId}`) || undefined;
    if (stored) rememberedRooms.set(communityId, stored);
    return stored;
  } catch {
    return undefined;
  }
}

/** Reactive wrapper around `rememberedHubRoom` for shell navigation components. */
export function useRememberedHubRoom(communityId: string | undefined): string | undefined {
  return useSyncExternalStore(
    listener => {
      roomListeners.add(listener);
      return () => void roomListeners.delete(listener);
    },
    () => (communityId ? rememberedHubRoom(communityId) : undefined),
    () => undefined
  );
}
