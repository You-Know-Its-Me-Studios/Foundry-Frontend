import { useId } from "react";
import { setThemePreference, useTheme, type ThemePreference } from "../app/theme";
import styles from "./ThemeToggle.module.css";

const options: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" }
];

/** The theme choice (Light, Dark or System). System follows the device. */
export function ThemeToggle({
  disabled,
  compact = false
}: {
  disabled?: boolean;
  compact?: boolean;
}) {
  const { preference } = useTheme();
  const groupName = useId();
  return (
    <div
      className={compact ? `${styles.segments} ${styles.compact}` : styles.segments}
      role="radiogroup"
      aria-label="Theme"
    >
      {options.map(option => (
        <label key={option.value} className={styles.segment}>
          <input
            type="radio"
            name={groupName}
            value={option.value}
            checked={preference === option.value}
            disabled={disabled}
            onChange={() => setThemePreference(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
