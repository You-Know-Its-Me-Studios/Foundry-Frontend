import React, { useEffect, useId, useState } from "react";

/**
 * FoundryLoadingIcon
 * A floating pickaxe chipping at a rock — hand-drawn, 12 fps stepped motion
 * with a 3-drawing line boil. One loop = 18 frames = 1.5 s at speed 1.
 *
 * Props
 *   size   number | string   rendered width/height (px if number). Default 96.
 *   speed  number            playback multiplier (2 = twice as fast). Default 1.
 *   label  string            accessible label. Default "Loading".
 *   frame  number            optional: pin to one frame (0–17), e.g. for tests.
 *   className, style         passed to the <svg>.
 *
 * Users with `prefers-reduced-motion: reduce` get a static resting pose.
 */

/* ------------------------------------------------------------------ */
/* Timing                                                              */
/* ------------------------------------------------------------------ */

const FPS = 12;
const FRAMES = 18; // 1.5 s per cycle
const BOIL_EVERY = 2; // new drawing every 2 frames → 6 per second
const BOIL_VERSIONS = 3; // 18 / 2 = 9 changes per loop, 9 % 3 = 0 → seamless

/* ------------------------------------------------------------------ */
/* Palette (flat cartoon colours from the reference)                   */
/* ------------------------------------------------------------------ */

const INK = "currentColor"; // Outlines follow the text colour, so the loader reads in light and dark mode.
const ROCK_MID = "#908e92";
const ROCK_LIGHT = "#adabae";
const ROCK_DARK = "#6f6c6e";
const WOOD = "#b8693a";
const WOOD_DARK = "#97542c";
const METAL = "#a3a3a7";
const METAL_LIGHT = "#e9e9ec";
const LINE = 13; // outline weight in artwork units

/* ------------------------------------------------------------------ */
/* Geometry (artwork units; viewBox below)                             */
/* ------------------------------------------------------------------ */

const VIEWBOX = "110 105 1070 1070";
const PIVOT = [1028, 528]; // near the lower end of the handle
const CONTACT = [708, 650]; // upper-right surface of the rock

// Rock silhouette — smooth closed curve through these points.
const ROCK_PTS = [
  [415, 600], [470, 578], [560, 590], [632, 584], [668, 603], [702, 640],
  [724, 694], [748, 742], [772, 770], [822, 795], [858, 830], [876, 880],
  [882, 940], [900, 985], [898, 1040], [868, 1068], [780, 1080], [650, 1088],
  [520, 1092], [380, 1088], [282, 1082], [205, 1060], [168, 1024], [162, 984],
  [180, 930], [212, 878], [236, 826], [244, 770], [266, 712], [302, 682],
  [352, 660], [384, 630],
];

// Shading regions (clipped to the rock silhouette, so they always follow it).
const ROCK_LIGHT_D =
  "M 120 600 L 760 520 L 742 650 C 700 700 660 735 610 745 C 540 762 460 770 400 778 C 330 788 270 805 140 830 Z";
const ROCK_DARK_D =
  "M 930 760 L 845 812 C 790 840 740 862 712 885 C 680 915 640 950 600 985 C 570 1015 550 1050 525 1130 L 960 1130 Z";

// Little sketch strokes on the rock.
const ROCK_MARKS = [
  "M 306 797 L 356 748",
  "M 616 740 L 668 680",
  "M 230 996 L 274 946",
  "M 786 1034 L 834 980",
];

// Pickaxe, drawn in its resting pose (rotated about PIVOT when animating).
const HANDLE_D =
  "M 858 360 C 895 420 940 490 976 548 C 992 572 1044 572 1064 534 C 1070 518 1066 503 1058 492 C 1020 436 980 378 942 322 Z";
const HANDLE_BAND_D =
  "M 846 342 L 938 312 C 946 330 954 346 962 364 L 872 392 C 862 376 854 360 846 342 Z";
const HANDLE_CAP = { cx: 1022, cy: 532, rx: 44, ry: 25, rot: -38 };
const HANDLE_GRAIN = ["M 918 392 L 950 438", "M 984 452 L 1008 486"];

