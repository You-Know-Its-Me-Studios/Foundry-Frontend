import { useId, type ReactNode } from "react";
import { useHoliday } from "./state";
import type { HolidayTheme } from "./holiday";
import styles from "./HolidayGarland.module.css";

/** One sag of string per unit, drawn in a 40 x 12 tile and repeated across the band. */
const UNIT = 40,
  HEIGHT = 12;
const GREEN = "#4f7d4c",
  PINK = "#e8a3ab";
const COLORS: Record<HolidayTheme, string[]> = {
  thanksgiving: ["var(--amber-fill)", "var(--wood)", "var(--foundry-accent)"],
  christmas: ["var(--foundry-accent)", "var(--amber-fill)", "var(--pin-blue)", GREEN],
  valentines: ["var(--foundry-accent)", PINK],
  celebration: ["var(--amber-light)", "var(--foundry-accent)", "var(--pin-blue)", "var(--amber-fill)"]
};

/** The ornament hanging from the lowest point (c, 4.5) of one string sag. */
function ornament(theme: HolidayTheme, c: number, color: string): ReactNode {
  const ink = { stroke: "var(--outline)", strokeWidth: 0.8, fill: color };
  if (theme === "thanksgiving")
    return (
      <>
        <path
          d={`M${c} 4.5 C${c - 4} 6.5 ${c - 3.5} 10.5 ${c} 11.5 C${c + 3.5} 10.5 ${c + 4} 6.5 ${c} 4.5 Z`}
          style={ink}
        />
        <path d={`M${c} 5.5 L${c} 10.5`} style={{ stroke: "var(--outline)", strokeWidth: 0.6 }} />
      </>
    );
  if (theme === "christmas")
    return (
      <>
        <rect x={c - 1.5} y={4} width={3} height={2} style={{ fill: "var(--outline)" }} />
        <ellipse cx={c} cy={8.6} rx={2.4} ry={3} style={ink} />
      </>
    );
  if (theme === "valentines")
    return (
      <path
        d={`M${c} 11.2 C${c - 6} 7 ${c - 3.6} 3.4 ${c} 6 C${c + 3.6} 3.4 ${c + 6} 7 ${c} 11.2 Z`}
        style={ink}
      />
    );
  return <path d={`M${c - 7} 4.1 L${c + 7} 4.1 L${c} 11.5 Z`} style={ink} />;
}

/** Decorative holiday string for the empty band of a bar. Never interactive or announced;
 * its stylesheet keeps it inside space that holds no content. */
export function HolidayGarland({ placement }: { placement: "header" | "brand" | "footer" }) {
  const theme = useHoliday();
  const id = `holiday-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  if (!theme) return null;
  const colors = COLORS[theme];
  const scale = placement === "footer" ? 2 : placement === "brand" ? 0.7 : 1;
  return (
    <svg
      className={`${styles.garland} ${styles[placement]}`}
      data-holiday={theme}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height={HEIGHT * scale}
    >
      <defs>
        <pattern
          id={id}
          patternUnits="userSpaceOnUse"
          width={UNIT * colors.length}
          height={HEIGHT}
          patternTransform={`scale(${scale})`}
        >
          {colors.map((color, index) => {
            const x = index * UNIT;
            return (
              <g key={color}>
                <path
                  d={`M${x} 1.5 Q${x + UNIT / 2} 7.5 ${x + UNIT} 1.5`}
                  style={{ fill: "none", stroke: "var(--outline)", strokeWidth: 1.1 }}
                />
                {ornament(theme, x + UNIT / 2, color)}
              </g>
            );
          })}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
