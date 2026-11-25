import { setThemePreference, useTheme, type ThemePreference } from "../app/theme";
import styles from "./ThemeToggle.module.css";

const options: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" }
];

/** The theme choice in the navbar Appearance panel (AppearanceMenu). System follows the device. */
export function ThemeToggle({ disabled }: { disabled?: boolean }) {
  const { preference } = useTheme();
  return (
    <div className={styles.segments} role="radiogroup" aria-label="Theme">
      {options.map(option => (
        <label key={option.value} className={styles.segment}>
          <input
            type="radio"
            name="foundry-theme"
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
