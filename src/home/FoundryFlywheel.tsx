import { useEffect, useState } from "react";

export type FlywheelNodeId = "core" | "alloy" | "live" | "pass" | "creator" | "complete";

export const FLYWHEEL_CALLOUTS: Record<FlywheelNodeId, string> = {
  core: "Free Core: one account to build, host, playtest, and sell.",
  alloy: "Alloy Suite: team rooms, Amity AI, and review portals ship builds into Live.",
  live: "Live Suite: streams and replays bring players into Glint.",
  pass: "Player Pass: unlimited Glint play and ad-free streams turn viewers into fans.",
  creator: "Creator Suite: sells games, tools, and courses, feeding telemetry and feedback back to Alloy.",
  complete: "Foundry Complete: all 4 suites for $39/mo, with Commerce and Live fees at 3%."
};

type Point = { x: number; y: number };

/** Deterministic PRNG (Mulberry32) so each cel is hand-varied yet identical across SSR & hydration. */
function makeRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fmt = (n: number) => n.toFixed(1);

/** Smooth Catmull-Rom to cubic Bezier SVG path through organic hand-drawn waypoints. */
function smoothPath(pts: Point[], closed = false): string {
  if (pts.length < 2) return "";
  const at = (i: number) =>
    closed
      ? pts[((i % pts.length) + pts.length) % pts.length]
      : pts[Math.max(0, Math.min(pts.length - 1, i))];
  const segs = closed ? pts.length : pts.length - 1;
  let d = `M${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2.x)} ${fmt(p2.y)}`;
  }
  return closed ? `${d} Z` : d;
}

interface InkLoop {
  fill: string;
  outline: string;
  outlineWidth: number;
  pressure: string;
  pressureWidth: number;
  stray: string;
  strayWidth: number;
  innerRing?: string;
}

/** Generates a single hand-traced ink circle cel:
 * - organic contour drift (shifts subtly per cel like re-traced animation paper)
 * - natural pen start/end overdraw tail
 * - a heavier dip-pen pressure zone AND a lighter stray double-trace arc in random spots per cel. */
function buildInkLoop(
  cx: number,
  cy: number,
  r: number,
  seed: number,
  withInnerRing = false
): InkLoop {
  const rng = makeRng(seed);
  const steps = 16;

  // Low-frequency harmonics give genuine hand-drawn contour variance without jagged noise.
  const h2a = (rng() - 0.5) * 3.4;
  const h2p = rng() * Math.PI * 2;
  const h3a = (rng() - 0.5) * 2.6;
  const h3p = rng() * Math.PI * 2;
  const h5a = (rng() - 0.5) * 1.4;
  const h5p = rng() * Math.PI * 2;
  const startAngle = rng() * Math.PI * 2;

  const sample = (theta: number, radiusOffset = 0, jitter = 0.75): Point => {
    const dr =
      radiusOffset +
      h2a * Math.sin(2 * theta + h2p) +
      h3a * Math.sin(3 * theta + h3p) +
      h5a * Math.sin(5 * theta + h5p) +
      (rng() - 0.5) * jitter;
    return {
      x: cx + (r + dr) * Math.cos(theta),
      y: cy + (r + dr) * Math.sin(theta)
    };
  };

  // Closed organic silhouette for the fill disc
  const fillPts: Point[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = startAngle + (i / steps) * Math.PI * 2;
    fillPts.push(sample(theta, 0, 0.55));
  }

  // Open stroke that overdraws ~35deg past the start point, drifting slightly off-line like a real pen lift
  const overSteps = 2;
  const outlinePts: Point[] = fillPts.map((pt, idx) => ({
    x: pt.x + (rng() - 0.5) * (idx === 0 ? 1.6 : 0.9),
    y: pt.y + (rng() - 0.5) * (idx === 0 ? 1.6 : 0.9)
  }));
  for (let i = 0; i <= overSteps; i++) {
    const theta = startAngle + (i / steps) * Math.PI * 2;
    const lift = (i + 1) * 1.25;
    outlinePts.push(sample(theta, lift * (rng() > 0.45 ? 1 : -0.9), 0.9));
  }

  // Variable pen-pressure pass: a thicker ink push covering 3-5 segments in a cel-unique spot
  const pStart = Math.floor(rng() * steps);
  const pLen = 3 + Math.floor(rng() * 3);
  const pressurePts: Point[] = [];
  for (let i = 0; i <= pLen; i++) {
    const base = fillPts[(pStart + i) % steps];
    pressurePts.push({
      x: base.x + (rng() - 0.5) * 1.6,
      y: base.y + (rng() - 0.5) * 1.6
    });
  }

  // Stray hand-trace line: a thinner slightly off-register ink sketch arc in another random spot
  const sStart = (pStart + 6 + Math.floor(rng() * 5)) % steps;
  const sLen = 3 + Math.floor(rng() * 3);
  const strayDir = rng() > 0.5 ? 1 : -1;
  const strayPts: Point[] = [];
  for (let i = 0; i <= sLen; i++) {
    const theta = startAngle + (((sStart + i) % steps) / steps) * Math.PI * 2;
    strayPts.push(sample(theta, strayDir * (1.8 + rng() * 1.4), 0.9));
  }

  let innerRing: string | undefined;
  if (withInnerRing) {
    const innerPts: Point[] = [];
    const innerStart = rng() * Math.PI * 2;
    for (let i = 0; i <= steps + 1; i++) {
      const theta = innerStart + (i / steps) * Math.PI * 2;
      innerPts.push(sample(theta, -6.5 + (i === steps + 1 ? 1.8 : 0), 1.1));
    }
    innerRing = smoothPath(innerPts, false);
  }

  return {
    fill: smoothPath(fillPts, true),
    outline: smoothPath(outlinePts, false),
    outlineWidth: 1.7 + rng() * 0.55,
    pressure: smoothPath(pressurePts, false),
    pressureWidth: 2.9 + rng() * 0.9,
    stray: smoothPath(strayPts, false),
    strayWidth: 1.0 + rng() * 0.4,
    innerRing
  };
}

