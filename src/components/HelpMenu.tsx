import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { BookOpen, Compass, MegaphoneSimple, Question, SquaresFour } from "@/components/icons";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import {
  dismissHelpNudge,
  requestFirstVisitPicker,
  requestGuidedTour,
  useOnboardingOverlayState
} from "../onboarding/tourStore";
import { FeedbackDialog } from "../platform/FeedbackDialog";
import { Link } from "./ApplicationNavigation";
import "./help-menu.css";

/** Top-bar Help (?) button and compact popover menu. Serves as the anchor for the final step of the
 * guided tour and the post-skip "The tour lives in Help" nudge across desktop and mobile. */
export function HelpMenu() {
  const location = useLocation();
  const overlay = useOnboardingOverlayState();
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  };

  useEffect(() => setOpen(false), [location.key]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = trigger.current;
      const menu = panel.current;
      if (!anchor || !menu) return;
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 12;
      const maxX = minX + (viewport?.width || window.innerWidth) - 24;
      const width = Math.min(248, maxX - minX);
      const box = anchor.getBoundingClientRect();
      const top = box.bottom + 8;
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(minX, Math.min(box.right - width, maxX - width))}px`;
      menu.style.top = `${top}px`;
      menu.style.maxHeight = `${Math.max(0, (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) - top - 12)}px`;
    };
    place();
    panel.current?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    if (trigger.current) observer?.observe(trigger.current);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer?.disconnect();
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
      if (shouldDismissOnEscape(event, panel.current)) {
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
    <div
      className="help-menu"
      ref={root}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) {
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="family-bar-icon family-bar-help"
        data-nudge-active={overlay.nudgeOpen ? "true" : undefined}
        aria-label="Help"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title="Help & tour"
        onClick={() => {
          dismissHelpNudge();
          setOpen(value => !value);
        }}
        onKeyDown={event => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            dismissHelpNudge();
            setOpen(true);
          }
        }}
      >
        <Question size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="menu"
          className="help-menu-panel family-popover"
          aria-label="Help menu"
          data-shortcut-boundary
        >
          <div className="help-menu-group" role="group" aria-label="Tour and onboarding">
            <button
              type="button"
              role="menuitem"
              className="help-menu-item"
              onClick={() => {
                setOpen(false);
                requestGuidedTour({
                  source: "manual",
                  targetPath: location.pathname === "/welcome" ? "/" : null
                });
              }}
            >
              <Compass size={16} aria-hidden="true" />
              <span>Take the 1-minute tour</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="help-menu-item"
              onClick={() => {
                setOpen(false);
                requestFirstVisitPicker({ source: "manual" });
              }}
            >
              <SquaresFour size={16} aria-hidden="true" />
              <span>Choose a starting point</span>
            </button>
          </div>
          <div className="help-menu-group" role="group" aria-label="Documentation and feedback">
            <Link
              role="menuitem"
              className="help-menu-item"
              to="/help"
              prefetch="intent"
              onClick={() => close(true)}
            >
              <BookOpen size={16} aria-hidden="true" />
              <span>Help &amp; Docs</span>
            </Link>
            <button
              type="button"
              role="menuitem"
              className="help-menu-item"
              onClick={() => {
                setOpen(false);
                setFeedback(true);
              }}
            >
              <MegaphoneSimple size={16} aria-hidden="true" />
              <span>Send Feedback</span>
            </button>
          </div>
        </div>
      )}
      {feedback && (
        <FeedbackDialog
          onClose={() => {
            setFeedback(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}
