import { useEffect, useRef, useState } from "react";
import { errorText } from "./state";

/**
 * A switch that changes on the tap and saves in the background, never waiting or disabling.
 * Taps made while a save runs are kept: saving repeats until the server holds the last tapped
 * state, so a quick double tap never races. Only a failure puts the last saved state back.
 */
export function useOptimisticToggle(
  value: boolean,
  save: (on: boolean) => Promise<unknown>,
  show: (on: boolean) => void
) {
  const latest = useRef(value),
    saved = useRef(value),
    sending = useRef(false);
  const [error, setError] = useState("");
  latest.current = sending.current ? latest.current : value;
  useEffect(() => {
    if (!sending.current) saved.current = value;
  }, [value]);
  const toggle = () => {
    const on = !latest.current;
    latest.current = on;
    show(on);
    if (sending.current) return;
    sending.current = true;
    void (async () => {
      try {
        while (latest.current !== saved.current) {
          const next = latest.current;
          await save(next);
          saved.current = next;
        }
        setError("");
      } catch (cause) {
        // Only a state the server does not hold is put back; after an even number of quick taps
        // the screen already shows the saved state, and showing it again would move the count.
        if (latest.current !== saved.current) {
          latest.current = saved.current;
          show(saved.current);
        }
        setError(errorText(cause));
      } finally {
        sending.current = false;
      }
    })();
  };
  return { toggle, error };
}
