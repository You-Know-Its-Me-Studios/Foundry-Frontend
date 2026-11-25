import React, { useEffect, useId, useMemo, useRef, useState } from "react";

/**
 * FoundryLoadingHorizontal
 *
 * A hand-drawn cartoon loader: a rough sketch card drops onto a short belt,
 * rides into a small Foundry machine, is rebuilt inside the porthole, and
 * pops out the other side as a finished amber product card that tips off
 * the end of the belt — while the next idea is already drifting down.
 *
 * Motion: 12 fps stepped, 60 frames = 5 s per loop at speed 1.
 * Line boil: 3 drawings, swapped 6× per second (independent of `speed`).
 *
 * Props
 *   width      number | string   displayed width (px if number). Default 640.
 *   speed      number            playback multiplier. Default 1.
 *   label      string            accessible description. Default "Loading".
 *   className  string
 *   style      object
 *   frame      number            pin to one frame (0–59) for previews/tests.
 *   reducedMotion  boolean       optional override; defaults to the OS setting.
 *
 * With `prefers-reduced-motion: reduce`, a complete static composition is shown.
 * React 18+, no dependencies beyond React.
 */

/* ================================================================== */
/* Timing                                                              */
/* ================================================================== */

const FPS = 12;
const FRAMES = 60;
const BOIL_RATE = 6; // drawings per second
const BOIL_VERSIONS = 3;

/* ================================================================== */
/* Palette — matches the rock-and-pickaxe icon                         */
/* ================================================================== */

const C = {
  ink: "currentColor", // follows the text colour in light and dark mode
  graphite: "#4b423b",
  pencil: "#9a8c7d",
  grayLight: "#b2b0b3",
  gray: "#908e92",
  grayDark: "#6f6c6e",
  grayLow: "#7f7d81",
  wood: "#b8693a",
  woodDark: "#97542c",
  leather: "#7d4a2b",
  belt: "#7a5c47",
  beltMark: "#4f3b2d",
  mouth: "#3a302a",
  paper: "#efe3c6",
  paperShade: "#ddcca7",
  card: "#f8f1e1",
  windowFill: "#f1e7cf",
  amberLight: "#f4c76a",
  amber: "#e59f37",
  amberDark: "#bf7a22",
  lampOff: "#b59d77",
};

const W_OUT = 4.6; // main outline
const W_IN = 3.4; // inner details
const W_SKETCH = 2.6; // graphite
const W_GUIDE = 1.8; // construction lines

/* ================================================================== */
/* Geometry (scene units, viewBox 0 0 1000 268)                        */
/* ================================================================== */

const VB_W = 1000;
const VB_H = 268;
const BELT_TOP = 206;
const MACHINE_BASE = [500, 254];
const WINDOW = { cx: 496, cy: 128, r: 40 };
const CARD_SCALE = 0.82;
const TIP_PIVOT = [889, 206];

// Belts (capsules) — written with C curves only so the boil can jitter them.
const BELT_L =
  "M 122 206 L 432 206 C 447 206 447 228 432 228 L 122 228 C 107 228 107 206 122 206 Z";
const BELT_R =
  "M 568 206 L 878 206 C 893 206 893 228 878 228 L 568 228 C 553 228 553 206 568 206 Z";
const BELT_L_SPAN = [104, 448];
const BELT_R_SPAN = [552, 896];
const ROLLERS = [
  { cx: 122, cy: 217, r: 7 },
  { cx: 878, cy: 217, r: 7 },
];
const legPath = (x) =>
  `M ${x - 6} 228 L ${x + 6} 228 L ${x + 8} 247 L ${x + 16} 249 L ${x + 16} 254 L ${x - 16} 254 L ${x - 16} 249 L ${x - 8} 247 Z`;
const LEGS = [165, 340, 660, 835].map(legPath);

// Machine — slightly tapered, wider at the base, porthole a touch left of centre
const BODY =
  "M 398 92 C 398 68 414 56 440 56 L 562 54 C 588 54 604 68 604 92 L 612 220 C 612 232 604 239 592 239 L 410 240 C 397 240 388 232 389 220 Z";
