/** Workshop line boil. Ink outlines are filtered through the `#boil` and `#boil-sm`
 * SVG filters defined in index.html. Cycling their turbulence seeds re-draws every
 * outline at the loader's rate (FoundryLoadingHorizontal BOIL_RATE), so the whole
 * page boils in step with it. Reduced motion leaves the first drawing in place. */
export const BOIL_RATE = 6;
export const BOIL_SEEDS = ["1", "7", "13"] as const;

export function installLineBoil(target: Document = document) {
  const view = target.defaultView;
  if (!view) return () => {};
  const reduce = view.matchMedia("(prefers-reduced-motion: reduce)");
  let timer: number | undefined,
    drawing = 0;
  const draw = (seed: string) => {
    for (const turbulence of target.querySelectorAll("feTurbulence[data-boil]"))
      turbulence.setAttribute("seed", seed);
  };
  const sync = () => {
    const animate = !reduce.matches && target.visibilityState !== "hidden";
    if (animate && timer === undefined)
      timer = view.setInterval(() => {
        drawing = (drawing + 1) % BOIL_SEEDS.length;
        draw(BOIL_SEEDS[drawing]);
      }, 1000 / BOIL_RATE);
    else if (!animate && timer !== undefined) {
      view.clearInterval(timer);
      timer = undefined;
    }
    if (reduce.matches) {
      drawing = 0;
      draw(BOIL_SEEDS[0]);
    }
  };
  reduce.addEventListener("change", sync);
  target.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    reduce.removeEventListener("change", sync);
    target.removeEventListener("visibilitychange", sync);
    if (timer !== undefined) view.clearInterval(timer);
    timer = undefined;
    draw(BOIL_SEEDS[0]);
  };
}