interface InkArc {
  body: string;
  bodyWidth: number;
  head: string;
  headWidth: number;
}

/** Generates a hand-traced clockwise curved arrow along the flywheel perimeter. */
function buildInkArc(
  cx: number,
  cy: number,
  r: number,
  degStart: number,
  degEnd: number,
  seed: number
): InkArc {
  const rng = makeRng(seed);
  const a0 = (degStart * Math.PI) / 180;
  const a1 = (degEnd * Math.PI) / 180;
  const steps = 7;
  const bow = (rng() - 0.5) * 3.6;

  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const midWeight = Math.sin(t * Math.PI);
    const dr = bow * midWeight + (rng() - 0.5) * 1.5;
    pts.push({
      x: cx + (r + dr) * Math.cos(a),
      y: cy + (r + dr) * Math.sin(a)
    });
  }

  // Hand-drawn arrowhead at the end tangent (slightly asymmetric wings per cel)
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dir = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  const w1Len = 9.5 + rng() * 2.8;
  const w2Len = 9.5 + rng() * 2.8;
  const w1Ang = dir + Math.PI - (0.42 + rng() * 0.16);
  const w2Ang = dir + Math.PI + (0.42 + rng() * 0.16);
  const w1 = { x: tip.x + Math.cos(w1Ang) * w1Len, y: tip.y + Math.sin(w1Ang) * w1Len };
  const w2 = { x: tip.x + Math.cos(w2Ang) * w2Len, y: tip.y + Math.sin(w2Ang) * w2Len };

  return {
    body: smoothPath(pts, false),
    bodyWidth: 1.65 + rng() * 0.5,
    head: `M${fmt(w1.x)} ${fmt(w1.y)} L${fmt(tip.x)} ${fmt(tip.y)} L${fmt(w2.x)} ${fmt(w2.y)}`,
    headWidth: 1.7 + rng() * 0.45
  };
}

interface InkSpoke {
  halo: string;
  dashes: { d: string; width: number }[];
  head: string;
}

