import {
  createContext,
  useContext,
  useLayoutEffect,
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
