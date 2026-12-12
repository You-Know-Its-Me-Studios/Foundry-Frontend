import { ArrowsIn, ArrowsOut } from "@/components/icons";
import { useShellRail } from "./railState";
import "./shell.css";

/** One-click Theater Mode toggle that hides/restores the collapsible left siderail
 * via <html data-rail-theater="true"> without overwriting the user's persisted rail preference. */
export function TheaterModeButton({
  className,
  label = "Theater mode",
  exitLabel = "Exit theater",
  compact = false,
  onChange
}: {
  className?: string;
  label?: string;
  exitLabel?: string;
  compact?: boolean;
  onChange?: (active: boolean) => void;
}) {
  const { theater, setTheater } = useShellRail();
  const nextLabel = theater ? exitLabel : label;
  return (
    <button
      type="button"
      className={`shell-theater-toggle${compact ? " is-compact" : ""}${className ? ` ${className}` : ""}`}
      aria-pressed={theater}
      aria-label={nextLabel}
      title={nextLabel}
      onClick={() => {
        const next = !theater;
        setTheater(next);
        onChange?.(next);
      }}
    >
      {theater ? <ArrowsIn size={16} aria-hidden="true" /> : <ArrowsOut size={16} aria-hidden="true" />}
      {!compact && <span>{nextLabel}</span>}
    </button>
  );
}