const BODY_DARK = "M 584 30 L 640 30 L 640 260 L 578 260 C 584 180 587 100 584 30 Z";
const BODY_LOW = "M 360 208 C 440 204 540 211 640 205 L 640 260 L 360 260 Z";
const BODY_SEAM = "M 391 208 C 450 205 540 211 611 206";
const CAP =
  "M 380 58 C 378 46 386 40 398 40 L 604 38 C 616 38 624 45 622 57 C 622 65 616 70 606 70 L 396 71 C 386 71 380 66 380 58 Z";
const CAP_GRAIN = ["M 466 53 L 520 52", "M 566 60 L 600 59"];
const LAMP = "M 416 41 C 416 20 448 20 448 41 Z";
const LAMP_CENTER = [432, 32];
const FEET = [
  "M 414 236 L 440 236 L 442 254 L 412 254 Z",
  "M 560 236 L 586 236 L 588 254 L 558 254 Z",
];
const BOLTS = [
  [424, 86],
  [568, 84],
  [458, 224],
  [540, 224],
];
// Arched "mouse-hole" mouths where the belts run in and out
const MOUTH_L =
  "M 386 208 L 386 136 C 386 128 392 123 400 123 L 414 123 C 423 123 429 129 429 137 L 429 208 Z";
const MOUTH_R =
  "M 571 208 L 571 137 C 571 129 577 123 586 123 L 600 123 C 608 123 614 128 614 136 L 614 208 Z";
const flap = (x) =>
  `M ${x} 126 L ${x + 12} 126 L ${x + 12} 166 C ${x + 9} 169 ${x + 3} 169 ${x} 166 Z`;
const FLAPS_L = [flap(390), flap(406)];
const FLAPS_R = [flap(575), flap(591)];
const FLAP_PIVOTS_L = [396.5, 412.5];
const FLAP_PIVOTS_R = [581.5, 597.5];
const FLAP_TOP_Y = 126;
const WINDOW_SHELF = "M 464 158 L 528 158";

function gearPath(teeth, rOut, rIn) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const t = [
      [a - step * 0.3, rIn],
      [a - step * 0.17, rOut],
      [a + step * 0.17, rOut],
      [a + step * 0.3, rIn],
    ];
    t.forEach(([ang, r]) => pts.push([Math.cos(ang) * r, Math.sin(ang) * r]));
  }
  return (
    "M " +
    pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ") +
    " Z"
  );
}
const GEAR = gearPath(8, 23, 17);
const GEAR_CENTER = [574, 36];

// Cards (local: centred at 0,0, bottom edge at y = +42)
const PAPER =
  "M -40 -38 C -20 -41 8 -39 25 -40 L 40 -26 C 41 -5 39 18 41 39 C 18 41 -18 40 -40 41 C -41 18 -39 -12 -40 -38 Z";
const PAPER_FOLD = "M 25 -40 L 27 -26 L 40 -26 Z";

const SKETCH_CUBE = [
  // wobbly outer hexagon, drawn as separate overlapping strokes
  "M 0 -22 L 22 -10",
  "M 21 -11 L 21 15",
  "M 22 14 L 0 26",
  "M 1 26 L -21 14",
  "M -21 15 L -21 -10",
  "M -22 -9 L 1 -22",
  // inner edges
  "M -21 -10 L 0 2 L 21 -10",
  "M 0 2 L 1 26",
  // re-drawn left edge (rough pencil)
  "M -18 -7 L -19 16",
];
const SKETCH_GUIDES = [
  "M -33 -10 L 33 -10",
  "M 0 26 L 0 35",
  "M 21 -10 L 31 -16",
  "M -21 14 L -31 20",
];

const CARD =
  "M -38 -42 L 38 -42 Q 42 -42 42 -38 L 42 38 Q 42 42 38 42 L -38 42 Q -42 42 -42 38 L -42 -38 Q -42 -42 -38 -42 Z";
const CARD_BAND =
  "M -42 -27 L 42 -27 L 42 -38 Q 42 -42 38 -42 L -38 -42 Q -42 -42 -42 -38 Z";
const CARD_BAND_LINE = "M -42 -27 L 42 -27";
const CARD_DOTS = [
  [-32, -34.5],
  [-23, -34.5],
];

