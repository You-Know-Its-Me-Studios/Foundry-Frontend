import { Sun } from "@phosphor-icons/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { ThemeToggle } from "./ThemeToggle";
import "./appearance-menu.css";

/** The navbar's Appearance button and panel in Foundry and Alloy. The panel holds the only
 * theme choice (System, Light or Dark) in the navbar. */
export function AppearanceMenu({
  buttonClassName,
  iconSize = 20,
  disabled = false,
  label
}: {
  buttonClassName: string;
  iconSize?: number;
  disabled?: boolean;
  /** Visible text beside the icon, as in the phone navigation menu. */
  label?: string;
}) {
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
    // Beneath the button, right-aligned to it, and always inside the visible viewport.
    const place = () => {
      const anchor = trigger.current,
        panel = surface.current;
      if (!anchor || !panel) return;
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 12;
      const maxX = minX + (viewport?.width || window.innerWidth) - 24;
      const width = Math.min(320, maxX - minX);
      const box = anchor.getBoundingClientRect();
      const top = box.bottom + 10;
      panel.style.width = `${width}px`;
      panel.style.left = `${Math.max(minX, Math.min(box.right - width, maxX - width))}px`;
      panel.style.top = `${top}px`;
      panel.style.maxHeight = `${Math.max(0, (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) - top - 12)}px`;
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
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => setOpen(value => !value)}
      >
        <Sun size={iconSize} aria-hidden={label ? true : undefined} />
        {label}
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
