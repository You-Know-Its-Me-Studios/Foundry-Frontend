import { useEffect, useRef, useState, type RefObject } from "react";
import { API_ROOT } from "../services/connection";

export type PublicMetrics = {
  projects: number;
  people: number;
  products: number;
  learning: number;
  updatedAt: string;
};
const interval = 300_000;
const formatter = new Intl.NumberFormat("en-US");
let cached: PublicMetrics | undefined;

function parseMetrics(value: unknown): PublicMetrics {
  if (!value || typeof value !== "object") throw new Error("Invalid totals.");
  const record = value as Record<string, unknown>;
  for (const key of ["projects", "people", "products", "learning"]) {
    if (!Number.isSafeInteger(record[key]) || Number(record[key]) < 0)
      throw new Error("Invalid total.");
  }
  if (
    typeof record.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(record.updatedAt))
  )
    throw new Error("Invalid update time.");
  return record as PublicMetrics;
}

export function usePublicMetrics(surface: RefObject<HTMLElement | null>) {
  const [data, setData] = useState(cached),
    [error, setError] = useState(false),
    [visible, setVisible] = useState(false);
  useEffect(() => {
    const area = surface.current;
    if (!area) return;
    let inView = false,
      timer: ReturnType<typeof setTimeout> | undefined,
      controller: AbortController | undefined,
      disposed = false;
    const clear = () => {
      clearTimeout(timer);
      controller?.abort();
      controller = undefined;
    };
    async function refresh() {
      if (disposed || document.hidden) return;
      if (cached && Date.now() - Date.parse(cached.updatedAt) < interval) {
        setData(cached);
        setError(false);
        timer = setTimeout(
          refresh,
          Math.max(
            1000,
            interval - (Date.now() - Date.parse(cached.updatedAt)),
          ),
        );
        return;
      }
      const request = new AbortController();
      controller = request;
      const timeout = setTimeout(() => request.abort(), 12_000);
      try {
        const response = await fetch(`${API_ROOT}/discovery/metrics`, {
          credentials: "omit",
          signal: request.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Totals unavailable.");
        const next = parseMetrics(await response.json());
        if (disposed || controller !== request || document.hidden) return;
        cached = next;
        setData(next);
        setError(false);
      } catch {
        if (!disposed && controller === request && !document.hidden)
          setError(true);
      } finally {
        clearTimeout(timeout);
        if (!disposed && controller === request && !document.hidden) {
          controller = undefined;
          timer = setTimeout(refresh, interval);
        }
      }
    }
    function visibility() {
      clear();
      setVisible(inView && !document.hidden);
      if (!document.hidden) void refresh();
    }
    const observer = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting || false;
      setVisible(inView && !document.hidden);
    });
    observer.observe(area);
    document.addEventListener("visibilitychange", visibility);
    void refresh();
    return () => {
      disposed = true;
      clear();
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [surface]);
  return { data, error, visible };
}

export function MetricCounter({
  value,
  visible,
  reduced,
  failed,
}: {
  value?: number;
  visible: boolean;
  reduced: boolean;
  failed: boolean;
}) {
  const output = useRef<HTMLSpanElement>(null),
    current = useRef(0),
    completed = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (value === undefined || !output.current || (!visible && !reduced))
      return;
    const node = output.current;
    if (reduced || completed.current === value) {
      current.current = value;
      node.textContent = formatter.format(value);
      completed.current = value;
      return;
    }
    let frame = 0,
      started: number | undefined;
    const initial = current.current;
    function tick(time: number) {
      started ??= time;
      const progress = Math.min(1, (time - started) / 1100);
      current.current = Math.round(
        initial + (value! - initial) * (1 - (1 - progress) ** 3),
      );
      node.textContent = formatter.format(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else completed.current = value;
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, visible, reduced]);
  return (
    <>
      <span ref={output} className="foundry-stage-total" aria-hidden="true">
        {value === undefined ? (failed ? "—" : "…") : undefined}
      </span>
      <span className="sr-only">
        {value === undefined
          ? failed
            ? "Count Unavailable"
            : "Loading Count"
          : formatter.format(value)}
      </span>
    </>
  );
}
