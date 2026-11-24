import { useCallback } from "react";
import type { ResourceOptions } from "./resources";
import { usePageResource } from "./usePageResource";

/** A page resource whose error is a message and whose refresh runs in the background and
 * reports failures. */
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  key: string,
  options: ResourceOptions = {}
) {
  const state = usePageResource(key, load, options);
  const refreshResource = state.refresh;
  const refresh = useCallback(
    () => refreshResource({ background: true, reportError: true }),
    [refreshResource]
  );
  return { ...state, error: state.error?.message || "", refresh };
}
