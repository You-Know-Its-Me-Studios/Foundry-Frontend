import { setLineBoilEnabled, useLineBoil } from "../app/lineBoil";
import { focusSwitchWithoutScroll } from "./focusSwitchWithoutScroll";
import styles from "./ThemeToggle.module.css";

export function LineBoilToggle({ disabled = false }: { disabled?: boolean }) {
  const { enabled, reducedMotion } = useLineBoil();
  return (
    <label
      className={`${styles.auto} ${styles.lineBoil}`}
      data-line-boil-toggle
      title={reducedMotion ? "Line Boil is off while reduced motion is enabled." : undefined}
    >
      <span className={styles.switchLabel}>Line Boil</span>
      <input
        type="checkbox"
        {...{ switch: "" }}
        role="switch"
        checked={enabled && !reducedMotion}
        disabled={disabled || reducedMotion}
        onMouseDown={focusSwitchWithoutScroll}
        onChange={event => setLineBoilEnabled(event.currentTarget.checked)}
      />
      <span className={styles.switchShape} aria-hidden="true" />
    </label>
  );
}