// Clean cube, centre (0, cy)
const cubeFaces = (cy) => ({
  top: `M 0 ${cy - 24} L 21 ${cy - 12} L 0 ${cy} L -21 ${cy - 12} Z`,
  left: `M -21 ${cy - 12} L 0 ${cy} L 0 ${cy + 24} L -21 ${cy + 12} Z`,
  right: `M 0 ${cy} L 21 ${cy - 12} L 21 ${cy + 12} L 0 ${cy + 24} Z`,
  outline: `M 0 ${cy - 24} L 21 ${cy - 12} L 21 ${cy + 12} L 0 ${cy + 24} L -21 ${cy + 12} L -21 ${cy - 12} Z`,
  inner: `M -21 ${cy - 12} L 0 ${cy} L 21 ${cy - 12} M 0 ${cy} L 0 ${cy + 24}`,
});
const CUBE_ON_CARD = cubeFaces(6);
const CUBE_IN_WINDOW = cubeFaces(0);

/* ================================================================== */
/* Line boil — three deterministic drawings of every contour            */
/* ================================================================== */

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r1 = (n) => Math.round(n * 10) / 10;

// Nudges every coordinate pair of an absolute M/L/C/Q path.
function wob(d, seed, amp) {
  const rand = rng(seed);
  return d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_, x, y) => {
    const jx = (rand() - 0.5) * 2 * amp;
    const jy = (rand() - 0.5) * 2 * amp;
    return `${r1(+x + jx)} ${r1(+y + jy)}`;
  });
}
const wobAll = (list, seed, amp) => list.map((d, i) => wob(d, seed + i * 17, amp));
function wobCircle(c, seed, amp) {
  const rand = rng(seed);
  const j = () => (rand() - 0.5) * 2 * amp;
  return { cx: r1(c.cx + j()), cy: r1(c.cy + j()), rx: r1(c.r + j() * 0.6), ry: r1(c.r + j() * 0.6) };
}
const wobCube = (cube, seed, amp) =>
  Object.fromEntries(Object.entries(cube).map(([k, d], i) => [k, wob(d, seed + i * 7, amp)]));

const DRAWINGS = Array.from({ length: BOIL_VERSIONS }, (_, v) => {
  const s = 7 + v * 1009;
  const A = 2.0; // outline wobble
  const a = 1.5; // detail wobble
  return {
    beltL: wob(BELT_L, s + 1, A),
    beltR: wob(BELT_R, s + 2, A),
    rollers: ROLLERS.map((c, i) => wobCircle(c, s + 3 + i, 1)),
    legs: wobAll(LEGS, s + 10, a),
    body: wob(BODY, s + 20, A),
    bodyDark: wob(BODY_DARK, s + 21, 3),
    bodyLow: wob(BODY_LOW, s + 22, 2.5),
    seam: wob(BODY_SEAM, s + 23, a),
    cap: wob(CAP, s + 24, A),
    grain: wobAll(CAP_GRAIN, s + 25, a),
    lamp: wob(LAMP, s + 26, a),
    feet: wobAll(FEET, s + 27, a),
    mouthL: wob(MOUTH_L, s + 28, a),
    mouthR: wob(MOUTH_R, s + 29, a),
    flapsL: wobAll(FLAPS_L, s + 30, 1.2),
    flapsR: wobAll(FLAPS_R, s + 31, 1.2),
    gear: wob(GEAR, s + 32, 1),
    windowRing: wobCircle({ cx: WINDOW.cx, cy: WINDOW.cy, r: 50 }, s + 33, 1.4),
    windowIn: wobCircle({ cx: WINDOW.cx, cy: WINDOW.cy, r: WINDOW.r }, s + 34, 1.2),
    shelf: wob(WINDOW_SHELF, s + 35, a),
    bolts: BOLTS.map(([x, y], i) => wobCircle({ cx: x, cy: y, r: 3.4 }, s + 40 + i, 0.6)),
    paper: wob(PAPER, s + 50, A),
    paperFold: wob(PAPER_FOLD, s + 51, a),
    sketch: wobAll(SKETCH_CUBE, s + 52, 1.7),
    guides: wobAll(SKETCH_GUIDES, s + 70, 1.4),
    card: wob(CARD, s + 80, A),
    band: wob(CARD_BAND, s + 81, a),
    bandLine: wob(CARD_BAND_LINE, s + 82, a),
    cardCube: wobCube(CUBE_ON_CARD, s + 83, 1.3),
    winCube: wobCube(CUBE_IN_WINDOW, s + 90, 1.3),
    winSketch: wobAll(SKETCH_CUBE, s + 100, 1.7),
    winGuides: wobAll(SKETCH_GUIDES, s + 120, 1.4),
  };
});

