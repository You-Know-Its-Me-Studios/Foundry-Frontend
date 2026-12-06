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
  compact = false,
  fullWidth = false
}: {
  disabled?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
}) {
  const { preference } = useTheme();
  const groupName = useId();
  const className = [
    styles.segments,
    compact ? styles.compact : "",
    fullWidth ? styles.fullWidth : ""
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={className} role="radiogroup" aria-label="Theme">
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
