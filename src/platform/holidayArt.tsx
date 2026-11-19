import type { CSSProperties, ReactNode } from "react";
import type { HolidayTheme } from "./holiday";
import styles from "./Holiday.module.css";

/** Hand-inked holiday artwork in the workshop style: ink outlines (`--outline`) over the
 * Foundry palette. Every piece is decorative; the components that place it keep it out of
 * content and away from pointer events. */
export const INK = "var(--outline)";
export const C = {
  red: "var(--foundry-accent)",
  amber: "var(--amber-fill)",
  gold: "var(--amber-light)",
  wood: "var(--wood)",
  woodDark: "var(--wood-dark)",
  blue: "var(--pin-blue)",
  green: "#4f7d4c",
  pine: "#36633f",
  pineDark: "#274a30",
  pink: "#e8a3ab",
  rose: "#c9455c",
  orange: "#d9772b",
  cream: "#f8f1e1",
  snow: "#ffffff",
  coal: "#231c17",
  wire: "#24402f",
  violet: "#7a52a8",
  witch: "#3e2c55",
  bat: "#2b2233",
  ghost: "#f6f2ea",
  moon: "#f3e3a4",
  stone: "#a39d92",
  bark: "#3b2c25"
};
const ink = (width = 1.6): CSSProperties => ({
  stroke: INK,
  strokeWidth: width,
  strokeLinejoin: "round",
  strokeLinecap: "round"
});
const fill = (color: string, width = 1.6): CSSProperties => ({ ...ink(width), fill: color });

/** Deterministic pseudo-random numbers, so decorations stay put between renders. */
export function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const delay = (seconds: number): CSSProperties => ({ animationDelay: `${-seconds}s` });

