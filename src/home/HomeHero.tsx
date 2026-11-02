import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { stages, type StageIndex } from "./stages";
import type { Vortex } from "./vortex/renderer";
import { HomeHeroView } from "./HomeHeroView";
import { MetricCounter, usePublicMetrics } from "./metrics";

export function HomeHero({ start }: { start: string }) {
  const [selected, setSelected] = useState<StageIndex>(0),
    [ready, setReady] = useState(false),
    [reduced, setReduced] = useState(false);
  const surface = useRef<HTMLElement>(null),
    mount = useRef<HTMLDivElement>(null),
    engine = useRef<Vortex | undefined>(undefined);
  const controls = useRef<(HTMLButtonElement | null)[]>([]),
    selectedRef = useRef(selected);
  const connectors = useRef<(HTMLSpanElement | null)[]>([]);
  const id = useId();
  const metrics = usePublicMetrics(surface);
  selectedRef.current = selected;
  useEffect(() => {
    const host = mount.current,
      area = surface.current;
    if (!host || !area) return;
    let disposed = false,
      started = false;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setReduced(media.matches);
    preference();
    media.addEventListener("change", preference);
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((entry) => entry.isIntersecting)) return;
        started = true;
        observer.disconnect();
        void import("./vortex/renderer")
          .then(({ createVortex }) => {
            if (disposed) return;
            engine.current = createVortex(host, {
              surface: area,
              connectors: connectors.current,
              onStage: setSelected,
              ready() {
                if (!disposed) setReady(true);
              },
              unavailable() {
                if (!disposed) {
                  setReady(false);
                  queueMicrotask(() => engine.current?.dispose());
                }
              },
            });
            engine.current.select(selectedRef.current);
          })
          .catch(() => {
            if (!disposed) setReady(false);
          });
      },
      { rootMargin: "200px" },
    );
    observer.observe(area);
    return () => {
      disposed = true;
      observer.disconnect();
      media.removeEventListener("change", preference);
      engine.current?.dispose();
      engine.current = undefined;
    };
  }, []);
  useEffect(() => {
    engine.current?.select(selected);
  }, [selected]);
  function choose(index: StageIndex) {
    setSelected(index);
  }
  function keys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (["ArrowDown", "ArrowRight"].includes(event.key))
      next = (index + 1) % stages.length;
    else if (["ArrowUp", "ArrowLeft"].includes(event.key))
      next = (index + stages.length - 1) % stages.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = stages.length - 1;
    else return;
    event.preventDefault();
    choose(next as StageIndex);
    controls.current[next]?.focus();
  }
  return (
    <HomeHeroView
      start={start}
      id={id}
      selected={selected}
      ready={ready}
      surfaceRef={surface}
      mountRef={mount}
      controlRef={(index, element) => {
        controls.current[index] = element;
      }}
      connectorRef={(index, element) => {
        connectors.current[index] = element;
      }}
      onChoose={choose}
      onKeyDown={keys}
      renderMetric={(metric) => (
        <MetricCounter
          value={metrics.data?.[metric]}
          visible={metrics.visible}
          reduced={reduced}
          failed={metrics.error}
        />
      )}
      metricStatus={
        metrics.error || !metrics.data
          ? metrics.error
            ? metrics.data
              ? "Update Unavailable · Showing Last Totals"
              : "Community Totals Unavailable"
            : "Loading Community Totals…"
          : null
      }
    />
  );
}
