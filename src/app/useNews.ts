import { useEffect } from "react";
import { useExpansion } from "./expansion";

// News publication can change independently of account activity or navigation.
export function useNews<T>(key: string, loader: () => Promise<T>) {
  const state = useExpansion(key, loader);
  const { refresh } = state;
  useEffect(() => {
    let inFlight = false;
    const revalidate = () => {
      if (document.visibilityState === "hidden" || inFlight) return;
      inFlight = true;
      void refresh({ background: true, reportError: true }).finally(() => {
        inFlight = false;
      });
    };
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [key, refresh]);
  return state;
}