/* ================================================================== */
/* Frame-by-frame timing chart (60 frames @ 12 fps)                    */
/* ================================================================== */

// Sketch card: drifts down (52–59), lands with squash, rides belt (3–19).
const SKETCH_KEYS = {
  52: { x: 150, y: -215, r: -10 },
  53: { x: 155, y: -172, r: -4 },
  54: { x: 160, y: -130, r: 6 },
  55: { x: 164, y: -90, r: 10 },
  56: { x: 167, y: -56, r: 5 },
  57: { x: 169, y: -28, r: -5 },
  58: { x: 170, y: -9, r: -3 },
  59: { x: 170, y: 0, sx: 1.1, sy: 0.86 }, // land
  0: { x: 170, y: -9, sx: 0.96, sy: 1.06 },
  1: { x: 170, y: -3 },
  2: { x: 170, y: 0, sx: 1.03, sy: 0.96 },
};
const SKETCH_RIDE = [170, 173, 181, 193, 208, 225, 243, 261, 279, 297, 315, 333, 351, 369, 388, 409, 430];
SKETCH_RIDE.forEach((x, i) => (SKETCH_KEYS[3 + i] = { x, y: 0 }));
const L_START = 170;
const L_END = 430;

// Product card: pops out (34–38), bounces (39–43), rides (44–51), tips off (52–57).
const PRODUCT_KEYS = {
  34: { x: 560, y: 0 },
  35: { x: 588, y: 0 },
  36: { x: 618, y: 0, sx: 0.94, sy: 1.04 },
  37: { x: 646, y: 0, sx: 0.96, sy: 1.03 },
  38: { x: 668, y: 0 },
  39: { x: 684, y: 0, sx: 1.1, sy: 0.88 },
  40: { x: 693, y: -16, sx: 0.95, sy: 1.08 },
  41: { x: 698, y: -11 },
  42: { x: 700, y: 0, sx: 1.05, sy: 0.93 },
  43: { x: 700, y: 0 },
  44: { x: 712, y: 0 },
  45: { x: 730, y: 0 },
  46: { x: 750, y: 0 },
  47: { x: 772, y: 0 },
  48: { x: 795, y: 0 },
  49: { x: 818, y: 0 },
  50: { x: 838, y: 0 },
  51: { x: 854, y: 0 },
  52: { x: 854, y: 0, tip: 12 },
  53: { x: 854, y: 0, tip: 34 },
  54: { x: 854, y: 0, tip: 58, drop: 18 },
  55: { x: 854, y: 0, tip: 82, drop: 64 },
  56: { x: 854, y: 0, tip: 100, drop: 132 },
  57: { x: 854, y: 0, tip: 114, drop: 220 },
};
const R_START = 560;
const R_END = 854;

// Inside the porthole: the rough cube is rebuilt into the clean one.
const WINDOW_KEYS = {
  19: { kind: "sketch", dx: -60 },
  20: { kind: "sketch", dx: -28 },
  21: { kind: "sketch", dx: 0 },
  22: { kind: "sketch", dx: 0 },
  23: { kind: "sketch", noGuides: true, marks: true },
  24: { kind: "clean", thin: true },
  25: { kind: "clean", marks: true },
  26: { kind: "clean", fill: 1 },
  27: { kind: "clean", fill: 2, marks: true },
  28: { kind: "clean", fill: 3 },
  29: { kind: "clean", fill: 3, s: 1.14 },
  30: { kind: "clean", fill: 3, s: 0.97 },
  31: { kind: "clean", fill: 3 },
  32: { kind: "clean", fill: 3 },
  33: { kind: "clean", fill: 3, dx: 24 },
  34: { kind: "clean", fill: 3, dx: 56 },
  35: { kind: "clean", fill: 3, dx: 92 },
};

