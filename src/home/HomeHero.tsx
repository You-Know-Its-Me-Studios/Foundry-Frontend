import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { stages, type StageIndex } from "./stages";
import type { Vortex } from "./vortex/renderer";
import { HomeHeroView } from "./HomeHeroView";
import { MetricTotal, usePublicMetrics } from "./metrics";

export function HomeHero({ start }: { start: string }) {
  const [selected, setSelected] = useState<StageIndex>(0),
    [ready, setReady] = useState(false),
    [failedRelease, setFailedRelease] = useState<(() => void) | undefined>();
  const surface = useRef<HTMLElement>(null),
    mount = useRef<HTMLDivElement>(null),
    engine = useRef<Vortex | undefined>(undefined);
  const controls = useRef<(HTMLButtonElement | null)[]>([]),
    selectedRef = useRef(selected);
  const id = useId();
  const metrics = usePublicMetrics();
  selectedRef.current = selected;
  useEffect(() => {
    const host = mount.current,
      area = surface.current;
    if (!host || !area) return;
    let disposed = false,
      started = false,
      failed = false;
    let instance: Vortex | undefined;
    const release = () => {
      instance?.dispose();
      if (engine.current === instance) engine.current = undefined;
    };
    const unavailable = () => {
      if (disposed || failed) return;
      failed = true;
      setReady(false);
      // Release this instance after React has revealed its fallback.
      setFailedRelease(() => release);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (disposed || started || !entries.some((entry) => entry.isIntersecting)) return;
        started = true;
        observer.disconnect();
        void import("./vortex/renderer")
          .then(({ createVortex }) => {
            if (disposed) return;
            instance = createVortex(host, {
              surface: area,
              connectors: [],
              onStage(stage) {
                if (!disposed && !failed) setSelected(stage);
              },
              ready() {
                if (!disposed && !failed) setReady(true);
              },
              unavailable,
            });
            if (disposed || failed) {
              instance.dispose();
              return;
            }
            engine.current = instance;
            instance.select(selectedRef.current);
          })
          .catch(unavailable);
      },
      { rootMargin: "200px" },
    );
    observer.observe(area);
    return () => {
      disposed = true;
      observer.disconnect();
      release();
    };
  }, []);
  useEffect(() => {
    failedRelease?.();
  }, [failedRelease]);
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
      onChoose={choose}
      onKeyDown={keys}
      renderMetric={(metric) => (
        <MetricTotal value={metrics.data?.[metric]} failed={metrics.error} />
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
