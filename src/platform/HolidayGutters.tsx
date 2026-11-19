import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { useHoliday } from "./state";
import type { HolidayTheme } from "./holiday";
import { Cobweb, Firework, FireworkShell, Particle, Scene, Strand, seeded } from "./holidayArt";
import styles from "./Holiday.module.css";

/** A margin is decorated only when it is at least this wide. */
export const GUTTER_MIN_WIDTH = 120;
/** Clearance from the viewport edge and from the content column. */
const EDGE = 8,
  GAP = 20;

type Side = { x: number; width: number };
export type GutterLayout = { left?: Side; right?: Side; top: number; height: number };

/** The empty page margins beside the content column: between the viewport edge (or the
 * fixed workspace rail) and `#main` (or the home page's 1280px shell), from the header down.
 * Footers share the column's width, so the margins are empty to the bottom of every page. */
export function measureGutters(): GutterLayout | null {
  const header = document.querySelector<HTMLElement>(".site-header");
  const column = document.querySelector(".foundry-home-shell") ?? document.querySelector("#main");
  if (!header || !column) return null;
  const viewport = document.documentElement.clientWidth;
  const content = column.getBoundingClientRect();
  const rail = document.querySelector<HTMLElement>(".workspace-navigation");
  const start = rail && getComputedStyle(rail).position === "fixed" ? rail.getBoundingClientRect().right : 0;
  const side = (from: number, to: number) =>
    to - from >= GUTTER_MIN_WIDTH ? { x: Math.round(from), width: Math.floor(to - from) } : undefined;
  return {
    left: side(start + EDGE, content.left - GAP),
    right: side(content.right + GAP, viewport - EDGE),
    top: header.offsetHeight,
    height: window.innerHeight
  };
}

function FireworkBurst({ seed, size, left, top, rise, duration, delay }: {
  seed: number;
  size: number;
  left: number | string;
  top: number;
  rise: number;
  duration: number;
  delay: number;
}) {
  const timing = { animationDuration: `${duration}s`, animationDelay: `${-delay}s` };
  return (
    <div className={styles.firework} style={{ left, top, width: size, height: size, "--rise": `${rise}px` } as CSSProperties}>
      <span className={styles.streak} style={timing} />
      <span className={styles.shell} style={timing}>
        <FireworkShell />
      </span>
      <span className={styles.burst} style={timing}>
        <Firework seed={seed} />
      </span>
    </div>
  );
}