/** Generates individually hand-drawn ink dashes + arrowhead pointing into Free Core. */
function buildInkSpoke(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number
): InkSpoke {
  const rng = makeRng(seed);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const dashCount = 4;
  const dashes: { d: string; width: number }[] = [];
  for (let i = 0; i < dashCount; i++) {
    const t0 = i / dashCount + 0.03 + (rng() - 0.5) * 0.035;
    const t1 = (i + 1) / dashCount - 0.09 + (rng() - 0.5) * 0.035;
    const tm = (t0 + t1) / 2;
    const o0 = (rng() - 0.5) * 2.0;
    const om = (rng() - 0.5) * 2.2;
    const o1 = (rng() - 0.5) * 2.0;
    const p0 = { x: x0 + dx * t0 + px * o0, y: y0 + dy * t0 + py * o0 };
    const pm = { x: x0 + dx * tm + px * om, y: y0 + dy * tm + py * om };
    const p1 = { x: x0 + dx * t1 + px * o1, y: y0 + dy * t1 + py * o1 };
    dashes.push({
      d: `M${fmt(p0.x)} ${fmt(p0.y)} Q${fmt(pm.x)} ${fmt(pm.y)} ${fmt(p1.x)} ${fmt(p1.y)}`,
      width: 1.65 + rng() * 0.55
    });
  }

  const tip = { x: x1 + px * (rng() - 0.5) * 1.4, y: y1 + py * (rng() - 0.5) * 1.4 };
  const dir = Math.atan2(dy, dx);
  const w1Len = 7.5 + rng() * 2.0;
  const w2Len = 7.5 + rng() * 2.0;
  const w1Ang = dir + Math.PI - (0.48 + rng() * 0.14);
  const w2Ang = dir + Math.PI + (0.48 + rng() * 0.14);
  const w1 = { x: tip.x + Math.cos(w1Ang) * w1Len, y: tip.y + Math.sin(w1Ang) * w1Len };
  const w2 = { x: tip.x + Math.cos(w2Ang) * w2Len, y: tip.y + Math.sin(w2Ang) * w2Len };

  return {
    halo: `M${fmt(x0)} ${fmt(y0)} L${fmt(tip.x)} ${fmt(tip.y)}`,
    dashes,
    head: `M${fmt(w1.x)} ${fmt(w1.y)} L${fmt(tip.x)} ${fmt(tip.y)} L${fmt(w2.x)} ${fmt(w2.y)}`
  };
}

/** Generates a subtle hand-drawn perimeter ring cel for Foundry Complete. */
function buildInkRing(cx: number, cy: number, r: number, seed: number): string {
  const rng = makeRng(seed);
  const steps = 24;
  const h2a = (rng() - 0.5) * 3.0;
  const h2p = rng() * Math.PI * 2;
  const h3a = (rng() - 0.5) * 2.2;
  const h3p = rng() * Math.PI * 2;
  const start = rng() * Math.PI * 2;
  const pts: Point[] = [];
  for (let i = 0; i <= steps + 1; i++) {
    const theta = start + (i / steps) * Math.PI * 2;
    const dr =
      h2a * Math.sin(2 * theta + h2p) +
      h3a * Math.sin(3 * theta + h3p) +
      (rng() - 0.5) * 1.4;
    pts.push({
      x: cx + (r + dr) * Math.cos(theta),
      y: cy + (r + dr) * Math.sin(theta)
    });
  }
  return smoothPath(pts, false);
}

interface FlywheelCel {
  ring: string;
  arcs: { al: InkArc; lp: InkArc; pc: InkArc; ca: InkArc };
  spokes: { alloy: InkSpoke; live: InkSpoke; pass: InkSpoke; creator: InkSpoke };
  nodes: {
    alloy: InkLoop;
    live: InkLoop;
    pass: InkLoop;
    creator: InkLoop;
    core: InkLoop;
  };
}

function buildCel(index: number): FlywheelCel {
  const s = (index + 1) * 997;
  return {
    ring: buildInkRing(300, 300, 210, s + 1),
    arcs: {
      al: buildInkArc(300, 300, 210, -66, -24, s + 11),
      lp: buildInkArc(300, 300, 210, 24, 66, s + 23),
      pc: buildInkArc(300, 300, 210, 114, 156, s + 37),
      ca: buildInkArc(300, 300, 210, 204, 246, s + 53)
    },
    spokes: {
      alloy: buildInkSpoke(300, 162, 300, 215, s + 71),
      live: buildInkSpoke(438, 300, 385, 300, s + 83),
      pass: buildInkSpoke(300, 438, 300, 385, s + 97),
      creator: buildInkSpoke(162, 300, 215, 300, s + 109)
    },
    nodes: {
      alloy: buildInkLoop(300, 90, 66, s + 131),
      live: buildInkLoop(510, 300, 66, s + 149),
      pass: buildInkLoop(300, 510, 66, s + 167),
      creator: buildInkLoop(90, 300, 66, s + 181),
      core: buildInkLoop(300, 300, 78, s + 199, true)
    }
  };
}

