import { useId, type CSSProperties } from "react";

/** The three business card designs. Each is a 700 x 400 drawing (a 3.5 x 2 in card) behind the
 * card's text; the text column keeps to the left 57%, so the artwork on the right never sits
 * under a name, title or contact line. */
export const CARD_TEMPLATES = ["chalkboard", "watercolor", "sketchbook"] as const;
export type CardTemplate = (typeof CARD_TEMPLATES)[number];
export const CARD_TEMPLATE_LABELS: Record<CardTemplate, string> = {
  chalkboard: "Chalkboard",
  watercolor: "Watercolor",
  sketchbook: "Sketchbook"
};
export const isCardTemplate = (value: unknown): value is CardTemplate => CARD_TEMPLATES.includes(value as CardTemplate);

const chalk = "#f4ecd6",
  board = "#1d3426",
  ember = "#d0613d",
  sun = "#efa52b",
  paper = "#f3e5cd",
  ink = "#2a2024",
  terracotta = "#d7613f",
  sage = "#8fa27a",
  leaf = "#6f8a5f",
  graph = "#f8efdc",
  plum = "#2e2232",
  amber = "#f2a72d",
  coral = "#e2735d";

const line = (color: string, width: number, extra: CSSProperties = {}): CSSProperties => ({
  fill: "none",
  stroke: color,
  strokeWidth: width,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  ...extra
});
const shape = (fillColor: string, stroke: string, width: number): CSSProperties => ({ ...line(stroke, width), fill: fillColor });

function sparkle(cx: number, cy: number, r: number) {
  const w = r * 0.28;
  return `M${cx} ${cy - r} Q${cx + w} ${cy - w} ${cx + r} ${cy} Q${cx + w} ${cy + w} ${cx} ${cy + r} Q${cx - w} ${cy + w} ${cx - r} ${cy} Q${cx - w} ${cy - w} ${cx} ${cy - r} Z`;
}
function asterisk(cx: number, cy: number, r: number) {
  return [0, 60, 120]
    .map(degrees => {
      const a = (degrees * Math.PI) / 180;
      return `M${(cx - Math.cos(a) * r).toFixed(1)} ${(cy - Math.sin(a) * r).toFixed(1)} L${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    })
    .join(" ");
}
/** Short strokes radiating from a point, like an "attention" mark. */
function ticks(cx: number, cy: number, angles: number[], from: number, to: number) {
  return angles
    .map(degrees => {
      const a = (degrees * Math.PI) / 180;
      return `M${(cx + Math.cos(a) * from).toFixed(1)} ${(cy + Math.sin(a) * from).toFixed(1)} L${(cx + Math.cos(a) * to).toFixed(1)} ${(cy + Math.sin(a) * to).toFixed(1)}`;
    })
    .join(" ");
}

/** Hand-drawn wobble and grain, scoped to one card so several cards can share a page. */
function Filters({ id, grain }: { id: string; grain: number }) {
  return (
    <defs>
      <filter id={`${id}-rough`} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="2.2" />
      </filter>
      <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="8" result="noise" />
        <feColorMatrix in="noise" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${grain} 0`} />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
    </defs>
  );
}

