import { Sun } from "@phosphor-icons/react";
import {
  useEffect,
  useId,
  useRef,
  useState,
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

function ThemeControls() {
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
    if (activePointer.current !== null || event.button !== 0 || !event.isPrimary) return;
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
    <div className={styles.controls}>
      <label className={styles.auto}>
        Auto
        <input
          type="checkbox"
          {...{ switch: "" }}
          role="switch"
          checked={auto}
          onChange={event => setAutomaticTheme(event.currentTarget.checked)}
        />
        <span className={styles.switchShape} aria-hidden="true" />
      </label>
      <div className={styles.dial}>
        <button type="button" className={styles.endpoint} aria-label="Dark Mode" onClick={() => setManualTheme(1)}>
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
        <button type="button" className={styles.endpoint} aria-label="Light Mode" onClick={() => setManualTheme(0)}>
          <SunDial />
        </button>
      </div>
    </div>
  );
}

function placeThemePanel(trigger: HTMLButtonElement | null, panel: HTMLDivElement | null) {
  if (!trigger || !panel) return;
  const anchor = trigger.getBoundingClientRect();
  panel.style.setProperty("--theme-trigger-right", `${anchor.right}px`);
  panel.style.setProperty("--theme-trigger-bottom", `${anchor.bottom}px`);
  panel.style.setProperty("--theme-viewport-width", `${document.documentElement.clientWidth}px`);
}

/** Both application shells use the same compact trigger and theme store. */
export function ThemeToggle({ className = "", disabled }: { className?: string; disabled?: boolean }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<"native" | "fallback" | null>(null);

  useEffect(() => {
    if (!open) return;
    const place = () => placeThemePanel(trigger.current, panel.current);
    window.addEventListener("resize", place);
    function dismissOutside(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !panel.current?.contains(target) && !trigger.current?.contains(target))
        setOpen(null);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setOpen(null);
      trigger.current?.focus();
    }
    if (open === "fallback") {
      document.addEventListener("pointerdown", dismissOutside, true);
      document.addEventListener("keydown", dismissOnEscape);
    }
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`${styles.trigger} ${className}`.trim()}
        ref={trigger}
        disabled={disabled}
        aria-label="Appearance"
        title="Appearance"
        aria-controls={id}
        aria-expanded={open !== null}
        popoverTarget={id}
        onClick={() => {
          placeThemePanel(trigger.current, panel.current);
          if (typeof panel.current?.showPopover !== "function")
            setOpen(open ? null : "fallback");
        }}
      >
        <Sun size={20} aria-hidden="true" />
      </button>
      <div
        id={id}
        ref={panel}
        className={styles.panel}
        popover="auto"
        role="group"
        aria-label="Appearance"
        data-fallback-open={open === "fallback" || undefined}
        onToggle={event => {
          if (event.target === event.currentTarget) setOpen(event.newState === "open" ? "native" : null);
        }}
      >
        {open && <ThemeControls />}
      </div>
    </>
  );
}
