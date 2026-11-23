import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from "react";
import { setAutomaticTheme, setManualThemeTime, useTheme } from "../app/theme";
import styles from "./ThemeToggle.module.css";

const MINUTES_PER_DAY = 24 * 60;
const LAST_MINUTE = MINUTES_PER_DAY - 1;
const MARKER_INTERVAL = MINUTES_PER_DAY / 3;
const VIEW_WIDTH = 186;
const LEFT = 15;
const RIGHT = 171;
const END_Y = 17;
const CONTROL_Y = 4;
const trackPath = `M ${LEFT} ${END_Y} Q ${(LEFT + RIGHT) / 2} ${CONTROL_Y} ${RIGHT} ${END_Y}`;
const clockMarkers = [
  { minute: 0, icon: "midnight" },
  { minute: MARKER_INTERVAL, icon: "sun" },
  { minute: 2 * MARKER_INTERVAL, icon: "lowSun" },
  { minute: LAST_MINUTE, icon: "lateNight" }
] as const;

function dayFraction(minute: number) {
  // The right edge closes the day and selects its last representable minute.
  return minute === LAST_MINUTE ? 1 : minute / MINUTES_PER_DAY;
}

function trackX(fraction: number) {
  return LEFT + (RIGHT - LEFT) * fraction;
}

function formatTime(minute: number) {
  const hour = Math.floor(minute / 60);
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function TimeIcon({ icon }: { icon: (typeof clockMarkers)[number]["icon"] }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <g className={styles.boiled}>
        {icon === "midnight" && (
          <path
            className={styles.moon}
            d="M29.2 8.3C18 7.5 9.3 14.8 9 25.2c-.4 9 6.5 15.1 14.6 15.7 6 .5 10.6-1.9 14-6.1-9.5.9-17-6-16.4-14.5.4-4.6 3.3-8.7 8-12Z"
          />
        )}
        {icon === "sun" && (
          <>
            <path className={styles.sun} d="M34.7 24a10.7 10.5 0 1 1-21.4 0 10.7 10.5 0 1 1 21.4 0Z" />
            <path
              className={styles.rays}
              d="M24 4.5v4.8m.2 29.5v4.7M4.3 24h5m29.4.1h4.9M10.2 10.2l3.3 3.4m20.8 20.8 3.6 3.4m-.1-27.6-3.4 3.4M13.5 34.5l-3.3 3.2"
            />
          </>
        )}
        {icon === "lowSun" && (
          <>
            <path className={styles.sun} d="M13.2 32c0-6.8 4.6-11.8 10.8-11.8S34.8 25.3 35 32Z" />
            <path className={styles.rays} d="M5 32h38M14 39.2l19.8-.3M24 9v5.5M9 16l4 4m26-4-4 4" />
          </>
        )}
        {icon === "lateNight" && (
          <path
            className={styles.rays}
            d="M18 9c.4 6.8 4.5 10.8 10.9 11.3-6.4.6-10.3 4.7-10.9 11.6-.5-6.9-4.6-11-11.2-11.6C13.4 19.8 17.5 15.8 18 9ZM35 25v13m-6.5-6.5h13"
          />
        )}
      </g>
    </svg>
  );
}

export function ThemeToggle({ disabled }: { disabled?: boolean }) {
  const { auto, minute } = useTheme();
  const range = useRef<HTMLInputElement>(null);
  const track = useRef<SVGSVGElement>(null);
  const activePointer = useRef<number | null>(null);
  const nextMinute = useRef(0);
  const frame = useRef<number | null>(null);
  const fraction = dayFraction(minute);
  const thumbY = END_Y + 2 * (CONTROL_Y - END_Y) * fraction * (1 - fraction);
  const selectedTime = formatTime(minute);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (activePointer.current !== null) setManualThemeTime(nextMinute.current);
    },
    []
  );

  function fromPointer(event: ReactPointerEvent<HTMLDivElement>) {
    const transform = track.current?.getScreenCTM();
    if (!transform) return undefined;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    // X is linear in this quadratic because its control point bisects the endpoints.
    return ((point.x - LEFT) / (RIGHT - LEFT)) * MINUTES_PER_DAY;
  }
  function begin(event: ReactPointerEvent<HTMLDivElement>) {
    if (disabled || activePointer.current !== null || event.button !== 0 || !event.isPrimary) return;
    const selected = fromPointer(event);
    if (selected === undefined) return;
    event.preventDefault();
    range.current?.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    activePointer.current = event.pointerId;
    nextMinute.current = selected;
    setManualThemeTime(selected);
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerId !== activePointer.current) return;
    const selected = fromPointer(event);
    if (selected === undefined) return;
    nextMinute.current = selected;
    if (frame.current === null) {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setManualThemeTime(nextMinute.current, false);
      });
    }
  }
  function finish(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerId !== activePointer.current) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    activePointer.current = null;
    const finalMinute = event.type === "pointerup" ? fromPointer(event) : undefined;
    setManualThemeTime(finalMinute ?? nextMinute.current);
  }
  function step(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = minute + 15;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = minute - 15;
        break;
      case "PageUp":
        next = minute + 60;
        break;
      case "PageDown":
        next = minute - 60;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = LAST_MINUTE;
        break;
      default:
        return;
    }
    event.preventDefault();
    setManualThemeTime(next);
  }

  return (
    <div className={styles.controls} role="group" aria-label="Appearance">
      <label className={styles.auto}>
        <span className={styles.switchLabel}>Theme by Time</span>
        <input
          type="checkbox"
          {...{ switch: "" }}
          role="switch"
          title="Match the theme to the current time in your time zone"
          disabled={disabled}
          checked={auto}
          onChange={event => setAutomaticTheme(event.currentTarget.checked)}
        />
        <span className={styles.switchShape} aria-hidden="true" />
      </label>
      <div className={styles.dial}>
        <div className={styles.markers}>
          {clockMarkers.map(marker => {
            const time = formatTime(marker.minute);
            const x = trackX(dayFraction(marker.minute));
            return (
              <button
                key={marker.minute}
                type="button"
                className={styles.marker}
                style={{ left: `${(x / VIEW_WIDTH) * 100}%` }}
                aria-label={`Set appearance to ${time}`}
                title={time}
                disabled={disabled}
                onClick={() => setManualThemeTime(marker.minute)}
              >
                <TimeIcon icon={marker.icon} />
              </button>
            );
          })}
        </div>
        <div
          className={styles.slider}
          title={selectedTime}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        >
          <input
            ref={range}
            className={styles.range}
            type="range"
            dir="ltr"
            min={0}
            max={LAST_MINUTE}
            step={1}
            disabled={disabled}
            value={minute}
            aria-label="Appearance Time of Day"
            aria-valuetext={auto ? `${selectedTime}, automatic` : selectedTime}
            onChange={event => setManualThemeTime(event.currentTarget.valueAsNumber)}
            onKeyDown={step}
          />
          <svg
            ref={track}
            className={styles.track}
            viewBox={`0 0 ${VIEW_WIDTH} 28`}
            aria-hidden="true"
          >
            {/* The boil filter tears the narrow two-stroke track, so only the thumb boils. */}
            <g className={styles.trackLine}>
              <path className={styles.trackOutline} d={trackPath} />
              <path className={styles.trackFill} d={trackPath} />
            </g>
            <g className={styles.boiled}>
              <circle className={styles.thumb} cx={trackX(fraction)} cy={thumbY} r="6" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
