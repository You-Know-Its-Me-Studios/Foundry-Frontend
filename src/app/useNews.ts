import { useExpansion } from "./expansion";

export function useNews<T>(key: string, loader: () => Promise<T>) {
  return useExpansion(key, loader);
}