// Machine squash/stretch & bumps (anchored at its base).
const MACHINE_KEYS = {
  14: { sx: 1.015, sy: 0.98 },
  15: { sx: 1.03, sy: 0.96 },
  16: { sx: 1.035, sy: 0.955 },
  17: { sx: 0.975, sy: 1.035, ty: -2 },
  18: { sx: 1.01, sy: 0.99 },
  22: { ty: -5, sx: 0.985, sy: 1.02 },
  23: { sx: 1.025, sy: 0.965 },
  26: { ty: -5, sx: 0.985, sy: 1.02 },
  27: { sx: 1.025, sy: 0.965 },
  30: { ty: -6, sx: 0.98, sy: 1.025 },
  31: { sx: 1.03, sy: 0.96 },
  32: { sx: 1.01, sy: 0.99 },
  35: { sx: 0.98, sy: 1.025, ty: -1 },
  36: { sx: 1.02, sy: 0.975 },
  41: { sx: 1.008, sy: 0.992 },
};

const FLAP_L = { 16: -18, 17: -28, 18: -30, 19: -20, 20: 9, 21: -4, 22: 1 };
const FLAP_R = { 35: -18, 36: -30, 37: -26, 38: -10, 39: 8, 40: -3, 41: 1 };
const LAMP_ON = { 37: 1, 38: 1, 40: 1, 41: 1, 42: 1 };
const LAMP_RAYS = { 37: 1, 40: 1, 41: 1 };

// Gear: slow idle tick, fast spin while building; 360° per loop exactly.
const gearAngle = (f) => 3 * f + 15 * Math.min(Math.max(f - 20, 0), 12);

// Belt travel (spacing divides each belt's total travel → seamless).
const L_TRAVEL = L_END - L_START; // 260
const R_TRAVEL = R_END - R_START; // 294
const L_TICK = L_TRAVEL / 10;
const R_TICK = R_TRAVEL / 11;

function beltPhaseL(f) {
  if (f >= 3 && f <= 19) return SKETCH_KEYS[f].x - L_START;
  return f > 19 && f < 52 ? L_TRAVEL : 0;
}
function beltPhaseR(f) {
  if (f >= 34 && f <= 51) return PRODUCT_KEYS[f].x - R_START;
  return f > 51 ? R_TRAVEL : 0;
}

function stateAt(f) {
  return {
    sketch: SKETCH_KEYS[f] || null,
    product: PRODUCT_KEYS[f] || null,
    win: WINDOW_KEYS[f] || null,
    machine: MACHINE_KEYS[f] || null,
    flapL: FLAP_L[f] || 0,
    flapR: FLAP_R[f] || 0,
    lamp: !!LAMP_ON[f],
    rays: !!LAMP_RAYS[f],
    gear: gearAngle(f),
    phaseL: beltPhaseL(f),
    phaseR: beltPhaseR(f),
  };
}

// Static composition for reduced motion: the whole story at once.
const POSTER = {
  sketch: { x: 236, y: 0 },
  product: { x: 760, y: 0 },
  win: { kind: "clean", fill: 3 },
  machine: null,
  flapL: 0,
  flapR: 0,
  lamp: true,
  rays: false,
  gear: 0,
  phaseL: 0,
  phaseR: 0,
};

/* ================================================================== */
/* Clock                                                               */
/* ================================================================== */

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

