import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "./state";
import { expansionServices } from "../services";
export { expansionServices };
export function useExpansion<T>(key: string, loader: () => Promise<T>) {
  const { data: app } = useApp(),
    load = useRef(loader);
  load.current = loader;
  const [data, setData] = useState<T>(),
    [error, setError] = useState<Error>(),
    [loading, setLoading] = useState(true),
    generation = useRef(0);
  const refresh = useCallback(async () => {
    const g = ++generation.current;
    setLoading(true);
    try {
      const next = await load.current();
      if (g === generation.current) {
        setData(next);
        setError(undefined);
      }
    } catch (e) {
      if (g === generation.current)
        setError(
          e instanceof Error
            ? e
            : new Error("This view could not load. Retry."),
        );
    } finally {
      if (g === generation.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    setData(undefined);
    void refresh();
    return () => {
      generation.current++;
    };
  }, [key, app.session.profileId, refresh]);
  return { data, error, loading, refresh };
}
