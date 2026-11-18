import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from "react";
import { setAutomaticTheme, setManualTheme, useTheme } from "../app/theme";
import styles from "./ThemeToggle.module.css";

const LEFT = 15;
const RIGHT = 171;
const END_Y = 47;
const CONTROL_Y = 0;
const trackPath = `M ${LEFT} ${END_Y} Q ${(LEFT + RIGHT) / 2} ${CONTROL_Y} ${RIGHT} ${END_Y}`;

function Moon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <g className={styles.boiled}>
        <path
          className={styles.moon}
          d="M29.2 8.3C18 7.5 9.3 14.8 9 25.2c-.4 9 6.5 15.1 14.6 15.7 6 .5 10.6-1.9 14-6.1-9.5.9-17-6-16.4-14.5.4-4.6 3.3-8.7 8-12Z"
        />
      </g>
    </svg>
  );
}

function SunDial() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <g className={styles.boiled}>
        <path className={styles.sun} d="M34.7 24a10.7 10.5 0 1 1-21.4 0 10.7 10.5 0 1 1 21.4 0Z" />
        <path
          className={styles.rays}
          d="M24 4.5v4.8m.2 29.5v4.7M4.3 24h5m29.4.1h4.9M10.2 10.2l3.3 3.4m20.8 20.8 3.6 3.4m-.1-27.6-3.4 3.4M13.5 34.5l-3.3 3.2"
        />
      </g>
    </svg>
  );
}

export function ThemeToggle({
  className = "",
  disabled
}: {
  className?: string;
  disabled?: boolean;
}) {
  const { auto, value } = useTheme();
  const range = useRef<HTMLInputElement>(null);
  const activePointer = useRef<number | null>(null);
  const nextValue = useRef(0);
  const frame = useRef<number | null>(null);
  const fraction = 1 - value;
  const thumbX = LEFT + (RIGHT - LEFT) * fraction;
  const thumbY = END_Y + 2 * (CONTROL_Y - END_Y) * fraction * (1 - fraction);
  const level = value === 0 ? "Light" : value === 1 ? "Dark" : `${Math.round(value * 100)}% dark`;

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (activePointer.current !== null) setManualTheme(nextValue.current);
    },
    []
  );

  function fromPointer(event: ReactPointerEvent<SVGSVGElement>) {
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return undefined;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    // X is linear in this quadratic because its control point bisects the endpoints.
    return 1 - (point.x - LEFT) / (RIGHT - LEFT);
  }
  function begin(event: ReactPointerEvent<SVGSVGElement>) {
    if (disabled || activePointer.current !== null || event.button !== 0 || !event.isPrimary) return;
    const selected = fromPointer(event);
    if (selected === undefined) return;
    event.preventDefault();
    range.current?.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    activePointer.current = event.pointerId;
    nextValue.current = selected;
    setManualTheme(selected);
  }
  function move(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.pointerId !== activePointer.current) return;
    const selected = fromPointer(event);
    if (selected === undefined) return;
    nextValue.current = selected;
    if (frame.current === null) {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setManualTheme(nextValue.current, false);
      });
    }
  }
  function finish(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.pointerId !== activePointer.current) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    activePointer.current = null;
    const finalValue = event.type === "pointerup" ? fromPointer(event) : undefined;
    setManualTheme(finalValue ?? nextValue.current);
  }
  function step(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowUp":
        next = value + 0.02;
        break;
      case "ArrowRight":
      case "ArrowDown":
        next = value - 0.02;
        break;
      case "PageUp":
        next = value + 0.1;
        break;
      case "PageDown":
        next = value - 0.1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setManualTheme(next);
  }

  return (
    <div className={`${styles.controls} ${className}`.trim()} role="group" aria-label="Appearance">
      <label className={styles.auto}>
        Auto
        <input
          type="checkbox"
          {...{ switch: "" }}
          role="switch"
          disabled={disabled}
          checked={auto}
          onChange={event => setAutomaticTheme(event.currentTarget.checked)}
        />
        <span className={styles.switchShape} aria-hidden="true" />
      </label>
      <div className={styles.dial}>
        <button
          type="button"
          className={styles.endpoint}
          aria-label="Dark Mode"
          disabled={disabled}
          onClick={() => setManualTheme(1)}
        >
          <Moon />
        </button>
        <div className={styles.slider}>
          <input
            ref={range}
            className={styles.range}
            type="range"
            dir="rtl"
            min={0}
            max={1}
            step={0.001}
            disabled={disabled}
            value={value}
            aria-label="Theme Darkness"
            aria-valuetext={auto ? `${level}, automatic` : level}
            onChange={event => setManualTheme(event.currentTarget.valueAsNumber)}
            onKeyDown={step}
          />
          <svg
            className={styles.track}
            viewBox="0 0 186 66"
            aria-hidden="true"
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
          >
            <g className={styles.boiled}>
              <rect width="186" height="66" fill="transparent" />
              <path className={styles.trackOutline} d={trackPath} />
              <path className={styles.trackFill} d={trackPath} />
              <circle className={styles.thumb} cx={thumbX} cy={thumbY} r="10.5" />
            </g>
          </svg>
        </div>
        <button
          type="button"
          className={styles.endpoint}
          aria-label="Light Mode"
          disabled={disabled}
          onClick={() => setManualTheme(0)}
        >
          <SunDial />
        </button>
      </div>
    </div>
  );
}