function GutterColumn({ theme, side, area, top, height }: { theme: HolidayTheme; side: "left" | "right"; area: Side; top: number; height: number }) {
  const content = useMemo(() => {
    const random = seeded((side === "left" ? 11 : 29) + area.width);
    const travel = height - top;
    // Ornaments grow with the margin, up to 1.6x their drawn size.
    const scale = Math.min(1.6, Math.max(1, area.width / 220));
    const strandWidth = 80 * scale;
    const sceneWidth = Math.min(area.width - 24, 280);
    const sceneHeight = sceneWidth * 1.1;
    const strandRoom = travel - sceneHeight - 64;
    // The open space between the top of the margin and the scene.
    const sky = travel - sceneHeight - 40;
    const celebration = theme === "celebration";
    const rises = theme === "valentines" || theme === "halloween";
    const strandCount = strandRoom < 70 ? 0 : Math.max(2, Math.min(5, Math.floor(area.width / (52 * scale))));
    const strands = Array.from({ length: strandCount }, (_, index) => {
      const slot = (area.width - strandWidth) / Math.max(1, strandCount - 1);
      return {
        left: Math.max(0, strandCount === 1 ? (area.width - strandWidth) / 2 : slot * index + (random() - 0.5) * 12),
        // Celebration Day streamers stay in the top third so the fireworks have the middle.
        length: Math.round(
          Math.max(40, celebration ? sky * 0.34 * (0.5 + random() * 0.5) - 32 * scale : strandRoom * (0.3 + random() * 0.7) - 60 * scale) / scale
        ),
        seed: Math.floor(random() * 1e6),
        duration: 5 + random() * 3,
        delay: random() * 6
      };
    });
    const particles = Array.from({ length: Math.max(6, Math.min(12, Math.floor(area.width / 28))) }, () => {
      // Hearts, bats and ghosts rise slowly; snow, leaves and confetti fall.
      const duration = (rises ? 11 : 9) + random() * 9;
      return {
        left: random() * (area.width - 26),
        seed: Math.floor(random() * 1e6),
        duration,
        delay: random() * duration,
        drift: 6 + random() * 14,
        driftDuration: 2.6 + random() * 2.4,
        spin: theme === "christmas" ? 0 : Math.round((random() - 0.5) * 720)
      };
    });
    // Celebration Day: bursts below the streamers, launched in turn across the margin.
    const skyTop = sky * 0.36;
    const fireworkCount = celebration && sky - skyTop >= 140 ? 3 : 0;
    const fireworks = Array.from({ length: fireworkCount }, (_, index) => {
      const size = Math.round(Math.min(area.width - 16, 210) * (0.75 + random() * 0.25));
      const low = skyTop + size / 2,
        high = sky - size / 2;
      const y = high > low ? low + random() * (high - low) : (skyTop + sky) / 2;
      const column = [0, 1, 0.5][index];
      return {
        seed: Math.floor(random() * 1e6),
        size,
        left: Math.round(Math.max(0, area.width - size) * Math.min(1, Math.max(0, column + (random() - 0.5) * 0.2))),
        top: Math.round(y - size / 2),
        rise: Math.round(180 + random() * 120),
        duration: 4.6 + random() * 2.2,
        delay: index * 1.7 + random() * 0.8
      };
    });
    return { travel, scale, strandWidth, sceneWidth, strands, particles, fireworks, rises };
  }, [theme, side, area.width, top, height]);
  return (
    <div
      className={styles.gutter}
      data-holiday-gutter={side}
      style={{ left: area.x, width: area.width, top } as CSSProperties}
    >
      {theme === "halloween" && (
        <div className={`${styles.web} ${side === "right" ? styles.webRight : ""}`}>
          <Cobweb size={Math.round(Math.min(area.width * 0.55, 150))} />
        </div>
      )}
      {content.particles.map(particle => (
        <div
          key={particle.seed}
          className={`${styles.particle}${content.rises ? ` ${styles.rise}` : ""}`}
          style={
            {
              left: particle.left,
              animationDuration: `${particle.duration}s`,
              animationDelay: `${-particle.delay}s`,
              "--travel": `${content.travel + 40}px`,
              "--spin": `${particle.spin}deg`,
              "--drift": `${particle.drift}px`
            } as CSSProperties
          }
        >
          <span style={{ animationDuration: `${particle.driftDuration}s` }}>
            <Particle theme={theme} seed={particle.seed} />
          </span>
        </div>
      ))}
      {content.fireworks.map(firework => (
        <FireworkBurst key={firework.seed} {...firework} />
      ))}
      {content.strands.map(strand => (
        <div
          key={strand.seed}
          className={styles.strand}
          style={{
            left: strand.left,
            transformOrigin: `${content.strandWidth / 2}px 0`,
            animationDuration: `${strand.duration}s`,
            animationDelay: `${-strand.delay}s`
          }}
        >
          <Strand theme={theme} length={strand.length} seed={strand.seed} scale={content.scale} />
        </div>
      ))}
      <div className={styles.scene} style={{ width: content.sceneWidth, left: (area.width - content.sceneWidth) / 2 }}>
        <Scene theme={theme} side={side} />
      </div>
    </div>
  );
}

/** Holiday decorations in the empty margins beside the content column, on screens wide
 * enough to have them. They sit beneath every fixed bar, popover and dialog. */
export function HolidayGutters() {
  const theme = useHoliday();
  const { pathname } = useLocation();
  const [layout, setLayout] = useState<GutterLayout | null>(null);
  useEffect(() => {
    if (!theme) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setLayout(measureGutters()));
    };
    update();
    window.addEventListener("resize", update);
    const column = document.querySelector(".foundry-home-shell") ?? document.querySelector("#main");
    const observer = typeof ResizeObserver === "undefined" || !column ? null : new ResizeObserver(update);
    if (column) observer?.observe(column);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [theme, pathname]);
  if (!theme || !layout) return null;
  return (
    <div aria-hidden="true">
      {layout.left && <GutterColumn theme={theme} side="left" area={layout.left} top={layout.top} height={layout.height} />}
      {layout.right && <GutterColumn theme={theme} side="right" area={layout.right} top={layout.top} height={layout.height} />}
    </div>
  );
}

/** Alloy's sidebar: a scene filling only the space left above its bottom tools. */
export function HolidaySidebarScene() {
  const theme = useHoliday();
  if (!theme) return null;
  return (
    <div className={styles.sidebarScene} data-holiday-scene aria-hidden="true">
      {theme === "celebration" && (
        <div className={styles.sidebarSky}>
          <FireworkBurst seed={7} size={110} left="calc(32% - 55px)" top={0} rise={150} duration={5.2} delay={0} />
          <FireworkBurst seed={19} size={86} left="calc(72% - 43px)" top={58} rise={120} duration={5.2} delay={2.6} />
        </div>
      )}
      <Scene theme={theme} side="left" />
    </div>
  );
}
