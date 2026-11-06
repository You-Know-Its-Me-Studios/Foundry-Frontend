import { useEffect, useState } from "react";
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

export function usePublicMetrics() {
  const [data, setData] = useState(cached),
    [error, setError] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined,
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
      if (!document.hidden) void refresh();
    }
    document.addEventListener("visibilitychange", visibility);
    void refresh();
    return () => {
      disposed = true;
      clear();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  return { data, error };
}

export function MetricTotal({
  value,
  failed,
}: {
  value?: number;
  failed: boolean;
}) {
  return (
    <>
      <span className="foundry-stage-total" aria-hidden="true">
        {value === undefined ? (failed ? "—" : "…") : formatter.format(value)}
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
