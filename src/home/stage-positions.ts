import { useCallback, useEffect, useRef, type RefObject } from "react";

export function useStagePositions(
  surface: RefObject<HTMLElement | null>,
  groups: RefObject<(HTMLDivElement | null)[]>,
) {
  const projected = useRef<Float32Array | undefined>(undefined),
    refresh = useRef<() => void>(() => undefined);
  useEffect(() => {
    const area = surface.current;
    if (!area) return;
    let frame = 0;
    function position() {
      if (!area || window.matchMedia("(max-width: 759px)").matches) return;
      const width = area.clientWidth,
        height = area.clientHeight;
      const elements = groups.current.filter(
        (element): element is HTMLDivElement => !!element,
      );
      const heights = elements.map((element) => element.offsetHeight);
      let previousBottom = 16;
      elements.forEach((element, index) => {
        const targetX =
          projected.current?.[index * 2] ??
          width * [0.79, 0.75, 0.74, 0.75][index];
        const targetY =
          projected.current?.[index * 2 + 1] ??
          height * [0.23, 0.41, 0.59, 0.76][index];
        const reservedBelow = heights
          .slice(index)
          .reduce((total, value) => total + value + 12, 0);
        const top = Math.max(
          previousBottom,
          Math.min(targetY - heights[index] / 2, height - 84 - reservedBelow),
        );
        element.style.left = `${Math.max(16, Math.min(targetX, width - element.offsetWidth - 24))}px`;
        element.style.top = `${top}px`;
        previousBottom = top + heights[index] + 12;
      });
    }
    refresh.current = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    };
    const observer = new ResizeObserver(refresh.current);
    observer.observe(area);
    groups.current.forEach((element) => {
      if (element) observer.observe(element);
    });
    refresh.current();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      refresh.current = () => undefined;
    };
  }, [surface, groups]);
  return useCallback((points: Float32Array) => {
    projected.current = points;
    refresh.current();
  }, []);
}