// Frame and boil are derived from absolute elapsed time (no accumulation),
// so the loop cannot drift. Changing speed rebases the clock in place.
function useClock(active, speed, boilEnabled) {
  const [tick, setTick] = useState({ frame: 0, boil: 0 });
  const clock = useRef({ origin: 0, pos: 0, speed });

  useEffect(() => {
    if (!active) {
      setTick({ frame: 0, boil: 0 });
      return;
    }
    const c = clock.current;
    const now = performance.now();
    // keep the current frame position when speed changes
    c.origin = now - (c.pos / (FPS * speed)) * 1000;
    c.speed = speed;
    const boilOrigin = now;
    let raf;
    const loop = (t) => {
      const pos = ((Math.max(0, t - c.origin) / 1000) * FPS * speed) % FRAMES;
      c.pos = pos;
      const frame = Math.floor(pos);
      const boil = boilEnabled
        ? Math.floor((Math.max(0, t - boilOrigin) / 1000) * BOIL_RATE) % BOIL_VERSIONS
        : 0;
      setTick((p) => (p.frame === frame && p.boil === boil ? p : { frame, boil }));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, speed, boilEnabled]);

  return tick;
}

/* ================================================================== */
/* Drawing pieces                                                      */
/* ================================================================== */

const ink = (w = W_OUT) => ({
  stroke: C.ink,
  strokeWidth: w,
  strokeLinejoin: "round",
  strokeLinecap: "round",
});

const Ell = ({ e, fill, w = W_OUT }) => (
  <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={fill} {...ink(w)} />
);

function SketchCard({ d }) {
  return (
    <g>
      <path d={d.paper} fill={C.paper} {...ink()} />
      <path d={d.paperFold} fill={C.paperShade} {...ink(W_IN)} />
      {d.guides.map((p, i) => (
        <path key={i} d={p} fill="none" stroke={C.pencil} strokeWidth={W_GUIDE} strokeLinecap="round" />
      ))}
      {d.sketch.map((p, i) => (
        <path key={i} d={p} fill="none" stroke={C.graphite} strokeWidth={W_SKETCH} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </g>
  );
}

function ProductCard({ d }) {
  const c = d.cardCube;
  return (
    <g>
      <path d={d.card} fill={C.card} />
      <path d={d.band} fill={C.amber} />
      <path d={d.bandLine} fill="none" {...ink(W_IN)} />
      {CARD_DOTS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.6} fill={C.card} />
      ))}
      <path d={c.top} fill={C.amberLight} />
      <path d={c.left} fill={C.amber} />
      <path d={c.right} fill={C.amberDark} />
      <path d={c.inner} fill="none" {...ink(W_IN)} />
      <path d={c.outline} fill="none" {...ink(W_IN + 0.4)} />
      <path d={d.card} fill="none" {...ink()} />
    </g>
  );
}

function cardTransform(k) {
  const { x, y = 0, r = 0, sx = 1, sy = 1, tip = 0, drop = 0 } = k;
  const inner = `translate(${x} ${BELT_TOP + y}) rotate(${r}) scale(${sx * CARD_SCALE} ${sy * CARD_SCALE}) translate(0 -42)`;
  return tip ? `translate(0 ${drop}) rotate(${tip} ${TIP_PIVOT[0]} ${TIP_PIVOT[1]}) ${inner}` : inner;
}

function BeltTicks({ span, spacing, phase, clip }) {
  const [a, b] = span;
  const len = b - a;
  const n = Math.ceil(len / spacing) + 1;
  const off = ((phase % spacing) + spacing) % spacing;
  const ticks = [];
  for (let i = -1; i < n; i++) {
    const x = a + i * spacing + off;
    ticks.push(<line key={i} x1={x} y1={210} x2={x - 2} y2={224} stroke={C.beltMark} strokeWidth={2.6} strokeLinecap="round" />);
  }
  return <g clipPath={`url(#${clip})`}>{ticks}</g>;
}

function Roller({ e, angle }) {
  const t = (angle * Math.PI) / 180;
  const dx = Math.cos(t) * (e.rx - 1.5);
  const dy = Math.sin(t) * (e.rx - 1.5);
  return (
    <g>
      <Ell e={e} fill={C.grayLight} w={W_IN} />
      <line x1={e.cx - dx} y1={e.cy - dy} x2={e.cx + dx} y2={e.cy + dy} {...ink(2.6)} />
    </g>
  );
}

function WindowContent({ d, win }) {
  if (!win) return null;
  const { kind, dx = 0, s = 1, fill = 0, thin, noGuides, marks } = win;
  const cube = d.winCube;
  return (
    <g transform={`translate(${WINDOW.cx + dx} ${WINDOW.cy - 3}) scale(${s * 1.08})`}>
      {kind === "sketch" ? (
        <g>
          {!noGuides &&
            d.winGuides.map((p, i) => (
              <path key={i} d={p} fill="none" stroke={C.pencil} strokeWidth={W_GUIDE} strokeLinecap="round" />
            ))}
          {d.winSketch.map((p, i) => (
            <path key={i} d={p} fill="none" stroke={C.graphite} strokeWidth={W_SKETCH} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </g>
      ) : (
        <g>
          {fill >= 1 && <path d={cube.top} fill={C.amberLight} />}
          {fill >= 2 && <path d={cube.left} fill={C.amber} />}
          {fill >= 3 && <path d={cube.right} fill={C.amberDark} />}
          <path d={cube.inner} fill="none" {...ink(thin ? 2.6 : W_IN)} />
          <path d={cube.outline} fill="none" {...ink(thin ? 2.8 : W_IN + 0.4)} />
        </g>
      )}
      {marks && (
        <g {...ink(2.8)}>
          <line x1={-27} y1={-25} x2={-33} y2={-31} />
          <line x1={-17} y1={-31} x2={-19} y2={-38} />
          <line x1={27} y1={-25} x2={33} y2={-31} />
        </g>
      )}
    </g>
  );
}

/* ================================================================== */
/* Component                                                           */
/* ================================================================== */

export default function FoundryLoadingHorizontal({
  width = 640,
  speed = 1,
  label = "Loading",
  className,
  style,
  frame: pinnedFrame,
  boilEnabled = true,
  reducedMotion,
}) {
  const osReduced = usePrefersReducedMotion();
  const reduced = reducedMotion ?? osReduced;
  const pinned = pinnedFrame != null;
  const animate = !reduced && !pinned && speed > 0;
  const tick = useClock(animate, speed > 0 ? speed : 1, boilEnabled);

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (n) => `flh-${uid}-${n}`;

  let frame, boil, st;
  if (pinned) {
    frame = ((Math.floor(pinnedFrame) % FRAMES) + FRAMES) % FRAMES;
    boil = boilEnabled ? Math.floor(frame / 2) % BOIL_VERSIONS : 0;
    st = stateAt(frame);
  } else if (reduced) {
    boil = 0;
    st = POSTER;
  } else {
    frame = tick.frame;
    boil = boilEnabled ? tick.boil : 0;
    st = stateAt(frame);
  }

  const d = DRAWINGS[boil];
  const m = st.machine || {};
  const msx = m.sx || 1;
  const msy = m.sy || 1;
  const machineT = `translate(${MACHINE_BASE[0]} ${MACHINE_BASE[1] + (m.ty || 0)}) scale(${msx} ${msy}) translate(${-MACHINE_BASE[0]} ${-MACHINE_BASE[1]})`;
  const rollerL = (st.phaseL * 360 * 4) / L_TRAVEL;
  const rollerR = (st.phaseR * 360 * 4) / R_TRAVEL;

  const legsAndBelts = useMemo(
    () => (
      <g>
        {d.legs.map((p, i) => (
          <path key={i} d={p} fill={C.woodDark} {...ink(W_IN)} />
        ))}
        <path d={d.beltL} fill={C.belt} />
        <path d={d.beltR} fill={C.belt} />
      </g>
    ),
    [d]
  );

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      width={width}
      role="img"
      aria-label={label}
      className={className}
      style={{ display: "block", height: "auto", maxWidth: "100%", overflow: "hidden", background: "transparent", ...style }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <clipPath id={id("bl")}>
          <path d={d.beltL} />
        </clipPath>
        <clipPath id={id("br")}>
          <path d={d.beltR} />
        </clipPath>
        <clipPath id={id("body")}>
          <path d={d.body} />
        </clipPath>
        <clipPath id={id("win")}>
          <ellipse cx={d.windowIn.cx} cy={d.windowIn.cy} rx={d.windowIn.rx} ry={d.windowIn.ry} />
        </clipPath>
      </defs>

      {/* Conveyors */}
      {legsAndBelts}
      <BeltTicks span={BELT_L_SPAN} spacing={L_TICK} phase={st.phaseL} clip={id("bl")} />
      <BeltTicks span={BELT_R_SPAN} spacing={R_TICK} phase={st.phaseR} clip={id("br")} />
      <path d={d.beltL} fill="none" {...ink()} />
      <path d={d.beltR} fill="none" {...ink()} />
      <Roller e={d.rollers[0]} angle={rollerL} />
      <Roller e={d.rollers[1]} angle={rollerR} />

      {/* Cards (pass behind the machine body) */}
      {st.sketch && (
        <g transform={cardTransform(st.sketch)}>
          <SketchCard d={d} />
        </g>
      )}
      {st.product && (
        <g transform={cardTransform(st.product)}>
          <ProductCard d={d} />
        </g>
      )}

      {/* Machine */}
      <g transform={machineT}>
        <g transform={`rotate(${st.gear} ${GEAR_CENTER[0]} ${GEAR_CENTER[1]}) translate(${GEAR_CENTER[0]} ${GEAR_CENTER[1]})`}>
          <path d={d.gear} fill={C.grayLight} {...ink(W_IN)} />
        </g>
        {d.feet.map((p, i) => (
          <path key={i} d={p} fill={C.grayDark} {...ink(W_IN)} />
        ))}

        <path d={d.body} fill={C.gray} />
        <g clipPath={`url(#${id("body")})`}>
          <path d={d.bodyLow} fill={C.grayLow} />
          <path d={d.bodyDark} fill={C.grayDark} />
        </g>
        <path d={d.seam} fill="none" {...ink(W_IN)} />
        <path d={d.body} fill="none" {...ink()} />

        {d.bolts.map((e, i) => (
          <ellipse key={i} cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={C.ink} />
        ))}

        {/* Mouths with leather flaps */}
        <path d={d.mouthL} fill={C.mouth} {...ink(W_IN)} />
        <path d={d.mouthR} fill={C.mouth} {...ink(W_IN)} />
        {d.flapsL.map((p, i) => (
          <path key={i} d={p} transform={`rotate(${st.flapL * (i ? 0.85 : 1)} ${FLAP_PIVOTS_L[i]} ${FLAP_TOP_Y})`} fill={C.woodDark} {...ink(2.8)} />
        ))}
        {d.flapsR.map((p, i) => (
          <path key={i} d={p} transform={`rotate(${st.flapR * (i ? 1 : 0.85)} ${FLAP_PIVOTS_R[i]} ${FLAP_TOP_Y})`} fill={C.woodDark} {...ink(2.8)} />
        ))}

        {/* Porthole */}
        <Ell e={d.windowRing} fill={C.grayLight} />
        <Ell e={d.windowIn} fill={C.windowFill} w={W_IN} />
        <g clipPath={`url(#${id("win")})`}>
          <path d={d.shelf} fill="none" stroke={C.pencil} strokeWidth={W_IN} strokeLinecap="round" />
          <WindowContent d={d} win={st.win} />
        </g>

        {/* Wooden cap, lamp, grain */}
        <path d={d.lamp} fill={st.lamp ? C.amberLight : C.lampOff} {...ink(W_IN)} />
        <path d={d.cap} fill={C.wood} {...ink()} />
        {d.grain.map((p, i) => (
          <path key={i} d={p} fill="none" {...ink(2.6)} />
        ))}
        {st.rays && (
          <g {...ink(W_IN)}>
            {[-150, -90, -30].map((deg) => {
              const t = (deg * Math.PI) / 180;
              const wv = boil * 1.5;
              return (
                <line
                  key={deg}
                  x1={LAMP_CENTER[0] + Math.cos(t) * (22 + wv)}
                  y1={LAMP_CENTER[1] + Math.sin(t) * (22 + wv)}
                  x2={LAMP_CENTER[0] + Math.cos(t) * 34}
                  y2={LAMP_CENTER[1] + Math.sin(t) * 34}
                />
              );
            })}
          </g>
        )}
      </g>
    </svg>
  );
}

FoundryLoadingHorizontal.FRAMES = FRAMES;
FoundryLoadingHorizontal.FPS = FPS;
