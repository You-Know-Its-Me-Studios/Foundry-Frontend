import { Sun } from "@/components/icons";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useTheme } from "../app/theme";
import { ThemeToggle } from "./ThemeToggle";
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

/** The navbar's Appearance button and panel in Foundry and Alloy. The panel holds the
 * theme choice (System, Light or Dark). */
export function AppearanceMenu({
  buttonClassName,
  iconSize = 20,
  disabled = false,
  label,
  showThemeLabel = false
}: {
  buttonClassName: string;
  iconSize?: number;
  disabled?: boolean;
  /** Visible text beside the icon, as in the phone navigation menu. */
  label?: string;
  /** Show the active Light/Dark word beside the icon on desktop navbar triggers. */
  showThemeLabel?: boolean;
}) {
  const { value } = useTheme();
  const isDark = value === 1;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    surface = useRef<HTMLDivElement>(null);
  const id = useId(),
    headingId = useId();
  const location = useLocation();
  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => setOpen(false), [location.key]);
  useLayoutEffect(() => {
    if (!open) return;
    // Right-aligned to the button and always inside the visible viewport: beneath the button, or
    // above it when it sits too low for the panel to fit below (the phone menu's last row).
    const place = () => {
      const anchor = trigger.current,
        panel = surface.current;
      if (!anchor || !panel) return;
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 12;
      const maxX = minX + (viewport?.width || window.innerWidth) - 24;
      const minY = (viewport?.offsetTop || 0) + 12;
      const maxY = minY + (viewport?.height || window.innerHeight) - 24;
      const width = Math.min(320, maxX - minX);
      const box = anchor.getBoundingClientRect();
      panel.style.width = `${width}px`;
      panel.style.left = `${Math.max(minX, Math.min(box.right - width, maxX - width))}px`;
      panel.style.maxHeight = "none";
      const height = panel.offsetHeight;
      const below = maxY - (box.bottom + 10),
        above = box.top - 10 - minY;
      if (height > below && above > below) {
        panel.style.top = `${Math.max(minY, box.top - 10 - height)}px`;
        panel.style.maxHeight = `${Math.max(0, above)}px`;
      } else {
        panel.style.top = `${box.bottom + 10}px`;
        panel.style.maxHeight = `${Math.max(0, below)}px`;
      }
    };
    place();
    surface.current
      ?.querySelector<HTMLElement>("input:not(:disabled), button:not(:disabled)")
      ?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, surface.current)) {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="appearance-menu" ref={root}>
      <button
        type="button"
        ref={trigger}
        className={buttonClassName}
        aria-label={label ? undefined : "Appearance"}
        title={label ? undefined : "Appearance (Light / Dark)"}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => setOpen(value => !value)}
      >
        {isDark ? (
          <Sun size={iconSize} aria-hidden="true" />
        ) : (
          <MoonIcon size={iconSize} />
        )}
        {label || (showThemeLabel && <span className="appearance-trigger-label" aria-hidden="true">{isDark ? "Dark" : "Light"}</span>)}
      </button>
      {open && (
        <div
          id={id}
          ref={surface}
          className="appearance-panel"
          role="dialog"
          aria-labelledby={headingId}
          data-shortcut-boundary
        >
          <h2 id={headingId}>Appearance</h2>
          <ThemeToggle disabled={disabled} />
        </div>
      )}
    </div>
  );
}