export function star(cx: number, cy: number, outer: number, inner = outer * 0.45, points = 5) {
  return Array.from({ length: points * 2 }, (_, index) => {
    const radius = index % 2 ? inner : outer;
    const angle = (Math.PI * index) / points - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
}

/** A maple leaf whose stem points up, centred on (0, 0) with the given size. */
export function MapleLeaf({ size, color, rotate = 0 }: { size: number; color: string; rotate?: number }) {
  const s = size / 20;
  return (
    <g transform={`rotate(${rotate}) scale(${s}) translate(-10 -10)`}>
      <path
        d="M10 16 L12.2 15.6 L13.4 17.2 L14 15.2 L16.8 15.4 L15.6 13 L18.8 11.8 L17.2 10.6 L18.4 7.4 L15.4 8.2 L14.8 6.6 L13 8.6 L13.6 4.4 L12 5.2 L10 1 L8 5.2 L6.4 4.4 L7 8.6 L5.2 6.6 L4.6 8.2 L1.6 7.4 L2.8 10.6 L1.2 11.8 L4.4 13 L3.2 15.4 L6 15.2 L6.6 17.2 L7.8 15.6 Z"
        style={fill(color, 1.2 / s)}
      />
      <path d="M10 16 L10 4.2 M10 13 L15.4 9 M10 13 L4.6 9 M10 14.6 L14.4 14 M10 14.6 L5.6 14" style={{ ...ink(0.7 / s), fill: "none", opacity: 0.85 }} />
      <path d="M10 16 L10.8 20.4" style={{ ...ink(1.2 / s), fill: "none" }} />
    </g>
  );
}

export function Heart({ size, color, x = 0, y = 0 }: { size: number; color: string; x?: number; y?: number }) {
  const s = size / 20;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 9 C-12 1 -7 -9 0 -3 C7 -9 12 1 0 9 Z" style={fill(color, 1.5 / s)} />
      <path d="M-4.5 -3 C-6 -1.5 -6 0.5 -5 1.5" style={{ fill: "none", stroke: C.snow, strokeWidth: 1.6 / s, strokeLinecap: "round", opacity: 0.7 }} />
    </g>
  );
}

const BAT_WINGS =
  "M0 3.6 C0.8 2.4 1.6 2.6 2 3.6 C3.8 2.2 6.4 2.4 8.2 4.2 C7 4.6 6.4 5.8 6.6 7.2 C5.4 6.4 4.2 6.6 3.4 7.6 C2.6 6.6 1.4 6.8 0 8.4 C-1.4 6.8 -2.6 6.6 -3.4 7.6 C-4.2 6.6 -5.4 6.4 -6.6 7.2 C-6.4 5.8 -7 4.6 -8.2 4.2 C-6.4 2.4 -3.8 2.2 -2 3.6 C-1.6 2.6 -0.8 2.4 0 3.6 Z";

/** A bat with spread wings, centred on (x, y), 16.4 units wide before scaling. Flapping is optional. */
export function Bat({ x = 0, y = 0, s = 1, flap = false }: { x?: number; y?: number; s?: number; flap?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) translate(0 -5.4)`}>
      <g className={flap ? styles.flap : undefined}>
        <path d={BAT_WINGS} style={fill(C.bat, 1.1 / s)} />
      </g>
      <path d="M-1.5 3.6 L-1.1 1.6 L-0.3 3 Z M1.5 3.6 L1.1 1.6 L0.3 3 Z" style={fill(C.bat, 0.8 / s)} />
      <circle cx={0} cy={4.4} r={1.7} style={fill(C.bat, 0.8 / s)} />
      <circle cx={-0.65} cy={4.2} r={0.42} fill={C.gold} />
      <circle cx={0.65} cy={4.2} r={0.42} fill={C.gold} />
    </g>
  );
}

/** A sheet ghost whose head top is at (x, y), 30 units wide. */
function Ghost({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        d="M-15 44 L-15 16 C-15 -3 15 -3 15 16 L15 44 Q11 38 7.5 44 Q4 38 0 44 Q-4 38 -7.5 44 Q-11 38 -15 44 Z"
        style={fill(C.ghost, 1.6 / s)}
      />
      <path d="M-15 24 Q-21 26 -19 32 M15 24 Q21 26 19 32" style={{ ...ink(1.4 / s), fill: "none" }} />
      <ellipse cx={-5} cy={16} rx={2.4} ry={3.4} fill={C.coal} />
      <ellipse cx={5} cy={16} rx={2.4} ry={3.4} fill={C.coal} />
      <ellipse cx={0} cy={26} rx={2.6} ry={3.4} fill={C.coal} />
      <ellipse cx={-9} cy={22} rx={2.4} ry={1.3} fill={C.pink} opacity={0.7} />
      <ellipse cx={9} cy={22} rx={2.4} ry={1.3} fill={C.pink} opacity={0.7} />
    </g>
  );
}

/** A spider hanging by its silk at (x, y). */
function Spider({ x, y }: { x: number; y: number }) {
  const legs = [-1, 1]
    .flatMap(side =>
      [0, 1, 2, 3].map(index => {
        const attach = y + 6 + index * 2.4;
        return `M${x + side * 3} ${attach} L${x + side * (11 + index * 1.6)} ${y - 1 + index * 5} L${x + side * (16 + index * 1.4)} ${y + 9 + index * 6}`;
      })
    )
    .join(" ");
  return (
    <g className={styles.bob}>
      <path d={legs} style={{ fill: "none", stroke: INK, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" }} />
      <path d={legs} style={{ fill: "none", stroke: C.bat, strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }} />
      <ellipse cx={x} cy={y + 17} rx={9} ry={10.5} style={fill(C.bat, 1.5)} />
      <path d={`M${x - 2.6} ${y + 13} L${x + 2.6} ${y + 13} L${x - 2.6} ${y + 20} L${x + 2.6} ${y + 20} Z`} fill={C.orange} />
      <circle cx={x} cy={y + 4.5} r={5.6} style={fill(C.bat, 1.4)} />
      <circle cx={x - 2.3} cy={y + 3.8} r={2.1} fill={C.snow} />
      <circle cx={x + 2.3} cy={y + 3.8} r={2.1} fill={C.snow} />
      <circle cx={x - 2} cy={y + 4.2} r={0.9} fill={C.coal} />
      <circle cx={x + 2.6} cy={y + 4.2} r={0.9} fill={C.coal} />
    </g>
  );
}

/** A cobweb spanning the top-left corner of a `size` square; mirror it for the right. */
export function Cobweb({ size }: { size: number }) {
  const angles = [0, 18, 36, 54, 72, 90].map(degrees => (degrees * Math.PI) / 180);
  const point = (angle: number, radius: number) => [Math.cos(angle) * radius, Math.sin(angle) * radius];
  const rings = [0.2, 0.4, 0.6, 0.8, 0.98].map(fraction => fraction * size);
  const threads = angles.map(angle => {
    const [x, y] = point(angle, size * 1.02);
    return `M0 0 L${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const arcs = rings.flatMap(radius =>
    angles.slice(1).map((angle, index) => {
      const [x1, y1] = point(angles[index], radius);
      const [x2, y2] = point(angle, radius);
      const [cx, cy] = point((angle + angles[index]) / 2, radius * 0.78);
      return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    })
  );
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
      <path d={[...threads, ...arcs].join(" ")} style={{ fill: "none", stroke: INK, strokeWidth: 1, strokeLinecap: "round", opacity: 0.75 }} />
    </svg>
  );
}

/* ---------- The band string (header, footer, Alloy brand) ---------- */

/** One ornament on the band string, hanging from its wire at (0, 0). */
export function BandOrnament({ theme, index, scale }: { theme: HolidayTheme; index: number; scale: number }) {
  const lights = [C.red, C.gold, C.blue, C.green, C.amber];
  if (theme === "christmas") {
    const color = lights[index % lights.length];
    return (
      <g transform={`scale(${scale})`}>
        <circle cx={0} cy={6.4} r={7.5} fill={color} className={styles.glow} style={delay((index * 0.37) % 2.6)} />
        <rect x={-1.7} y={-0.4} width={3.4} height={2.8} rx={0.6} style={fill(C.woodDark, 1)} />
        <path d="M0 2.2 C3.5 3.4 4 7 0 10.6 C-4 7 -3.5 3.4 0 2.2 Z" style={fill(color, 1.1)} />
        <ellipse cx={-1.15} cy={5} rx={0.7} ry={1.6} fill={C.snow} opacity={0.8} />
      </g>
    );
  }
  if (theme === "halloween") {
    const kind = index % 4;
    if (kind === 0 || kind === 3) {
      const color = kind === 0 ? C.orange : C.violet;
      return (
        <g transform={`scale(${scale})`}>
          <circle cx={0} cy={6.6} r={7.5} fill={color} className={styles.glow} style={delay((index * 0.41) % 2.6)} />
          <rect x={-1.2} y={-0.4} width={2.4} height={2.4} rx={0.5} style={fill(C.green, 0.9)} />
          {[-2.4, 2.4, 0].map(offset => (
            <ellipse key={offset} cx={offset} cy={6.4} rx={offset ? 2.6 : 2} ry={4} style={fill(color, 0.9)} />
          ))}
          <path d="M-2.4 5.4 L-0.8 5.4 L-1.6 4 Z M0.8 5.4 L2.4 5.4 L1.6 4 Z M-2.2 7.6 Q0 9.6 2.2 7.6 Z" fill={C.coal} />
        </g>
      );
    }
    if (kind === 1) {
      return (
        <g transform={`scale(${scale})`} className={styles.flutter} style={delay((index * 0.47) % 3)}>
          <path d="M0 0 L0 2.2" style={{ ...ink(0.7), fill: "none" }} />
          <Bat y={6.2} s={0.95} />
        </g>
      );
    }
    const band = (y: number) => 3.6 * ((11 - y) / 9.4);
    const trapezoid = (top: number, bottom: number) =>
      `M${-band(top)} ${top} L${band(top)} ${top} L${band(bottom)} ${bottom} L${-band(bottom)} ${bottom} Z`;
    return (
      <g transform={`scale(${scale})`} className={styles.flutter} style={delay((index * 0.43) % 3)}>
        <path d={trapezoid(1.6, 4.6)} fill={C.gold} />
        <path d={trapezoid(4.6, 7.8)} fill={C.orange} />
        <path d={`M${-band(7.8)} 7.8 L${band(7.8)} 7.8 L0 11 Z`} fill={C.ghost} />
        <path d="M-3.6 1.6 L3.6 1.6 L0 11 Z" style={{ ...ink(1), fill: "none" }} />
      </g>
    );
  }
  if (theme === "thanksgiving") {
    const colors = [C.amber, C.wood, C.red, C.gold, C.orange];
    return (
      <g transform={`scale(${scale})`} className={styles.flutter} style={delay((index * 0.53) % 3)}>
        {index % 4 === 3 ? (
          <g>
            <path d="M0 0 L0 3" style={{ ...ink(0.9), fill: "none" }} />
            <path d="M-3.4 4.6 Q0 1.6 3.4 4.6 Q3.6 6 0 6.2 Q-3.6 6 -3.4 4.6 Z" style={fill(C.woodDark, 0.9)} />
            <path d="M-2.6 5.8 Q0 13 2.6 5.8 Z" style={fill(C.wood, 0.9)} />
          </g>
        ) : (
          <g transform="translate(0 6.8)">
            <MapleLeaf size={12} color={colors[index % colors.length]} rotate={index % 2 ? 12 : -12} />
          </g>
        )}
      </g>
    );
  }
  if (theme === "valentines") {
    const colors = [C.rose, C.pink, C.red, C.cream];
    return (
      <g transform={`scale(${scale})`} className={styles.flutter} style={delay((index * 0.41) % 3)}>
        <path d="M0 0 L0 3.2" style={{ ...ink(0.8), fill: "none" }} />
        <Heart size={10.5} color={colors[index % colors.length]} y={6.8} />
      </g>
    );
  }
  const colors = [C.gold, C.red, C.blue, C.amber, C.green];
  const color = colors[index % colors.length];
  return (
    <g transform={`scale(${scale})`} className={styles.flutter} style={delay((index * 0.47) % 3)}>
      <path d="M-5.6 0 L5.6 0 L0 12 Z" style={fill(color, 1.1)} />
      {index % 3 === 0 ? (
        <polygon points={star(0, 4.2, 2.4)} fill={C.snow} />
      ) : index % 3 === 1 ? (
        <path d="M-3.6 2.6 L3.6 2.6" style={{ stroke: C.snow, strokeWidth: 1.4, strokeLinecap: "round" }} />
      ) : (
        <circle cx={0} cy={4} r={1.5} fill={C.snow} />
      )}
    </g>
  );
}

/* ---------- Hanging strands for the page margins ---------- */

function Bauble({ x, y, radius, color, band }: { x: number; y: number; radius: number; color: string; band: string }) {
  const cy = y + 8 + radius;
  return (
    <g>
      <circle cx={x} cy={y + 1.5} r={2.4} style={{ ...ink(1.3), fill: "none" }} />
      <rect x={x - 5.5} y={y + 3} width={11} height={6.5} rx={1.4} style={fill(C.gold, 1.3)} />
      <path d={`M${x - 3} ${y + 3.6} L${x - 3} ${y + 9} M${x} ${y + 3.6} L${x} ${y + 9} M${x + 3} ${y + 3.6} L${x + 3} ${y + 9}`} style={{ ...ink(0.8), fill: "none" }} />
      <circle cx={x} cy={cy} r={radius} style={fill(color, 1.7)} />
      <path d={`M${x - radius} ${cy} Q${x} ${cy + radius * 0.55} ${x + radius} ${cy}`} style={{ fill: "none", stroke: band, strokeWidth: radius * 0.22, strokeLinecap: "round" }} />
      <path d={`M${x - radius * 0.92} ${cy - radius * 0.38} Q${x} ${cy + radius * 0.1} ${x + radius * 0.92} ${cy - radius * 0.38}`} style={{ fill: "none", stroke: band, strokeWidth: 1.4, strokeDasharray: "0.1 4", strokeLinecap: "round" }} />
      <path d={`M${x - radius * 0.55} ${cy - radius * 0.5} A${radius * 0.62} ${radius * 0.62} 0 0 1 ${x - radius * 0.05} ${cy - radius * 0.72}`} style={{ fill: "none", stroke: C.snow, strokeWidth: 2.2, strokeLinecap: "round", opacity: 0.75 }} />
    </g>
  );
}

function Acorn({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0 L0 4" style={{ ...ink(1.2), fill: "none" }} />
      <path d="M-7 8 Q0 1 7 8 Q7.5 11 0 11.5 Q-7.5 11 -7 8 Z" style={fill(C.woodDark, 1.3)} />
      <path d="M-4.5 6 L-1 10.6 M-1 4.6 L3 10.6 M2.8 4.8 L5.6 8.6 M-5.6 8.4 L-3.6 6.2" style={{ ...ink(0.7), fill: "none", opacity: 0.8 }} />
      <path d="M-5.5 11 Q-5 21 0 23.5 Q5 21 5.5 11 Z" style={fill(C.wood, 1.3)} />
      <path d="M-2.6 13.5 Q-3 17 -1.6 19" style={{ fill: "none", stroke: C.snow, strokeWidth: 1.2, strokeLinecap: "round", opacity: 0.6 }} />
    </g>
  );
}

/** A cord hanging from the top edge with themed ornaments, `length` units to its last ornament,
 * drawn `scale` times its 80-unit width. */
export function Strand({ theme, length, seed, scale = 1 }: { theme: HolidayTheme; length: number; seed: number; scale?: number }) {
  const random = seeded(seed);
  const x = 40;
  let body: ReactNode;
  let height = length + 70;
  if (theme === "christmas") {
    const palette = [C.red, C.blue, C.green, C.gold, C.amber];
    const color = palette[Math.floor(random() * palette.length)];
    const band = color === C.gold ? C.red : C.gold;
    const radius = 13 + random() * 9;
    body =
      random() < 0.22 ? (
        <g>
          <circle cx={x} cy={length + 14} r={20} fill={C.gold} className={styles.glow} style={delay(random() * 3)} />
          <polygon points={star(x, length + 14, 15)} style={fill(C.gold, 1.7)} />
          <polygon points={star(x, length + 14, 6)} fill={C.snow} opacity={0.55} />
        </g>
      ) : (
        <Bauble x={x} y={length} radius={radius} color={color} band={band} />
      );
  } else if (theme === "halloween") {
    const pick = random();
    if (pick < 0.45) {
      body = <Spider x={x} y={length} />;
      height = length + 40;
    } else if (pick < 0.75) {
      body = (
        <g className={styles.flutter} style={delay(random() * 3)}>
          <Ghost x={x} y={length} />
        </g>
      );
      height = length + 50;
    } else {
      body = (
        <g>
          <Bat x={x} y={length * 0.55} s={1.6} flap />
          <Bat x={x} y={length + 9} s={2.8} flap />
        </g>
      );
      height = length + 34;
    }
  } else if (theme === "thanksgiving") {
    const colors = [C.amber, C.wood, C.red, C.orange, C.gold];
    const pick = () => colors[Math.floor(random() * colors.length)];
    body = (
      <g>
        {[0.26, 0.5, 0.74].map((at, index) => (
          <g key={at} transform={`translate(${x + (index % 2 ? 9 : -9)} ${length * at + 10})`}>
            <MapleLeaf size={26} color={pick()} rotate={index % 2 ? 150 : 210} />
          </g>
        ))}
        <Acorn x={x} y={length} />
      </g>
    );
    height = length + 40;
  } else if (theme === "valentines") {
    const colors = [C.rose, C.pink, C.red];
    body = (
      <g>
        <Heart size={14} color={colors[Math.floor(random() * 3)]} x={x} y={length * 0.45} />
        <Heart size={18} color={colors[Math.floor(random() * 3)]} x={x} y={length * 0.72} />
        <Heart size={30} color={colors[Math.floor(random() * 3)]} x={x} y={length + 14} />
        <path d={`M${x - 7} ${length + 1} Q${x - 12} ${length - 5} ${x - 3} ${length - 1} Q${x} ${length - 7} ${x + 3} ${length - 1} Q${x + 12} ${length - 5} ${x + 7} ${length + 1} Q${x} ${length - 2} ${x - 7} ${length + 1} Z`} style={fill(C.gold, 1.1)} />
      </g>
    );
  } else {
    const colors = [C.gold, C.red, C.blue, C.amber, C.green];
    const color = colors[Math.floor(random() * colors.length)];
    const wave = Array.from({ length: Math.max(2, Math.floor(length / 6)) + 1 }, (_, index) => {
      const y = index * 6;
      return `${index ? "L" : "M"}${(x + Math.sin(y / 11) * 9).toFixed(1)} ${y.toFixed(1)}`;
    }).join(" ");
    body = (
      <g>
        <path d={wave} style={{ fill: "none", stroke: INK, strokeWidth: 8, strokeLinecap: "round", strokeLinejoin: "round" }} />
        <path d={wave} style={{ fill: "none", stroke: color, strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" }} />
        <circle cx={x} cy={length + 14} r={18} fill={C.gold} className={styles.glow} style={delay(random() * 3)} />
        <polygon points={star(x, length + 14, 13)} style={fill(C.gold, 1.6)} />
      </g>
    );
  }
  return (
    <svg width={80 * scale} height={height * scale} viewBox={`0 0 80 ${height}`} aria-hidden="true" focusable="false">
      {theme !== "celebration" && (
        <path d={`M${x} 0 L${x} ${length + 2}`} style={{ ...ink(theme === "halloween" ? 0.8 : 1.3), fill: "none" }} />
      )}
      {body}
    </svg>
  );
}

/* ---------- Falling and rising particles ---------- */

export function Particle({ theme, seed }: { theme: HolidayTheme; seed: number }) {
  const random = seeded(seed);
  const size = 10 + random() * 12;
  if (theme === "christmas") {
    const arms = Array.from({ length: 6 }, (_, index) => {
      const angle = (Math.PI / 3) * index;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      return `M10 10 L${10 + dx * 8.5} ${10 + dy * 8.5} M${10 + dx * 5} ${10 + dy * 5} L${10 + dx * 5 + dy * 2.4} ${10 + dy * 5 - dx * 2.4} M${10 + dx * 5} ${10 + dy * 5} L${10 + dx * 5 - dy * 2.4} ${10 + dy * 5 + dx * 2.4}`;
    }).join(" ");
    return (
      <svg width={size} height={size} viewBox="0 0 20 20">
        <path d={arms} style={{ fill: "none", stroke: INK, strokeWidth: 3.4, strokeLinecap: "round" }} />
        <path d={arms} style={{ fill: "none", stroke: C.snow, strokeWidth: 1.6, strokeLinecap: "round" }} />
      </svg>
    );
  }
  if (theme === "thanksgiving") {
    const colors = [C.amber, C.wood, C.red, C.orange, C.gold];
    return (
      <svg width={size + 6} height={size + 6} viewBox="-13 -13 26 26">
        <MapleLeaf size={20} color={colors[Math.floor(random() * colors.length)]} />
      </svg>
    );
  }
  if (theme === "halloween") {
    return random() < 0.7 ? (
      <svg width={size * 1.8} height={size} viewBox="-9.5 -4 19 10.5">
        <Bat flap />
      </svg>
    ) : (
      <svg width={size} height={size * 1.4} viewBox="-20 -2 40 50">
        <Ghost x={0} y={0} />
      </svg>
    );
  }
  if (theme === "valentines") {
    const colors = [C.rose, C.pink, C.red];
    return (
      <svg width={size} height={size} viewBox="-11 -11 22 22">
        <Heart size={19} color={colors[Math.floor(random() * colors.length)]} />
      </svg>
    );
  }
  const colors = [C.gold, C.red, C.blue, C.amber, C.green, C.pink];
  const color = colors[Math.floor(random() * colors.length)];
  return (
    <svg width={size * 0.8} height={size * 0.8} viewBox="0 0 20 20">
      {random() < 0.5 ? (
        <rect x={6} y={3} width={8} height={14} rx={1.5} style={fill(color, 1.4)} />
      ) : random() < 0.5 ? (
        <path d="M3 13 Q6 4 10 10 T17 7" style={{ fill: "none", stroke: color, strokeWidth: 3.2, strokeLinecap: "round" }} />
      ) : (
        <polygon points={star(10, 10, 8)} style={fill(color, 1.2)} />
      )}
    </svg>
  );
}

/* ---------- Scenes standing at the bottom of the margins ---------- */

function Gift({ x, y, w, h, color, ribbon }: { x: number; y: number; w: number; h: number; color: string; ribbon: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} style={fill(color, 1.8)} />
      <rect x={x - 2} y={y - 5} width={w + 4} height={8} rx={1.6} style={fill(color, 1.8)} />
      <rect x={x + w / 2 - 3.5} y={y - 5} width={7} height={h + 5} style={fill(ribbon, 1.2)} />
      <path d={`M${x + w / 2} ${y - 5} C${x + w / 2 - 14} ${y - 18} ${x + w / 2 - 16} ${y - 2} ${x + w / 2} ${y - 5} C${x + w / 2 + 14} ${y - 18} ${x + w / 2 + 16} ${y - 2} ${x + w / 2} ${y - 5} Z`} style={fill(ribbon, 1.4)} />
    </g>
  );
}

function scallops(left: number, right: number, y: number, count: number, depth: number) {
  const step = (right - left) / count;
  return Array.from({ length: count }, (_, index) => `Q${left + step * (index + 0.5)} ${y + depth} ${left + step * (index + 1)} ${y}`).join(" ");
}

function ChristmasTree() {
  const tiers = [
    { apex: 92, base: 196, left: 30, right: 170 },
    { apex: 56, base: 150, left: 44, right: 156 },
    { apex: 22, base: 104, left: 60, right: 140 }
  ];
  const ornaments: [number, number, string][] = [
    [62, 186, C.red], [100, 190, C.gold], [140, 184, C.blue], [78, 140, C.gold], [124, 142, C.red],
    [96, 120, C.blue], [86, 94, C.red], [114, 96, C.gold], [100, 66, C.blue]
  ];
  return (
    <g>
      <rect x={90} y={194} width={20} height={20} rx={2} style={fill(C.wood, 1.8)} />
      {tiers.map(t => (
        <path key={t.apex} d={`M100 ${t.apex} L${t.right} ${t.base} ${scallops(t.right, t.left, t.base, 6, 7)} Z`} style={fill(C.pine, 2)} />
      ))}
      {tiers.map(t => (
        <path key={`shade-${t.apex}`} d={`M100 ${t.apex + 6} L${t.right - 8} ${t.base - 2} L${(t.right + 100) / 2} ${t.base - 2} Z`} fill={C.pineDark} opacity={0.35} />
      ))}
      <path d="M48 176 Q100 196 156 170 M58 132 Q100 150 146 128 M72 88 Q100 102 130 86" style={{ fill: "none", stroke: C.gold, strokeWidth: 2.6, strokeDasharray: "0.1 6", strokeLinecap: "round" }} />
      {ornaments.map(([x, y, color], index) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={9} fill={color} className={styles.glow} style={delay(index * 0.45)} />
          <circle cx={x} cy={y} r={5.4} style={fill(color, 1.4)} />
          <circle cx={x - 1.7} cy={y - 1.8} r={1.3} fill={C.snow} opacity={0.8} />
        </g>
      ))}
      <circle cx={100} cy={20} r={22} fill={C.gold} className={styles.glow} style={delay(1.1)} />
      <polygon points={star(100, 20, 15)} style={fill(C.gold, 1.8)} />
      <Gift x={18} y={186} w={44} h={28} color={C.red} ribbon={C.gold} />
      <Gift x={136} y={192} w={40} h={22} color={C.blue} ribbon={C.cream} />
    </g>
  );
}

function Snowman() {
  return (
    <g>
      <path d="M8 214 Q40 196 100 200 Q160 196 194 214 Z" style={fill(C.snow, 1.8)} />
      <circle cx={100} cy={172} r={34} style={fill(C.snow, 2)} />
      <circle cx={100} cy={120} r={25} style={fill(C.snow, 2)} />
      <circle cx={100} cy={80} r={19} style={fill(C.snow, 2)} />
      <path d="M78 120 L46 98 M54 104 L48 92 M122 120 L154 100 M146 105 L156 94" style={{ ...ink(2.4), stroke: C.woodDark, fill: "none" }} />
      <path d="M79 96 Q100 106 121 96 L122 104 Q100 114 78 104 Z" style={fill(C.red, 1.6)} />
      <path d="M110 103 L116 132 L106 133 L102 105 Z" style={fill(C.red, 1.6)} />
      <path d="M108 112 L113 112 M109 120 L114 120" style={{ stroke: C.gold, strokeWidth: 2.4, strokeLinecap: "round" }} />
      <rect x={80} y={56} width={40} height={5} rx={1.5} style={fill(C.coal, 1.4)} />
      <rect x={86} y={34} width={28} height={23} rx={2} style={fill(C.coal, 1.4)} />
      <rect x={86} y={49} width={28} height={5} fill={C.red} />
      <circle cx={93} cy={76} r={2.4} fill={C.coal} />
      <circle cx={107} cy={76} r={2.4} fill={C.coal} />
      <path d="M100 81 L114 85 L100 86 Z" style={fill(C.orange, 1.2)} />
      {[[93, 89], [97, 91], [103, 91], [107, 89]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r={1.3} fill={C.coal} />)}
      {[112, 124, 136].map(y => <circle key={y} cx={100} cy={y} r={2.6} fill={C.coal} />)}
      <Gift x={150} y={186} w={34} h={24} color={C.green} ribbon={C.red} />
    </g>
  );
}

function Pumpkin({ cx, cy, rx, ry, color }: { cx: number; cy: number; rx: number; ry: number; color: string }) {
  return (
    <g>
      {[-0.75, 0.75, -0.42, 0.42, 0].map(offset => (
        <ellipse key={offset} cx={cx + offset * rx * 0.62} cy={cy} rx={rx * (offset === 0 ? 0.42 : 0.5)} ry={ry} style={fill(color, 1.8)} />
      ))}
      <path d={`M${cx} ${cy - ry + 2} Q${cx - 2} ${cy - ry - 10} ${cx + 6} ${cy - ry - 14}`} style={{ ...ink(5), stroke: INK, fill: "none" }} />
      <path d={`M${cx} ${cy - ry + 2} Q${cx - 2} ${cy - ry - 10} ${cx + 6} ${cy - ry - 14}`} style={{ stroke: C.woodDark, strokeWidth: 3, strokeLinecap: "round", fill: "none" }} />
      <path d={`M${cx - rx * 0.55} ${cy - ry * 0.45} Q${cx - rx * 0.45} ${cy} ${cx - rx * 0.55} ${cy + ry * 0.45}`} style={{ fill: "none", stroke: C.snow, strokeWidth: 2, strokeLinecap: "round", opacity: 0.45 }} />
    </g>
  );
}

function PumpkinPatch() {
  return (
    <g>
      <path d="M6 214 Q100 202 194 214 Z" style={fill(C.wood, 1.6)} />
      <path d="M70 150 C40 120 60 96 84 112 C78 94 104 92 102 116" style={{ fill: "none", ...ink(1.8), stroke: C.green }} />
      <g transform="translate(84 112) rotate(-20)">
        <path d="M0 0 C-10 -14 8 -24 16 -10 C10 -6 6 -2 0 0 Z" style={fill(C.green, 1.4)} />
      </g>
      <Pumpkin cx={100} cy={176} rx={52} ry={36} color={C.orange} />
      <Pumpkin cx={160} cy={196} rx={26} ry={18} color={C.amber} />
      <g>
        <ellipse cx={42} cy={196} rx={26} ry={17} style={fill(C.cream, 1.8)} />
        <path d="M24 192 Q42 186 60 192 M22 200 Q42 194 62 200" style={{ fill: "none", stroke: C.green, strokeWidth: 2.4, strokeLinecap: "round" }} />
        <path d="M42 179 L44 170" style={{ ...ink(3), stroke: C.woodDark }} />
      </g>
      <g transform="translate(146 154)"><MapleLeaf size={22} color={C.red} rotate={30} /></g>
      <g transform="translate(24 166)"><MapleLeaf size={18} color={C.gold} rotate={-40} /></g>
    </g>
  );
}

function HarvestCrate() {
  const wheat = [62, 78, 94, 110, 126, 142];
  return (
    <g>
      {wheat.map((x, index) => (
        <g key={x}>
          <path d={`M${x} 156 Q${x + (index - 2.5) * 3} 100 ${x + (index - 2.5) * 6} 50`} style={{ fill: "none", stroke: C.gold, strokeWidth: 2.4, strokeLinecap: "round" }} />
          {[0, 1, 2, 3, 4].map(n => (
            <ellipse key={n} cx={x + (index - 2.5) * 6 + (n % 2 ? 3 : -3)} cy={54 + n * 7} rx={2.6} ry={5} transform={`rotate(${n % 2 ? 25 : -25} ${x + (index - 2.5) * 6} ${54 + n * 7})`} style={fill(C.gold, 1)} />
          ))}
        </g>
      ))}
      {[[60, 140, C.red], [88, 132, C.red], [118, 138, C.amber], [146, 134, C.red]].map(([x, y, color]) => (
        <g key={`${x}`}>
          <circle cx={x as number} cy={y as number} r={14} style={fill(color as string, 1.8)} />
          <path d={`M${x} ${(y as number) - 13} L${(x as number) + 2} ${(y as number) - 20}`} style={{ ...ink(2.2), stroke: C.woodDark }} />
          <path d={`M${(x as number) + 2} ${(y as number) - 18} Q${(x as number) + 12} ${(y as number) - 24} ${(x as number) + 10} ${(y as number) - 14} Z`} style={fill(C.green, 1.2)} />
          <circle cx={(x as number) - 5} cy={(y as number) - 4} r={2.6} fill={C.snow} opacity={0.6} />
        </g>
      ))}
      <rect x={28} y={150} width={144} height={62} rx={3} style={fill(C.wood, 2)} />
      <path d="M28 170 L172 170 M28 191 L172 191 M50 150 L50 212 M150 150 L150 212" style={{ ...ink(1.6), fill: "none" }} />
      <path d="M36 158 L44 158 M156 200 L164 200 M60 181 L72 181" style={{ stroke: C.woodDark, strokeWidth: 1.6, strokeLinecap: "round" }} />
    </g>
  );
}

function RoseJar() {
  const roses: [number, number, string][] = [[76, 66, C.rose], [104, 48, C.red], [128, 72, C.pink]];
  return (
    <g>
      {roses.map(([x, y], index) => (
        <path key={x} d={`M${x} ${y + 8} Q${x + (index - 1) * -6} ${y + 60} 100 ${150}`} style={{ fill: "none", stroke: C.green, strokeWidth: 3, strokeLinecap: "round" }} />
      ))}
      <path d="M86 112 C70 104 66 90 78 92 C86 94 88 104 86 112 Z M116 118 C132 110 136 96 124 98 C116 100 114 110 116 118 Z" style={fill(C.green, 1.4)} />
      {roses.map(([x, y, color]) => (
        <g key={`rose-${x}`}>
          <circle cx={x} cy={y} r={15} style={fill(color, 1.8)} />
          <path d={`M${x - 6} ${y} Q${x} ${y - 9} ${x + 6} ${y - 1} Q${x + 4} ${y + 8} ${x - 3} ${y + 5} Q${x - 6} ${y - 1} ${x} ${y - 3}`} style={{ fill: "none", ...ink(1.4) }} />
          <path d={`M${x - 15} ${y + 2} Q${x} ${y + 20} ${x + 15} ${y + 2}`} style={{ fill: "none", ...ink(1.4) }} />
        </g>
      ))}
      <path d="M62 140 L138 140 L134 210 Q100 216 66 210 Z" style={{ ...ink(2), fill: C.snow, fillOpacity: 0.35 }} />
      <rect x={58} y={128} width={84} height={14} rx={3} style={fill(C.gold, 1.8)} />
      <path d="M70 160 Q72 186 70 202" style={{ fill: "none", stroke: C.snow, strokeWidth: 3, strokeLinecap: "round", opacity: 0.7 }} />
      <path d="M138 146 Q156 150 160 164" style={{ fill: "none", ...ink(1.2) }} />
      <Heart size={26} color={C.red} x={162} y={176} />
    </g>
  );
}

function LoveLetters() {
  const envelope = (x: number, y: number, rotate: number, seal: boolean) => (
    <g transform={`rotate(${rotate} ${x + 50} ${y + 30})`}>
      <rect x={x} y={y} width={100} height={62} rx={3} style={fill(C.cream, 1.8)} />
      <path d={`M${x} ${y} L${x + 50} ${y + 36} L${x + 100} ${y}`} style={{ fill: "none", ...ink(1.6) }} />
      <path d={`M${x} ${y + 62} L${x + 38} ${y + 30} M${x + 100} ${y + 62} L${x + 62} ${y + 30}`} style={{ fill: "none", ...ink(1.2), opacity: 0.7 }} />
      {seal && <Heart size={22} color={C.red} x={x + 50} y={y + 36} />}
    </g>
  );
  return (
    <g>
      {envelope(46, 150, -8, false)}
      {envelope(56, 132, 6, false)}
      {envelope(50, 112, -3, true)}
      <Heart size={24} color={C.pink} x={150} y={70} />
      <Heart size={16} color={C.rose} x={58} y={58} />
      <Heart size={12} color={C.red} x={120} y={30} />
      {[[30, 92], [172, 118], [100, 50]].map(([x, y], index) => (
        <polygon key={x} points={star(x, y, 6, 2, 4)} fill={C.gold} className={styles.glow} style={delay(index)} />
      ))}
    </g>
  );
}

function Balloons() {
  const balloons: [number, number, string][] = [[62, 64, C.red], [100, 40, C.gold], [138, 66, C.blue], [80, 104, C.green], [124, 102, C.amber]];
  return (
    <g>
      {balloons.map(([x, y]) => (
        <path key={`string-${x}-${y}`} d={`M${x} ${y + 30} Q${x + (100 - x) * 0.3} ${y + 90} 100 176`} style={{ fill: "none", ...ink(1.2) }} />
      ))}
      <g className={styles.bob}>
        {balloons.map(([x, y, color]) => (
          <g key={`${x}-${y}`}>
            <ellipse cx={x} cy={y} rx={20} ry={25} style={fill(color, 1.8)} />
            <path d={`M${x - 4} ${y + 25} L${x + 4} ${y + 25} L${x} ${y + 31} Z`} style={fill(color, 1.2)} />
            <path d={`M${x - 11} ${y - 10} Q${x - 9} ${y - 18} ${x - 2} ${y - 20}`} style={{ fill: "none", stroke: C.snow, strokeWidth: 3, strokeLinecap: "round", opacity: 0.7 }} />
          </g>
        ))}
      </g>
      <Gift x={78} y={176} w={44} h={36} color={C.red} ribbon={C.gold} />
    </g>
  );
}

function PartyPopper() {
  const confetti: [number, number, string, number][] = [
    [120, 60, C.red, 20], [150, 84, C.blue, -30], [104, 32, C.gold, 45], [170, 50, C.green, 10], [136, 26, C.amber, -15],
    [178, 112, C.pink, 35], [88, 70, C.blue, -40], [160, 140, C.gold, 60]
  ];
  return (
    <g>
      <path d="M96 118 Q130 96 128 60 Q150 86 176 70" style={{ fill: "none", stroke: INK, strokeWidth: 7, strokeLinecap: "round" }} />
      <path d="M96 118 Q130 96 128 60 Q150 86 176 70" style={{ fill: "none", stroke: C.pink, strokeWidth: 4, strokeLinecap: "round" }} />
      <path d="M92 124 Q72 92 96 44" style={{ fill: "none", stroke: INK, strokeWidth: 7, strokeLinecap: "round" }} />
      <path d="M92 124 Q72 92 96 44" style={{ fill: "none", stroke: C.blue, strokeWidth: 4, strokeLinecap: "round" }} />
      {confetti.map(([x, y, color, rotate]) => (
        <rect key={`${x}-${y}`} x={x - 4} y={y - 7} width={8} height={14} rx={1.5} transform={`rotate(${rotate} ${x} ${y})`} style={fill(color, 1.2)} />
      ))}
      {[[60, 40], [182, 30], [40, 110]].map(([x, y], index) => (
        <g key={x}>
          <circle cx={x} cy={y} r={14} fill={C.gold} className={styles.glow} style={delay(index * 0.8)} />
          <polygon points={star(x, y, 10)} style={fill(C.gold, 1.4)} />
        </g>
      ))}
      <path d="M48 212 L84 118 L112 132 Z" style={fill(C.amber, 2)} />
      <path d="M58 186 L94 134 M66 204 L102 140 M53 199 L79 157" style={{ stroke: C.red, strokeWidth: 4.5, strokeLinecap: "round" }} />
      <path d="M48 212 L84 118 L112 132 Z" style={{ fill: "none", ...ink(2) }} />
      <ellipse cx={98} cy={125} rx={16} ry={6} transform="rotate(27 98 125)" style={fill(C.gold, 1.8)} />
    </g>
  );
}

function JackOLanterns() {
  const bigFace =
    "M70 160 L90 160 L80 144 Z M110 160 L130 160 L120 144 Z M95 172 L105 172 L100 164 Z M66 178 Q100 206 134 178 L128 182 L122 176 L116 186 L108 180 L100 190 L92 180 L84 186 L78 176 L72 182 Z";
  const smallFace = "M152 193 L160 193 L156 186 Z M164 193 L172 193 L168 186 Z M151 200 Q162 209 173 200 L168 202 L162 199 L156 202 Z";
  return (
    <g>
      <path d="M6 214 Q100 202 194 214 Z" style={fill(C.woodDark, 1.6)} />
      <Pumpkin cx={42} cy={198} rx={28} ry={18} color={C.amber} />
      <Pumpkin cx={100} cy={168} rx={56} ry={40} color={C.orange} />
      <Pumpkin cx={162} cy={196} rx={26} ry={18} color={C.orange} />
      <path d={`${bigFace} ${smallFace}`} fill={C.gold} className={styles.glow} />
      <path d={`${bigFace} ${smallFace}`} style={fill(C.gold, 1.4)} />
      <path d="M80 127 L100 72 Q104 66 112 70 Q104 76 104 84 L122 127 Z" style={fill(C.witch, 1.8)} />
      <ellipse cx={100} cy={128} rx={36} ry={6} style={fill(C.witch, 1.8)} />
      <path d="M84 116 L118 116 L120.6 124 L81.6 124 Z" style={fill(C.violet, 1.4)} />
      <rect x={95} y={115} width={10} height={10} rx={1.5} style={{ fill: "none", stroke: C.gold, strokeWidth: 2 }} />
      <g transform="translate(26 196)">
        {[0, 1, 2].map(n => (
          <g key={n} transform={`translate(${n * 9 - 6} ${n === 1 ? -3 : 0}) rotate(${n * 30 - 30})`}>
            <path d="M-3.6 0 L3.6 0 L2.6 3 L-2.6 3 Z" fill={C.gold} />
            <path d="M-2.6 3 L2.6 3 L1.2 6.6 L-1.2 6.6 Z" fill={C.orange} />
            <path d="M-1.2 6.6 L1.2 6.6 L0 9.4 Z" fill={C.ghost} />
            <path d="M-3.6 0 L3.6 0 L0 9.4 Z" style={{ ...ink(0.9), fill: "none" }} />
          </g>
        ))}
      </g>
    </g>
  );
}

function limb(d: string, width: number) {
  return [
    <path key={`${d}-ink`} d={d} style={{ fill: "none", stroke: INK, strokeWidth: width + 3, strokeLinecap: "round", strokeLinejoin: "round" }} />,
    <path key={d} d={d} style={{ fill: "none", stroke: C.bark, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round" }} />
  ];
}

function Graveyard() {
  return (
    <g>
      <circle cx={130} cy={62} r={52} fill={C.moon} className={styles.glow} />
      <circle cx={130} cy={62} r={44} style={fill(C.moon, 1.8)} />
      <circle cx={116} cy={50} r={7} style={{ ...ink(1.2), fill: C.stone, fillOpacity: 0.35 }} />
      <circle cx={145} cy={76} r={10} style={{ ...ink(1.2), fill: C.stone, fillOpacity: 0.35 }} />
      <circle cx={142} cy={44} r={4} style={{ ...ink(1), fill: C.stone, fillOpacity: 0.35 }} />
      <Bat x={156} y={40} s={1.7} flap />
      <Bat x={110} y={86} s={1.1} flap />
      {limb("M44 214 C48 186 44 160 52 132 C58 112 54 96 46 80", 9)}
      {limb("M50 140 C66 128 78 128 90 116 M48 104 C34 96 26 86 22 70 M47 86 C56 72 66 66 74 52", 5)}
      {limb("M78 126 C84 132 92 134 98 132 M30 90 C22 92 16 90 10 84 M62 68 C60 60 62 54 66 48 M46 82 C42 70 44 60 40 50", 3)}
      <path d="M8 214 Q100 196 194 214 Z" style={fill(C.green, 1.6)} />
      <g transform="translate(166 150)">
        <Ghost x={0} y={0} s={0.85} />
      </g>
      <path d="M100 212 L100 162 Q100 140 124 140 Q148 140 148 162 L148 212 Z" style={fill(C.stone, 2)} />
      <text x={124} y={178} textAnchor="middle" style={{ fill: INK, fontSize: 15, fontWeight: 800, letterSpacing: 1 }}>
        RIP
      </text>
      <path d="M134 192 L130 198 L135 202 L131 208" style={{ ...ink(1.2), fill: "none" }} />
      <path d="M96 212 Q98 204 102 212 M146 212 Q148 203 152 212 M170 212 Q172 205 176 212" style={{ ...ink(1.2), fill: "none", stroke: C.green }} />
    </g>
  );
}

/** A 200 x 220 scene; each holiday has a different scene for each margin. */
export function Scene({ theme, side }: { theme: HolidayTheme; side: "left" | "right" }) {
  const art =
    theme === "halloween" ? (side === "left" ? <JackOLanterns /> : <Graveyard />)
    : theme === "christmas" ? (side === "left" ? <ChristmasTree /> : <Snowman />)
    : theme === "thanksgiving" ? (side === "left" ? <PumpkinPatch /> : <HarvestCrate />)
    : theme === "valentines" ? (side === "left" ? <RoseJar /> : <LoveLetters />)
    : side === "left" ? <Balloons /> : <PartyPopper />;
  return (
    <svg viewBox="0 0 200 220" className={styles.sceneArt} aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}

/* ---------- Celebration Day fireworks ---------- */

/** A firework burst in a -60..60 box: rings of spark trails that droop under gravity, each
 * ending in a bright star, with glitter around them. */
export function Firework({ seed }: { seed: number }) {
  const random = seeded(seed);
  const palette = [C.gold, C.red, C.blue, C.green, C.pink, C.orange, C.violet];
  const outerColor = palette[Math.floor(random() * palette.length)];
  const innerColor = palette.filter(color => color !== outerColor)[Math.floor(random() * (palette.length - 1))];
  const turn = random() * Math.PI;
  const ring = (count: number, reach: number, droop: number) =>
    Array.from({ length: count }, (_, index) => {
      const angle = turn + (Math.PI * 2 * index) / count + (random() - 0.5) * 0.14;
      const length = reach * (0.86 + random() * 0.2);
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      const start = [dx * length * 0.14, dy * length * 0.14];
      const control = [dx * length * 0.7, dy * length * 0.7];
      const end = [dx * length, dy * length + droop];
      const at = (t: number) => [0, 1].map(axis => (1 - t) ** 2 * start[axis] + 2 * (1 - t) * t * control[axis] + t ** 2 * end[axis]);
      return {
        trail: `M${start[0].toFixed(1)} ${start[1].toFixed(1)} Q${control[0].toFixed(1)} ${control[1].toFixed(1)} ${end[0].toFixed(1)} ${end[1].toFixed(1)}`,
        sparks: [0.42, 0.6, 0.75, 0.88].map((t, n) => ({ point: at(t), radius: 0.5 + n * 0.32 })),
        tip: end
      };
    });
  const outer = ring(24, 50, 9);
  const inner = ring(14, 27, 4);
  const glitter = Array.from({ length: 16 }, () => {
    const angle = random() * Math.PI * 2;
    const radius = 18 + random() * 40;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius + 6, size: 1.6 + random() * 1.8, wait: random() * 2 };
  });
  const layer = (trails: ReturnType<typeof ring>, color: string, tipSize: number) => {
    const d = trails.map(t => t.trail).join(" ");
    return (
      <g>
        <path d={d} className={styles.sparkGlow} style={{ fill: "none", stroke: color, strokeWidth: 4, strokeLinecap: "round" }} />
        <path d={d} style={{ fill: "none", stroke: color, strokeWidth: 1.1, strokeLinecap: "round", opacity: 0.75 }} />
        {trails.flatMap((t, index) =>
          t.sparks.map((spark, n) => (
            <circle key={`${index}-${n}`} cx={spark.point[0].toFixed(1)} cy={spark.point[1].toFixed(1)} r={spark.radius} fill={color} />
          ))
        )}
        {trails.map((t, index) => (
          <polygon key={index} points={star(t.tip[0], t.tip[1], tipSize, tipSize * 0.38, 4)} style={fill(color, 0.6)} />
        ))}
      </g>
    );
  };
  return (
    <svg viewBox="-60 -60 120 120" aria-hidden="true" focusable="false">
      <circle r={12} fill={C.gold} className={styles.glow} />
      {layer(outer, outerColor, 3.4)}
      {layer(inner, innerColor, 2.4)}
      {glitter.map((g, index) => (
        <polygon
          key={index}
          points={star(g.x, g.y, g.size, g.size * 0.34, 4)}
          fill={index % 2 ? C.gold : outerColor}
          className={styles.glitter}
          style={delay(g.wait)}
        />
      ))}
      <circle r={3.2} style={fill(C.gold, 0.6)} />
    </svg>
  );
}

/** The rocket's spark trail; its head is at the top. */
export function FireworkTrail() {
  return (
    <svg width={10} height={64} viewBox="0 0 10 64" aria-hidden="true" focusable="false">
      <path d="M5 62 L5 10" style={{ fill: "none", stroke: C.gold, strokeWidth: 2.4, strokeLinecap: "round", strokeDasharray: "1 5" }} />
      <polygon points={star(5, 6, 5, 2, 4)} style={fill(C.gold, 1)} />
    </svg>
  );
}
