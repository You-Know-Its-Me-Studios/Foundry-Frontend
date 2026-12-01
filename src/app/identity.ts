import { useCallback, useEffect, useRef, useState } from "react";
import { useApp, usePerson } from "./state";

/** Watches only identity-dependent screens. Provider reconciliation is bounded and
 * pauses in hidden tabs; focus/return checks also catch work on another device. */
export function useIdentitySync(enabled = true) {
  const personId = usePerson()?.id,
    { account, refreshAccount } = useApp();
  const current = useRef(account),
    inFlight = useRef(false);
  current.current = account;
  const [error, setError] = useState<string>();
  const retry = useCallback(
    async (reconcile = true) => {
      if (inFlight.current || !personId || !enabled) return;
      inFlight.current = true;
      try {
        await refreshAccount(reconcile);
        setError(undefined);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Couldn't update your identity status. Try again in a moment."
        );
      } finally {
        inFlight.current = false;
      }
    },
    [personId, enabled, refreshAccount]
  );
  useEffect(() => {
    setError(undefined);
    if (!personId || !enabled) return;
    let cancelled = false,
      timer: ReturnType<typeof setTimeout> | undefined,
      startedAt = Date.now();
    const tick = async () => {
      if (cancelled || document.visibilityState === "hidden") return;
      const pending = !current.current?.identityVerified || current.current.identityPending;
      const reconcile = !!pending && Date.now() - startedAt < 10 * 60000;
      await retry(reconcile);
      if (!cancelled)
        timer = setTimeout(
          () => void tick(),
          !reconcile ? 60000 : Date.now() - startedAt < 120000 ? 5000 : 15000
        );
    };
    let lastFocusAt = 0;
    const focus = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastFocusAt < 5000) return;
      lastFocusAt = Date.now();
      clearTimeout(timer);
      startedAt = Date.now();
      void tick();
    };
    void tick();
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [personId, enabled, retry]);
  return { error: error || account?.identityError, retry };
}