const PICK_LEFT_D =
  "M 806 262 C 742 292 690 410 692 553 C 712 470 760 392 848 356 Z";
const PICK_RIGHT_D =
  "M 880 212 C 960 178 1060 196 1104 238 C 1112 248 1104 258 1094 256 C 1030 246 962 262 918 300 Z";
const PICK_SHINE_D = "M 742 372 C 750 352 760 336 772 322";
const COLLAR_D =
  "M 788 252 C 780 222 802 196 836 194 L 886 198 C 912 202 924 222 920 248 L 936 300 C 942 326 924 348 898 352 L 850 360 C 822 362 804 346 800 322 Z";
const COLLAR_TOP = { cx: 826, cy: 236, rx: 38, ry: 28, rot: -18 };

// Stone chips (local shapes, centred on 0,0).
const CHIP_SHAPES = [
  "M -30 -18 L 6 -36 L 32 -8 L 14 28 L -22 22 Z",
  "M -22 -16 L 16 -24 L 24 12 L -12 24 Z",
  "M -15 -12 L 14 -10 L 12 14 L -13 12 Z",
];

/* ------------------------------------------------------------------ */
/* Line boil: three slightly different drawings of every contour.      */
/* Points are nudged with deterministic noise, so the same three       */
/* drawings are produced on every render and on the server.            */
/* ------------------------------------------------------------------ */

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

// Jitter every coordinate pair of an absolute-command path string.
function wobblePath(d, seed, amp) {
  const rand = rng(seed);
  return d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_, x, y) => {
    const jx = (rand() - 0.5) * 2 * amp;
    const jy = (rand() - 0.5) * 2 * amp;
    return `${r1(+x + jx)} ${r1(+y + jy)}`;
  });
}

