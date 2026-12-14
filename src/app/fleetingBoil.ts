import { useLayoutEffect } from "react";

/** A subtle hand-inked line boil for a few short-lived brand moments only: loading animations,
 * toasts, the Not Found page's mark and the footer wordmark on hover. The SVG filters animate only
 * while at least one of them is active and never with reduced motion; there is no setting for it.
 * Everyday interface surfaces must not reference these filters. */
const NS = "http://www.w3.org/2000/svg";
const SEEDS = ["1", "17", "43"] as const;
const FRAME_MS = 1000 / 6;
// [id, baseFrequency, numOctaves, displacement scale, x, y, width, height, staticFrames]
const FILTERS = [
  ["fleeting-boil", "0.04", "1", "1.4", "-15%", "-25%", "130%", "150%", false],
  ["fleeting-boil-md", "0.03", "1", "1.5", "-15%", "-25%", "130%", "150%", false],
  ["fleeting-boil-lg", "0.022", "2", "1.8", "-15%", "-25%", "130%", "150%", false],
  ["fleeting-boil-loader", "0.06", "2", "3.2", "-20%", "-60%", "140%", "220%", true],
  ["fleeting-boil-loader-xs", "0.09", "2", "2.2", "-25%", "-25%", "150%", "150%", true]
] as const;

let activeCount = 0;
let timer: number | undefined;
let frame = 0;
let host: SVGSVGElement | undefined;
let reducedMotion: MediaQueryList | undefined;

function buildFilter(
  target: Document,
  id: string,
  frequency: string,
  octaves: string,
  scale: string,
  x: string,
  y: string,
  width: string,
  height: string,
  seed: string,
  dynamic: boolean
) {
  const filter = target.createElementNS(NS, "filter");
  filter.id = id;
  for (const [name, value] of [
    ["x", x],
    ["y", y],
    ["width", width],
    ["height", height]
  ])
    filter.setAttribute(name, value);
  const turbulence = target.createElementNS(NS, "feTurbulence");
  turbulence.setAttribute("type", "fractalNoise");
  turbulence.setAttribute("baseFrequency", frequency);
  turbulence.setAttribute("numOctaves", octaves);
  turbulence.setAttribute("seed", seed);
  turbulence.setAttribute("result", "noise");
  if (dynamic) turbulence.setAttribute("data-boil-dynamic", "1");
  const displacement = target.createElementNS(NS, "feDisplacementMap");
  displacement.setAttribute("in", "SourceGraphic");
  displacement.setAttribute("in2", "noise");
  displacement.setAttribute("scale", scale);
  displacement.setAttribute("xChannelSelector", "R");
  displacement.setAttribute("yChannelSelector", "G");
  // appendChild rather than append: the worker's typecheck sees Cloudflare's Element.append.
  filter.appendChild(turbulence);
  filter.appendChild(displacement);
  return filter;
}

function filters(target: Document) {
  if (host?.isConnected) return host;
  host = target.createElementNS(NS, "svg");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("focusable", "false");
  host.style.position = "absolute";
  const defs = target.createElementNS(NS, "defs");
  for (const [id, frequency, octaves, scale, x, y, width, height, staticFrames] of FILTERS) {
    if (staticFrames) {
      // Distinct per-frame filters let CSS swap filter URLs cleanly without hitting
      // Blink/WebKit SVG feTurbulence.seed invalidation caching on composited layers.
      SEEDS.forEach((seed, index) => {
        defs.appendChild(
          buildFilter(target, `${id}-${index}`, frequency, octaves, scale, x, y, width, height, seed, false)
        );
      });
    } else {
      defs.appendChild(
        buildFilter(target, id, frequency, octaves, scale, x, y, width, height, SEEDS[0], true)
      );
    }
  }
  host.appendChild(defs);
  target.body.insertBefore(host, target.body.firstChild);
  return host;
}

function sync(target: Document) {
  const view = target.defaultView;
  if (!view) return;
  if (!reducedMotion && typeof view.matchMedia === "function") {
    reducedMotion = view.matchMedia("(prefers-reduced-motion: reduce)");
  }
  const run = activeCount > 0 && !reducedMotion?.matches;
  if (run && timer === undefined) {
    target.documentElement.dataset.boilFrame = String(frame);
    timer = view.setInterval(() => {
      frame = (frame + 1) % SEEDS.length;
      target.documentElement.dataset.boilFrame = String(frame);
      host
        ?.querySelectorAll('feTurbulence[data-boil-dynamic="1"]')
        .forEach(node => node.setAttribute("seed", SEEDS[frame]));
    }, FRAME_MS);
  } else if (!run && timer !== undefined) {
    view.clearInterval(timer);
    timer = undefined;
    delete target.documentElement.dataset.boilFrame;
  }
}

function onMotionChange() {
  sync(document);
}

function acquire(target: Document) {
  filters(target);
  activeCount++;
  sync(target);
  // Turning on reduced motion while a moment is showing stops the boil at once.
  if (activeCount === 1) reducedMotion?.addEventListener("change", onMotionChange);
  return () => {
    activeCount = Math.max(0, activeCount - 1);
    if (activeCount === 0) reducedMotion?.removeEventListener("change", onMotionChange);
    sync(target);
  };
}

/** Boils the fleeting-boil filters while `active`. Elements opt in with `filter: url(#fleeting-boil)`
 * (or the -md / -lg variants); the filters exist before the first paint that needs them. */
export function useFleetingBoil(active: boolean) {
  useLayoutEffect(() => (active ? acquire(document) : undefined), [active]);
}
