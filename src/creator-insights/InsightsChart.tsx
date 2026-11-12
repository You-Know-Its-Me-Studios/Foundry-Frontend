import { useEffect, useRef, useState } from "react";
import { SectionLoader } from "../components/loading/Loaders";

type ChartOption = Record<string, unknown>;
type ChartInstance = {
  setOption(option: ChartOption, notMerge?: boolean): void;
  on(event: "click", handler: (event: { name?: string; dataIndex?: number }) => void): void;
  off(event: "click", handler: (event: { name?: string; dataIndex?: number }) => void): void;
  resize(): void;
  dispose(): void;
};
type ECharts = {
  init(element: HTMLElement, theme?: string, options?: { renderer: "canvas" }): ChartInstance;
  getInstanceByDom(element: HTMLElement): ChartInstance | undefined;
};

declare global {
  interface Window {
    echarts?: ECharts;
  }
}

let loading: Promise<ECharts> | undefined;
function loadCharts(): Promise<ECharts> {
  if (window.echarts) return Promise.resolve(window.echarts);
  if (loading) return loading;
  loading = new Promise<ECharts>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${import.meta.env.BASE_URL}vendor/echarts/echarts.min.js`;
    script.async = true;
    script.dataset.creatorCharts = "true";
    script.onload = () =>
      window.echarts
        ? resolve(window.echarts)
        : reject(new Error("The chart library did not initialize."));
    script.onerror = () => reject(new Error("The chart library could not be loaded."));
    document.head.appendChild(script);
  }).catch(error => {
    loading = undefined;
    document.querySelector('script[data-creator-charts="true"]')?.remove();
    throw error;
  });
  return loading;
}

export function AnalyticsChart({
  title,
  description,
  option,
  onSelect,
  height = 290
}: {
  title: string;
  description: string;
  option: ChartOption;
  onSelect?: (name: string, dataIndex?: number) => void;
  height?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let mounted = true;
    void loadCharts()
      .then(() => {
        if (mounted) {
          setReady(true);
          setFailure("");
        }
      })
      .catch(error => {
        if (mounted)
          setFailure(error instanceof Error ? error.message : "The chart could not be loaded.");
      });
    return () => {
      mounted = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (!ready || !host.current || !window.echarts) return;
    let chart: ChartInstance;
    try {
      chart = window.echarts.init(host.current, undefined, { renderer: "canvas" });
    } catch {
      setReady(false);
      setFailure("The chart could not be initialized.");
      return;
    }
    const resize = () => {
      try {
        chart.resize();
      } catch {
        setReady(false);
        setFailure("The chart could not be resized.");
      }
    };
    let observer: ResizeObserver | undefined;
    try {
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(resize);
        observer.observe(host.current);
      } else window.addEventListener("resize", resize);
    } catch {
      setReady(false);
      setFailure("The chart could not be sized.");
    }
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      try {
        chart.dispose();
      } catch {
        /* Unmount must not interrupt navigation. */
      }
    };
  }, [ready]);
  useEffect(() => {
    if (!ready || !host.current || !window.echarts) return;
    const chart = window.echarts.getInstanceByDom(host.current);
    if (!chart) return;
    try {
      chart.setOption(
        { aria: { enabled: true, decal: { show: true } }, animationDuration: 250, ...option },
        true
      );
    } catch {
      setReady(false);
      setFailure("The chart could not render this data.");
      return;
    }
    const select = (event: { name?: string; dataIndex?: number }) => {
      if (event.name) onSelect?.(event.name, event.dataIndex);
    };
    try {
      chart.on("click", select);
    } catch {
      setReady(false);
      setFailure("The chart could not enable selection.");
      return;
    }
    return () => {
      try {
        chart.off("click", select);
      } catch {
        /* A failed chart must not interrupt navigation. */
      }
    };
  }, [ready, option, onSelect]);
  return (
    <figure className="creator-chart" aria-label={title}>
      <figcaption>
        <strong>{title}</strong>
        <span className="sr-only">{description}</span>
      </figcaption>
      {failure ? (
        <div className="creator-analytics-chart-failure" role="alert">
          <p>{failure}</p>
          <button
            type="button"
            className="button subtle small"
            onClick={() => {
              setReady(false);
              setFailure("");
              setAttempt(value => value + 1);
            }}
          >
            Retry chart
          </button>
        </div>
      ) : (
        <div className="foundry-loader-overlay-host">
          <div ref={host} style={{ height }} role="img" aria-label={`${title}. ${description}`} />
          {!ready && (
            <div className="foundry-loader-overlay">
              <SectionLoader label="Loading chart…" />
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