// Closed Catmull-Rom spline through jittered points.
function wobbleBlob(pts, seed, amp) {
  const rand = rng(seed);
  const p = pts.map(([x, y]) => [
    x + (rand() - 0.5) * 2 * amp,
    y + (rand() - 0.5) * 2 * amp,
  ]);
  const n = p.length;
  let d = `M ${r1(p[0][0])} ${r1(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n];
    const p1 = p[i];
    const p2 = p[(i + 1) % n];
    const p3 = p[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d + " Z";
}

function wobbleEllipse(e, seed, amp) {
  const rand = rng(seed);
  const j = () => (rand() - 0.5) * 2 * amp;
  return {
    cx: r1(e.cx + j()),
    cy: r1(e.cy + j()),
    rx: r1(e.rx + j() * 0.6),
    ry: r1(e.ry + j() * 0.6),
    rot: r1(e.rot + j() * 0.8),
  };
}

const DRAWINGS = Array.from({ length: BOIL_VERSIONS }, (_, v) => {
  const s = 101 + v * 977;
  const A = 4.2; // outline wobble
  const a = 3.2; // inner-stroke wobble
  return {
    rock: wobbleBlob(ROCK_PTS, s + 1, A),
    rockLight: wobblePath(ROCK_LIGHT_D, s + 2, 6),
    rockDark: wobblePath(ROCK_DARK_D, s + 3, 6),
    rockMarks: ROCK_MARKS.map((d, i) => wobblePath(d, s + 10 + i, a)),
    handle: wobblePath(HANDLE_D, s + 20, A),
    band: wobblePath(HANDLE_BAND_D, s + 21, a),
    cap: wobbleEllipse(HANDLE_CAP, s + 22, a),
    grain: HANDLE_GRAIN.map((d, i) => wobblePath(d, s + 23 + i, a)),
    pickL: wobblePath(PICK_LEFT_D, s + 30, A),
    pickR: wobblePath(PICK_RIGHT_D, s + 31, A),
    shine: wobblePath(PICK_SHINE_D, s + 32, a),
    collar: wobblePath(COLLAR_D, s + 33, A),
    collarTop: wobbleEllipse(COLLAR_TOP, s + 34, a),
    chips: CHIP_SHAPES.map((d, i) => wobblePath(d, s + 40 + i, 1.6)),
  };
});

/* ------------------------------------------------------------------ */
/* Frame-by-frame timing chart (12 fps, 18 frames)                     */
/* a = rotation (deg) about PIVOT, tx/ty = float offset                */
/* ------------------------------------------------------------------ */

const STRIKE = { a: -16.6, tx: -5, ty: 2 }; // tip lands on CONTACT

const PICK_KEYS = [
  { a: 0, tx: 0, ty: 0 }, //  0 rest
  { a: 3, tx: 1, ty: -2 }, //  1 slow wind-up
  { a: 7.5, tx: 3, ty: -5 }, //  2
  { a: 11.5, tx: 4, ty: -8 }, //  3
  { a: 13.5, tx: 5, ty: -9 }, //  4 hold (anticipation)
  { a: 14, tx: 5, ty: -10 }, //  5 hold
  { a: 14, tx: 5, ty: -10 }, //  6 hold
  { a: 1, tx: 0, ty: -2 }, //  7 whip down (smear frame)
  STRIKE, //  8 CONTACT
  STRIKE, //  9 contact held
  { a: -10, tx: -2, ty: -4 }, // 10 rebound
  { a: -1, tx: 1, ty: -10 }, // 11 bounce up
  { a: 5, tx: 2, ty: -12 }, // 12 overshoot
  { a: 6, tx: 2, ty: -10 }, // 13
  { a: 3, tx: 1, ty: -5 }, // 14 settle
  { a: 0.5, tx: 0, ty: -1 }, // 15
  { a: -1, tx: 0, ty: 1 }, // 16 tiny dip
  { a: -0.5, tx: 0, ty: 0 }, // 17 → loops into 0
];

// Rock shudder (small, rock stays put overall).
const ROCK_KEYS = {
  8: { x: -6, y: 4, r: -0.8 },
  9: { x: 5, y: -2, r: 0.6 },
  10: { x: -3, y: 1, r: -0.3 },
  11: { x: 1, y: 0, r: 0 },
};

// Chips: per chip, positions relative to CONTACT for frames 8..13.
const CHIP_KEYS = [
  // [dx, dy, rot, scale]
  [[10, -14, 0, 0.9], [44, -66, 40, 1], [76, -96, 90, 1], [102, -102, 140, 0.9], [124, -84, 190, 0.75], [140, -50, 230, 0.5]],
  [[6, -6, 0, 0.9], [-18, -60, -30, 1], [-36, -92, -80, 1], [-50, -100, -120, 0.85], [-60, -80, -170, 0.7], [-66, -44, -210, 0.45]],
  [[14, 2, 0, 0.9], [62, -26, 50, 1], [104, -36, 110, 1], [138, -28, 160, 0.85], [164, -6, 210, 0.65]],
];

// Impact marks: short dashes radiating from the contact point.
const MARK_ANGLES = [-120, -42, -8];
const MARK_KEYS = {
  8: { r0: 52, r1: 112, w: 1 },
  9: { r0: 70, r1: 134, w: 1 },
  10: { r0: 112, r1: 146, w: 0.75 },
};

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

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

function useStepFrame(fps, frames, active) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active || !(fps > 0)) {
      setFrame(0);
      return;
    }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const f = Math.floor((Math.max(0, now - start) / 1000) * fps) % frames;
      setFrame((prev) => (prev === f ? prev : f));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fps, frames, active]);
  return frame;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function FoundryLoadingIcon({
  size = 96,
  speed = 1,
  label = "Loading",
  frame: pinnedFrame,
  boilEnabled = true,
  className,
  style,
}) {
  const reduced = usePrefersReducedMotion();
  const animate = !reduced && speed > 0 && pinnedFrame == null;
  const liveFrame = useStepFrame(FPS * speed, FRAMES, animate);
  const frame = pinnedFrame != null ? ((pinnedFrame % FRAMES) + FRAMES) % FRAMES : liveFrame;
  const clipId = `foundry-rock-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const dr = DRAWINGS[boilEnabled ? Math.floor(frame / BOIL_EVERY) % BOIL_VERSIONS : 0];
  const pick = PICK_KEYS[frame];
  const rock = ROCK_KEYS[frame] || { x: 0, y: 0, r: 0 };
  const marks = MARK_KEYS[frame];
  const chipStep = frame - 8;

  const stroke = { stroke: INK, strokeWidth: LINE, strokeLinejoin: "round", strokeLinecap: "round" };
  const ellipse = (e, fill) => (
    <ellipse
      cx={e.cx}
      cy={e.cy}
      rx={e.rx}
      ry={e.ry}
      transform={`rotate(${e.rot} ${e.cx} ${e.cy})`}
      fill={fill}
      {...stroke}
    />
  );

  return (
    <svg
      viewBox={VIEWBOX}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={className}
      style={{ display: "inline-block", overflow: "visible", background: "transparent", ...style }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={dr.rock} />
        </clipPath>
      </defs>

      {/* Rock */}
      <g transform={`translate(${rock.x} ${rock.y}) rotate(${rock.r} 530 1080)`}>
        <path d={dr.rock} fill={ROCK_MID} />
        <g clipPath={`url(#${clipId})`}>
          <path d={dr.rockLight} fill={ROCK_LIGHT} />
          <path d={dr.rockDark} fill={ROCK_DARK} />
        </g>
        <path d={dr.rock} fill="none" {...stroke} />
        {dr.rockMarks.map((d, i) => (
          <path key={i} d={d} fill="none" {...stroke} strokeWidth={LINE * 0.8} />
        ))}
      </g>

      {/* Impact marks */}
      {marks &&
        MARK_ANGLES.map((deg, i) => {
          const t = (deg * Math.PI) / 180;
          const wob = ((frame + i) % 3) * 3 - 3;
          return (
            <line
              key={i}
              x1={CONTACT[0] + Math.cos(t) * marks.r0}
              y1={CONTACT[1] + Math.sin(t) * marks.r0 + wob}
              x2={CONTACT[0] + Math.cos(t) * (marks.r1 + wob)}
              y2={CONTACT[1] + Math.sin(t) * (marks.r1 + wob)}
              stroke={INK}
              strokeWidth={LINE * marks.w}
              strokeLinecap="round"
            />
          );
        })}

      {/* Stone chips */}
      {chipStep >= 0 &&
        CHIP_KEYS.map((keys, i) => {
          const k = keys[chipStep];
          if (!k) return null;
          const [dx, dy, rot, sc] = k;
          return (
            <path
              key={i}
              d={dr.chips[i]}
              transform={`translate(${CONTACT[0] + dx} ${CONTACT[1] + dy}) rotate(${rot}) scale(${sc})`}
              fill={ROCK_LIGHT}
              {...stroke}
              strokeWidth={LINE * 0.8}
            />
          );
        })}

      {/* Pickaxe — pivots about the lower end of the handle */}
      <g transform={`translate(${pick.tx} ${pick.ty}) rotate(${pick.a} ${PIVOT[0]} ${PIVOT[1]})`}>
        <path d={dr.handle} fill={WOOD} {...stroke} />
        <path d={dr.band} fill={WOOD_DARK} {...stroke} strokeWidth={LINE * 0.8} />
        {dr.grain.map((d, i) => (
          <path key={i} d={d} fill="none" {...stroke} strokeWidth={LINE * 0.75} />
        ))}
        {ellipse(dr.cap, WOOD)}
        <path d={dr.pickL} fill={METAL} {...stroke} />
        <path d={dr.pickR} fill={METAL} {...stroke} />
        <path d={dr.shine} fill="none" stroke={METAL_LIGHT} strokeWidth={LINE * 1.1} strokeLinecap="round" />
        <path d={dr.collar} fill={METAL} {...stroke} />
        {ellipse(dr.collarTop, WOOD)}
      </g>
    </svg>
  );
}

// Exposed for previews/tests.
FoundryLoadingIcon.FRAMES = FRAMES;
FoundryLoadingIcon.FPS = FPS;
