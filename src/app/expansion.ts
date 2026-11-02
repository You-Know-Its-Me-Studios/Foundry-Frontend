import { usePageResource } from "./usePageResource";
export { expansionServices } from "../services";

export function useExpansion<T>(key: string, loader: () => Promise<T>, options: { enabled?: boolean; automatic?: boolean; maxAge?: number } = {}) {
  const state = usePageResource(key, loader, options);
  return { ...state, update: state.setData };
}