function Chalkboard({ id }: { id: string }) {
  const rough = `url(#${id}-rough)`;
  return (
    <>
      <defs>
        <pattern id={`${id}-grid`} width="17" height="17" patternUnits="userSpaceOnUse">
          <path d="M17 0 L0 0 0 17" style={line(chalk, 0.6, { opacity: 0.07 })} />
        </pattern>
      </defs>
      <rect width="700" height="400" fill={board} />
      <rect width="700" height="400" fill={`url(#${id}-grid)`} />
      <rect width="700" height="400" fill={chalk} filter={`url(#${id}-grain)`} />
      <g filter={rough}>
        <path d="M688 25 L688 384 L26 384" style={line(ember, 3.4)} />
        <rect x="13" y="13" width="667" height="362" rx="2" style={line(chalk, 3)} />
        <rect x="19" y="19" width="655" height="350" rx="2" style={line(chalk, 1.3, { opacity: 0.8 })} />
        {/* The pencil's looping chalk line around the moon. */}
        <path
          d="M553 314 C500 330 425 300 420 245 C415 190 470 150 540 142 C600 136 660 160 660 200 C660 235 620 250 590 246"
          style={line(chalk, 1.8, { strokeDasharray: "9 3 2 3", opacity: 0.9 })}
        />
        <circle cx="561" cy="117" r="24" style={shape(sun, sun, 1)} />
        <path d="M545 104 L577 128 M543 116 L572 136 M550 98 L580 120 M548 128 L566 140" style={line("#d48a1c", 1.2, { opacity: 0.8 })} />
        <path d={ticks(561, 117, [-90, -55, -20, 15, 50, 90, 125, 160, 195, 230], 32, 44)} style={line(sun, 3)} />
        <path d="M535 196 C512 210 512 248 538 262 C524 244 524 214 535 196 Z" style={shape(chalk, chalk, 1.2)} />
        <path d={sparkle(610, 172, 13)} style={shape(ember, ember, 1)} />
        <path d={sparkle(471, 244, 12)} style={shape(ember, ember, 1)} />
        <path d={ticks(523, 296, [-150, -120, -90], 12, 22)} style={line(sun, 2.4)} />
        <g transform="translate(553 314) rotate(-43)">
          <path d="M0 0 L12 -6 L12 6 Z" style={shape(chalk, chalk, 1)} />
          <path d="M0 0 L4 -2 L4 2 Z" fill={board} />
          <rect x="12" y="-7" width="92" height="14" style={shape(sun, sun, 1)} />
          <path d="M12 -2.3 L104 -2.3 M12 2.3 L104 2.3" style={line("#c9851c", 1.2)} />
          <rect x="104" y="-7.5" width="10" height="15" style={shape(chalk, chalk, 1)} />
          <path d="M114 -7 L122 -7 Q128 -7 128 0 Q128 7 122 7 L114 7 Z" style={shape(ember, ember, 1)} />
        </g>
      </g>
    </>
  );
}

