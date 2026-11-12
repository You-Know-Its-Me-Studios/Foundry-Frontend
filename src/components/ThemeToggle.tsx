import { Moon, Sun } from "@phosphor-icons/react";
import { useTheme } from "../app/theme";

/** One switch for Foundry and Alloy; the choice carries across both sites. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useTheme(),
    dark = theme === "dark";
  return (
    <button
      type="button"
      className={`theme-toggle ${className}`.trim()}
      aria-label="Dark Mode"
      aria-pressed={dark}
      title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  );
}
