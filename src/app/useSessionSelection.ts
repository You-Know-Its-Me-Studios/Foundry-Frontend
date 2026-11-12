import { useCallback, useState, type SetStateAction } from "react";
import { useApp } from "./state";

/** Bounded navigation UI state only; never composer/editor input. */
export function useSessionSelection<T>(key: string, initial: T) {
  const { resources } = useApp(),
    epoch = resources.epoch;
  const owner = `${epoch}:${key}`;
  const [local, setLocal] = useState(() => ({ owner, value: resources.selection(key, initial) }));
  const value = local.owner === owner ? local.value : resources.selection(key, initial);
  const set = useCallback(
    (change: SetStateAction<T>) => {
      if (epoch !== resources.epoch) return;
      const previous = resources.selection(key, initial);
      const next = typeof change === "function" ? (change as (previous: T) => T)(previous) : change;
      resources.select(key, next);
      setLocal({ owner, value: next });
    },
    [resources, epoch, key, owner, initial]
  );
  return [value, set] as const;
}