function Watercolor({ id }: { id: string }) {
  const rough = `url(#${id}-rough)`;
  return (
    <>
      <defs>
        <filter id={`${id}-wash`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="5" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
      </defs>
      <rect width="700" height="400" fill={paper} />
      <g filter={`url(#${id}-wash)`}>
        <path d="M398 0 L700 0 L700 205 C640 214 590 196 548 172 C470 128 410 80 398 0 Z" fill={terracotta} opacity="0.92" />
        <path d="M540 400 C548 318 600 262 700 250 L700 400 Z" fill={sage} opacity="0.9" />
      </g>
      <rect width="700" height="400" fill={ink} filter={`url(#${id}-grain)`} />
      <g filter={rough}>
        <path d={ticks(626, 52, [-110, -80, -50], 18, 34)} style={line(ink, 2.6)} />
        <path d={sparkle(618, 118, 15)} style={shape(amber, amber, 1)} />
        {/* Plant behind the cat. */}
        <path d="M640 300 C636 250 640 200 652 150" style={line(leaf, 3)} />
        {[
          "M650 160 C626 150 612 168 606 190 C628 192 646 180 650 160 Z",
          "M652 182 C672 160 690 168 694 186 C676 200 660 198 652 182 Z",
          "M642 220 C612 210 594 230 590 252 C616 254 636 240 642 220 Z",
          "M644 240 C668 222 690 232 694 252 C672 264 652 260 644 240 Z"
        ].map(d => (
          <path key={d} d={d} style={shape(leaf, ink, 1.5)} />
        ))}
        {/* Curly arrow pointing at the cat. */}
        <path d="M420 190 C450 180 478 186 486 210 C492 230 470 240 462 226 C452 208 486 196 500 214 C510 228 506 246 498 258" style={line(ink, 2.2)} />
        <path d="M488 250 L498 260 L507 248" style={line(ink, 2.2)} />
        <path d={ticks(418, 282, [-60, -30, 0], 10, 22)} style={line(amber, 3)} />
        {/* Laptop. */}
        <path d="M418 300 L470 290 L494 352 L442 362 Z" style={shape("#f4e8d4", ink, 2)} />
        <path d="M442 362 L494 352 L560 356 L508 368 Z" style={shape("#f4e8d4", ink, 2)} />
        {/* Sleeping cat. */}
        <path
          d="M500 336 C496 300 520 280 548 282 C560 268 580 262 596 270 C616 262 640 276 648 300 C668 312 672 344 652 360 C620 380 560 382 520 372 C500 366 492 352 500 336 Z"
          style={shape("#fbf3e6", ink, 2)}
        />
        <path d="M556 284 L560 252 L578 270 Z M596 270 L610 246 L616 274 Z" style={shape(terracotta, ink, 2)} />
        <path d="M600 300 C620 290 640 296 646 310 C640 326 620 330 604 322 Z" style={{ fill: terracotta, opacity: 0.85 }} />
        <path d="M560 302 Q568 308 576 302 M588 300 Q596 306 604 300" style={line(ink, 1.8)} />
        <path d="M578 312 L582 316 L586 312 M582 316 Q578 322 574 320 M582 316 Q586 322 590 320" style={line(ink, 1.5)} />
        <path d="M546 314 L524 310 M546 320 L522 322 M612 312 L636 306 M612 318 L638 318" style={line(ink, 1.2)} />
        <path d="M600 368 C630 368 670 360 680 340 C690 320 676 304 664 312" style={line(ink, 2)} />
        <path d="M640 362 L644 348 M656 358 L662 344 M670 350 L678 338" style={line(terracotta, 4.5)} />
        <path d="M512 352 C520 348 532 350 536 358" style={line(ink, 1.6)} />
      </g>
    </>
  );
}

function Sketchbook({ id }: { id: string }) {
  const rough = `url(#${id}-rough)`;
  return (
    <>
      <defs>
        <pattern id={`${id}-grid`} width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M14 0 L0 0 0 14" style={line("#c9b99a", 0.7, { opacity: 0.55 })} />
        </pattern>
      </defs>
      <rect width="700" height="400" fill={graph} />
      <rect width="700" height="400" fill={`url(#${id}-grid)`} />
      <rect width="700" height="400" fill={ink} filter={`url(#${id}-grain)`} />
      <g filter={rough}>
        <rect x="6" y="6" width="688" height="388" rx="2" style={line(plum, 2.6)} />
        <rect x="13" y="14" width="674" height="370" rx="2" style={line(amber, 3)} />
        <path d={ticks(492, 34, [-130, -100, -70], 10, 26)} style={line(leaf, 4)} />
        <path d={asterisk(468, 198, 22)} style={line(amber, 5)} />
        <path d={ticks(468, 198, [-50, 150], 30, 38)} style={line(amber, 3)} />
        <path d={asterisk(632, 334, 15)} style={line(amber, 4)} />
        <path d={ticks(448, 290, [150, 180, 210], 10, 24)} style={line(coral, 4.5)} />
        <path d="M640 230 C628 214 640 200 660 196 C664 214 656 228 640 230 Z" style={shape(leaf, leaf, 1)} />
        <path d="M630 240 Q634 234 640 230" style={line(leaf, 2)} />
        {/* The pencil's line: a loop, under the tip, then up into an arrow. */}
        <path d="M404 360 C440 360 452 330 434 318 C414 306 400 334 428 348 C460 362 520 358 556 340 C590 322 620 298 640 274" style={line(plum, 2)} />
        <path d="M622 270 L642 268 L638 288" style={line(plum, 2)} />
        <g transform="translate(489 354) rotate(-62)">
          <path d="M0 0 L36 -17 L36 17 Z" style={shape("#f3d4a8", plum, 2.4)} />
          <path d="M0 0 L12 -5.6 L12 5.6 Z" style={shape(plum, plum, 1.5)} />
          <path d="M36 -17 L44 -10 L50 -17 L56 -9 L62 -17 L62 17 L56 9 L50 17 L44 10 L36 17 Z" style={shape("#f3d4a8", plum, 2)} />
          <rect x="62" y="-17" width="190" height="34" style={shape(amber, plum, 2.4)} />
          <path d="M62 -5.7 L252 -5.7 M62 5.7 L252 5.7" style={line("#c98418", 2)} />
          <path d="M80 -12 L160 -12" style={line("#fff3d6", 2.4, { opacity: 0.8 })} />
          <rect x="252" y="-18" width="30" height="36" rx="2" style={shape("#d9d2c4", plum, 2.4)} />
          <path d="M262 -18 L262 18 M272 -18 L272 18" style={line(plum, 1.6)} />
          <path d="M282 -16 L300 -16 Q316 -16 316 0 Q316 16 300 16 L282 16 Z" style={shape(coral, plum, 2.4)} />
          <path d="M294 -9 Q304 -9 306 -2" style={line("#fbe0d8", 2.4)} />
        </g>
      </g>
    </>
  );
}

/** The artwork behind a business card's text. Decorative, so it is hidden from assistive tech. */
export function CardArt({ template }: { template: CardTemplate }) {
  const id = `card${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 700 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <Filters id={id} grain={template === "chalkboard" ? 0.07 : 0.05} />
      {template === "chalkboard" ? <Chalkboard id={id} /> : template === "watercolor" ? <Watercolor id={id} /> : <Sketchbook id={id} />}
    </svg>
  );
}
