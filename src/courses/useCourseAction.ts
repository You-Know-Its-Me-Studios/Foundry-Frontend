import { useEffect, useRef, useState } from "react";
/** Keep an uncertain mutation's identity when the same form is retried. */
export function useCourseAction() {
  const [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    [saved, setSaved] = useState(false);
  const busy = useRef(false),
    mounted = useRef(true),
    attempt = useRef<{ body: string; requestId: string } | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function run<T, R>(
    input: T,
    mutation: (input: T & { requestId: string }) => Promise<R>,
    success?: (result: R) => void | Promise<void>
  ) {
    if (busy.current) return undefined;
    const body = JSON.stringify(input);
    if (attempt.current?.body !== body) attempt.current = { body, requestId: crypto.randomUUID() };
    const requestId = attempt.current.requestId;
    busy.current = true;
    setPending(true);
    setError(undefined);
    setSaved(false);
    try {
      const result = await mutation({ ...input, requestId });
      if (mounted.current) {
        attempt.current = undefined;
        setSaved(true);
        await success?.(result);
      }
      return result;
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e : new Error("The change could not be saved. Retry."));
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
    return undefined;
  }
  return { pending, error, saved, run };
}
