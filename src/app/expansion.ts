import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "./state";
import { expansionServices } from "../services";
export { expansionServices };
export function useExpansion<T>(key: string, loader: () => Promise<T>) {
  const { data: app, account, mutationRevision } = useApp(),
    load = useRef(loader);
  load.current = loader;
  const [data, setData] = useState<T>(),
    [error, setError] = useState<Error>(),
    [loading, setLoading] = useState(true),
    generation = useRef(0);
  const refresh = useCallback(
    async (options?: { background?: boolean; reportError?: boolean }) => {
      const g = ++generation.current;
      if (!options?.background) setLoading(true);
      try {
        const next = await load.current();
        if (g === generation.current) {
          setData(next);
          setError(undefined);
        }
      } catch (e) {
        if (
          g === generation.current &&
          (!options?.background || options.reportError)
        )
          setError(
            e instanceof Error
              ? e
              : new Error("This view could not load. Retry."),
          );
      } finally {
        if (g === generation.current) setLoading(false);
      }
    },
    [],
  );
  useEffect(() => {
    setData(undefined);
    void refresh();
    return () => {
      generation.current++;
    };
  }, [key, app.session.profileId, refresh]);
  const identityRevision = useRef(account?.identityRevision);
  useEffect(() => {
    if (identityRevision.current !== account?.identityRevision) {
      identityRevision.current = account?.identityRevision;
      void refresh({ background: true });
    }
  }, [account?.identityRevision, refresh]);
  const previousMutation = useRef(mutationRevision);
  useEffect(() => {
    if (previousMutation.current !== mutationRevision) {
      previousMutation.current = mutationRevision;
      if (!/^(editor:|market-editor:)/.test(key))
        void refresh({ background: true });
    }
  }, [mutationRevision, refresh]);
  const scope = useRef(key);
  scope.current = key;
  const update = useCallback(
    (next: T, expectedGeneration?: number) => {
      if (
        scope.current !== key ||
        (expectedGeneration !== undefined &&
          expectedGeneration !== generation.current)
      )
        return;
      generation.current++;
      setData(next);
      setError(undefined);
      setLoading(false);
    },
    [key],
  );
  const requestGeneration = useCallback(() => generation.current, []);
  return { data, error, loading, refresh, update, requestGeneration };
}
