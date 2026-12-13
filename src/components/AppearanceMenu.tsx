import { Sun } from "@/components/icons";
import { setThemePreference, useTheme } from "../app/theme";
import "./appearance-menu.css";

function MoonIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20.4 14.8A8.6 8.6 0 0 1 9.2 3.6a8.6 8.6 0 1 0 11.2 11.2Z" />
    </svg>
  );
}

/** One-click light/dark theme toggle in the top bar across Foundry, Alloy, and Glint. */
export function AppearanceMenu({
  buttonClassName,
  iconSize = 20,
  disabled = false
}: {
  buttonClassName: string;
  iconSize?: number;
  disabled?: boolean;
}) {
  const { value } = useTheme();
  const isDark = value === 1;
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <div className="appearance-menu">
      <button
        type="button"
        className={buttonClassName}
        aria-label={label}
        aria-pressed={isDark}
        title={label}
        disabled={disabled}
        onClick={() => setThemePreference(isDark ? "light" : "dark")}
      >
        {isDark ? (
          <Sun size={iconSize} aria-hidden="true" />
        ) : (
          <MoonIcon size={iconSize} />
        )}
      </button>
    </div>
  );
}
