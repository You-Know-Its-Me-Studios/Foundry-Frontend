import { usePageResource } from "./usePageResource";
import type { ResourceOptions } from "./resources";
export { expansionServices } from "../services";

export function useExpansion<T>(
  key: string,
  loader: () => Promise<T>,
  options: ResourceOptions = {}
) {
  const state = usePageResource(key, loader, options);
  return { ...state, update: state.setData };
}
