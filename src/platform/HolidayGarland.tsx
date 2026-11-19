import { useEffect, useRef, useState } from "react";
import { useHoliday } from "./state";
import { BandOrnament, C, INK } from "./holidayArt";
import styles from "./Holiday.module.css";

type Placement = "header" | "brand" | "footer";
/** Bands that hold no content (see Holiday.module.css): ornament scale, spacing and the
 * wire's scallop depth/period, sized so the lowest ornament stays inside the band. */
const GEOMETRY: Record<Placement, { scale: number; height: number; spacing: number; sag: number; period: number }> = {
  header: { scale: 1, height: 16, spacing: 24, sag: 3.2, period: 72 },
  brand: { scale: 0.85, height: 14, spacing: 21, sag: 2.6, period: 63 },
  footer: { scale: 1.6, height: 26, spacing: 38, sag: 5, period: 114 }
};

/** A holiday string across the empty band of a bar: twinkling bulbs, or fluttering leaves,
 * hearts or pennants. Never interactive or announced. */
export function HolidayGarland({ placement }: { placement: Placement }) {
  const theme = useHoliday();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const update = () => setWidth(Math.round(element.getBoundingClientRect().width));
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [theme]);
  if (!theme) return null;
  const g = GEOMETRY[placement];
  const top = 1.4 * g.scale;
  const wireY = (x: number) => {
    const t = (((x % g.period) + g.period) % g.period) / g.period;
    return top + g.sag * 4 * t * (1 - t);
  };
  const samples = Math.ceil(width / 4) + 1;
  const wire = Array.from({ length: samples }, (_, index) => {
    const x = index * 4;
    return `${index ? "L" : "M"}${x} ${wireY(x).toFixed(2)}`;
  }).join(" ");
  const twist = Array.from({ length: samples }, (_, index) => {
    const x = index * 4;
    return `${index ? "L" : "M"}${x} ${(wireY(x) + Math.sin(x / 2.2) * 0.8 * g.scale).toFixed(2)}`;
  }).join(" ");
  const count = Math.ceil(width / g.spacing);
  return (
    <div ref={box} className={`${styles.band} ${styles[placement]}`} data-holiday={theme} aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={g.height} viewBox={`0 0 ${width} ${g.height}`} focusable="false">
          <g className={styles.wire}>
            <path d={wire} style={{ fill: "none", stroke: INK, strokeWidth: 1.3 * g.scale, strokeLinecap: "round" }} />
            <path
              d={twist}
              style={{
                fill: "none",
                stroke: theme === "christmas" ? C.green : theme === "celebration" ? C.wood : INK,
                strokeWidth: 0.8 * g.scale,
                opacity: 0.85
              }}
            />
          </g>
          {Array.from({ length: count }, (_, index) => {
            const x = g.spacing * (index + 0.5);
            const slope = (g.sag * 4 * (1 - 2 * (((x % g.period) + g.period) % g.period) / g.period)) / g.period;
            const angle = (Math.atan(slope) * 180) / Math.PI;
            return (
              <g key={index} transform={`translate(${x} ${wireY(x)}) rotate(${(angle * 0.6).toFixed(1)})`}>
                <BandOrnament theme={theme} index={index} scale={g.scale} />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