/** 3 distinct hand-traced animation cels cycled on 4s (~6 fps), like classic cel animation. */
const FLYWHEEL_CELS: readonly FlywheelCel[] = [buildCel(0), buildCel(1), buildCel(2)];

export function FoundryFlywheel({
  active,
  pinned,
  onHover,
  onLeave,
  onPin
}: {
  active: FlywheelNodeId;
  pinned: FlywheelNodeId;
  onHover: (id: FlywheelNodeId) => void;
  onLeave: () => void;
  onPin: (id: FlywheelNodeId) => void;
}) {
  const [celIndex, setCelIndex] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const motion =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    if (motion?.matches) return;
    const timer = window.setInterval(() => {
      setCelIndex(prev => (prev + 1) % FLYWHEEL_CELS.length);
    }, 170);
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) window.clearInterval(timer);
    };
    motion?.addEventListener?.("change", onMotionChange);
    return () => {
      window.clearInterval(timer);
      motion?.removeEventListener?.("change", onMotionChange);
    };
  }, []);

  const cel = FLYWHEEL_CELS[celIndex];
  const all = active === "complete";
  const on = (a: FlywheelNodeId, b?: FlywheelNodeId) =>
    all || active === a || (b !== undefined && active === b) ? "on" : "";

  const renderArc = (key: string, arc: InkArc, activeClass: string) => {
    const bump = activeClass === "on" ? 0.55 : 0;
    return (
      <g key={key} className={`fw-ar ${activeClass}`}>
        <path className="fw-hl" d={arc.body} />
        <path className="fw-ln" d={arc.body} strokeWidth={arc.bodyWidth + bump} />
        <path className="fw-ln" d={arc.head} strokeWidth={arc.headWidth + bump} />
      </g>
    );
  };

  const renderSpoke = (key: string, spoke: InkSpoke, activeClass: string) => {
    const bump = activeClass === "on" ? 0.55 : 0;
    return (
      <g key={key} className={`fw-sp ${activeClass}`}>
        <path className="fw-hl" d={spoke.halo} />
        {spoke.dashes.map((dash, idx) => (
          <path key={idx} className="fw-ln" d={dash.d} strokeWidth={dash.width + bump} />
        ))}
        <path className="fw-ln" d={spoke.head} strokeWidth={1.85 + bump} />
      </g>
    );
  };

  const renderNode = (
    key: string,
    loop: InkLoop,
    activeClass: string,
    isHub = false
  ) => {
    const bump = activeClass === "on" ? 0.4 : 0;
    return (
      <g key={key} className={`fw-nd${isHub ? " fw-hub" : ""} ${activeClass}`}>
        <path className="fw-fill" d={loop.fill} />
        <path className="fw-ln" d={loop.outline} strokeWidth={loop.outlineWidth + bump} />
        <path
          className="fw-ln fw-pressure"
          d={loop.pressure}
          strokeWidth={loop.pressureWidth + bump}
        />
        <path
          className="fw-ln fw-stray"
          d={loop.stray}
          strokeWidth={loop.strayWidth}
        />
        {loop.innerRing && <path className="fw-ln fw-thin" d={loop.innerRing} />}
      </g>
    );
  };

  return (
    <section className="front-flywheel" aria-label="Foundry platform flywheel">
      <div className="front-flywheel-stage">
        <svg
          className="front-flywheel-svg"
          viewBox="0 0 600 600"
          aria-hidden="true"
          focusable="false"
        >
          <g className={`fw-rg ${all ? "on" : ""}`}>
            <path className="fw-hl" d={cel.ring} />
            <path className="fw-ln" d={cel.ring} />
          </g>

          {/* Hand-traced clockwise arcs */}
          {renderArc("al", cel.arcs.al, on("alloy", "live"))}
          {renderArc("lp", cel.arcs.lp, on("live", "pass"))}
          {renderArc("pc", cel.arcs.pc, on("pass", "creator"))}
          {renderArc("ca", cel.arcs.ca, on("creator", "alloy"))}

          {/* Hand-traced inward dashed spokes */}
          {renderSpoke("s-alloy", cel.spokes.alloy, on("alloy", "core"))}
          {renderSpoke("s-live", cel.spokes.live, on("live", "core"))}
          {renderSpoke("s-pass", cel.spokes.pass, on("pass", "core"))}
          {renderSpoke("s-creator", cel.spokes.creator, on("creator", "core"))}

          {/* Hand-traced cel circles with variable ink thickness & pen overlap */}
          {renderNode("alloy", cel.nodes.alloy, on("alloy"))}
          {renderNode("live", cel.nodes.live, on("live"))}
          {renderNode("pass", cel.nodes.pass, on("pass"))}
          {renderNode("creator", cel.nodes.creator, on("creator"))}
          {renderNode("core", cel.nodes.core, on("core"), true)}
        </svg>

        <span
          className={`fw-arc-label ${on("alloy", "live")}`}
          style={{ left: "82.06%", top: "17.94%" }}
        >
          feeds builds
        </span>
        <span
          className={`fw-arc-label ${on("live", "pass")}`}
          style={{ left: "82.06%", top: "82.06%" }}
        >
          draws audience
        </span>
        <span
          className={`fw-arc-label ${on("pass", "creator")}`}
          style={{ left: "17.94%", top: "82.06%" }}
        >
          builds fans &amp; proof
        </span>
        <span
          className={`fw-arc-label ${on("creator", "alloy")}`}
          style={{ left: "17.94%", top: "17.94%" }}
        >
          telemetry &amp; feedback
        </span>

        <button
          className={`fw-node fw-node-hub ${on("core")}`}
          type="button"
          style={{ left: "50%", top: "50%" }}
          aria-pressed={pinned === "core"}
          onMouseEnter={() => onHover("core")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("core")}
          onBlur={onLeave}
          onClick={() => onPin("core")}
        >
          <span className="fw-nm">Free Core</span>
          <span className="fw-bl">One account. Build, host, test, sell.</span>
          <span className="fw-pr">$0</span>
        </button>

        <button
          className={`fw-node ${on("alloy")}`}
          type="button"
          style={{ left: "50%", top: "15%" }}
          aria-pressed={pinned === "alloy"}
          onMouseEnter={() => onHover("alloy")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("alloy")}
          onBlur={onLeave}
          onClick={() => onPin("alloy")}
        >
          <span className="fw-nm">Alloy Suite</span>
          <span className="fw-bl">Build with teams + AI</span>
          <span className="fw-pr">$15/mo</span>
        </button>

        <button
          className={`fw-node ${on("live")}`}
          type="button"
          style={{ left: "85%", top: "50%" }}
          aria-pressed={pinned === "live"}
          onMouseEnter={() => onHover("live")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("live")}
          onBlur={onLeave}
          onClick={() => onPin("live")}
        >
          <span className="fw-nm">Live Suite</span>
          <span className="fw-bl">Stream &amp; build in public</span>
          <span className="fw-pr">$15/mo</span>
        </button>

        <button
          className={`fw-node ${on("pass")}`}
          type="button"
          style={{ left: "50%", top: "85%" }}
          aria-pressed={pinned === "pass"}
          onMouseEnter={() => onHover("pass")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("pass")}
          onBlur={onLeave}
          onClick={() => onPin("pass")}
        >
          <span className="fw-nm">Player Pass</span>
          <span className="fw-bl">Play on Glint, watch &amp; test</span>
          <span className="fw-pr">$3.99/mo</span>
        </button>

        <button
          className={`fw-node ${on("creator")}`}
          type="button"
          style={{ left: "15%", top: "50%" }}
          aria-pressed={pinned === "creator"}
          onMouseEnter={() => onHover("creator")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("creator")}
          onBlur={onLeave}
          onClick={() => onPin("creator")}
        >
          <span className="fw-nm">Creator Suite</span>
          <span className="fw-bl">Sell games, tools &amp; courses</span>
          <span className="fw-pr">$15/mo</span>
        </button>
      </div>

      <p className="front-flywheel-callout" aria-live="polite">
        {FLYWHEEL_CALLOUTS[active]}
      </p>
    </section>
  );
}
