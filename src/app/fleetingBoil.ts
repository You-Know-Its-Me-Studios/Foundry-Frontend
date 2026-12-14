import { useLayoutEffect } from "react";

/** A subtle hand-inked line boil for a few short-lived brand moments only: loading animations,
 * toasts, the Not Found page's mark and the footer wordmark on hover. The SVG filters animate only
 * while at least one of them is active and never with reduced motion; there is no setting for it.
 * Everyday interface surfaces must not reference these filters. */
const NS = "http://www.w3.org/2000/svg";
const SEEDS = ["1", "7", "13"] as const;
const FRAME_MS = 1000 / 6;
// [id, baseFrequency, numOctaves, displacement scale]
const FILTERS = [
  ["fleeting-boil", "0.04", "1", "1.4"],
  ["fleeting-boil-md", "0.03", "1", "1.5"],
  ["fleeting-boil-lg", "0.022", "2", "1.8"],
  ["fleeting-boil-loader", "0.045", "1", "1.05"],
  ["fleeting-boil-loader-xs", "0.07", "1", "0.65"]
] as const;

let activeCount = 0;
let timer: number | undefined;
let frame = 0;
let host: SVGSVGElement | undefined;
let reducedMotion: MediaQueryList | undefined;

function filters(target: Document) {
  if (host?.isConnected) return host;
  host = target.createElementNS(NS, "svg");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("focusable", "false");
  host.style.position = "absolute";
  const defs = target.createElementNS(NS, "defs");
  for (const [id, frequency, octaves, scale] of FILTERS) {
    const filter = target.createElementNS(NS, "filter");
    filter.id = id;
    for (const [name, value] of [["x", "-12%"], ["y", "-12%"], ["width", "124%"], ["height", "124%"]])
      filter.setAttribute(name, value);
    const turbulence = target.createElementNS(NS, "feTurbulence");
    turbulence.setAttribute("type", "fractalNoise");
    turbulence.setAttribute("baseFrequency", frequency);
    turbulence.setAttribute("numOctaves", octaves);
    turbulence.setAttribute("seed", SEEDS[0]);
    const displacement = target.createElementNS(NS, "feDisplacementMap");
    displacement.setAttribute("in", "SourceGraphic");
    displacement.setAttribute("scale", scale);
    displacement.setAttribute("xChannelSelector", "R");
    displacement.setAttribute("yChannelSelector", "G");
    // appendChild rather than append: the worker's typecheck sees Cloudflare's Element.append.
    filter.appendChild(turbulence);
    filter.appendChild(displacement);
    defs.appendChild(filter);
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
    timer = view.setInterval(() => {
      frame = (frame + 1) % SEEDS.length;
      host?.querySelectorAll("feTurbulence").forEach(node => node.setAttribute("seed", SEEDS[frame]));
    }, FRAME_MS);
  } else if (!run && timer !== undefined) {
    view.clearInterval(timer);
    timer = undefined;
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
