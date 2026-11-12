import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "@phosphor-icons/react";
import { hasCommandModifier, shouldDismissOnEscape } from "../app/keyboardShortcuts";

/** Trigger-anchored, non-modal surface. Form state stays in its mounted caller. */
export function ActionPopover({
  anchor,
  title,
  close,
  children,
  menu = false,
  placement = "auto",
  align = "start",
  width: preferredWidth,
  className = "",
  topLayer = false
}: {
  anchor: HTMLButtonElement | null;
  title: string;
  close: () => void;
  children: ReactNode;
  menu?: boolean;
  placement?: "auto" | "bottom";
  /** Which edge of the trigger the surface lines up with. */
  align?: "start" | "end";
  width?: number;
  className?: string;
  topLayer?: boolean;
}) {
  const surface = useRef<HTMLDivElement>(null),
    scroller = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null),
    closeAction = useRef(close),
    titleId = useId();
  closeAction.current = close;
  const host = anchor?.closest(".alloy-app");

  useLayoutEffect(() => {
    const node = surface.current,
      body = content.current,
      scroll = scroller.current;
    if (!anchor || !node || !body || !scroll) return;
    const trigger = anchor;
    const mountedNode = node;
    const mountedBody = body;
    const mountedScroll = scroll;
    if (topLayer) node.showPopover();
    let restoreFocus = true;
    let focusInside = false;
    function focusMoved(event: FocusEvent) {
      focusInside = mountedNode.contains(event.target as Node);
    }
    function place() {
      if (!trigger.isConnected) {
        closeAction.current();
        return;
      }
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 16;
      const minY = (viewport?.offsetTop || 0) + 16;
      const maxX = minX + (viewport?.width || window.innerWidth) - 32;
      const maxY = minY + (viewport?.height || window.innerHeight) - 32;
      const width = Math.max(0, Math.min(preferredWidth ?? (menu ? 248 : 360), maxX - minX));
      mountedNode.style.width = `${width}px`;
      const box = trigger.getBoundingClientRect();
      const above = Math.max(0, box.top - 8 - minY);
      const below = Math.max(0, maxY - box.bottom - 8);
      const fullHeight = mountedBody.getBoundingClientRect().height + 2;
      // Prefer above; flip only when it clips and the other side has more room.
      const useAbove = placement !== "bottom" && (fullHeight <= above || above >= below);
      const available = Math.min(maxY - minY, useAbove ? above : below);
      const height = Math.min(fullHeight, Math.max(0, available));
      const top = useAbove ? box.top - 8 - height : box.bottom + 8;
      mountedNode.style.left = `${Math.max(minX, Math.min(align === "end" ? box.right - width : box.left, maxX - width))}px`;
      mountedNode.style.top = `${Math.max(minY, Math.min(top, maxY - height))}px`;
      mountedScroll.style.maxHeight = `${Math.max(0, available - 2)}px`;
    }
    function outside(event: PointerEvent) {
      if (document.querySelector("dialog[open]")) return;
      const target = event.target as Node;
      if (!mountedNode.contains(target) && !trigger.contains(target)) {
        restoreFocus = false;
        closeAction.current();
      }
    }
    function escape(event: KeyboardEvent) {
      if (shouldDismissOnEscape(event, node)) {
        event.preventDefault();
        closeAction.current();
      }
    }
    function menuKeys(event: KeyboardEvent) {
      if (
        !menu ||
        !mountedNode.contains(event.target as Node) ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        hasCommandModifier(event)
      )
        return;
      const items = [
        ...mountedNode.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ];
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      } else if (event.key === "Tab") {
        trigger.focus({ preventScroll: true });
        closeAction.current();
      }
    }
    place();
    node
      .querySelector<HTMLElement>(
        menu
          ? '[role="menuitem"]:not(:disabled)'
          : "input:not([disabled]), textarea:not([disabled]), [role=combobox]"
      )
      ?.focus({ preventScroll: true });
    focusInside = node.contains(document.activeElement);
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    resize?.observe(body);
    resize?.observe(anchor);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    document.addEventListener("focusin", focusMoved);
    node.addEventListener("keydown", menuKeys);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      resize?.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("focusin", focusMoved);
      node.removeEventListener("keydown", menuKeys);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
      if (topLayer && node.matches(":popover-open")) node.hidePopover();
      if (restoreFocus && focusInside && anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor, host, menu, placement, align, preferredWidth, topLayer]);

  if (!anchor || !host) return null;
  return createPortal(
    <div
      ref={surface}
      popover={topLayer ? "manual" : undefined}
      className={`alloy-action-popover${menu ? " alloy-action-menu" : ""}${className ? ` ${className}` : ""}`}
      role={menu ? "menu" : "dialog"}
      aria-modal={menu ? undefined : false}
      aria-label={menu ? title : undefined}
      aria-labelledby={menu ? undefined : titleId}
    >
      <div ref={scroller} className="alloy-action-popover-scroll">
        <div ref={content} className="alloy-action-popover-content">
          {!menu && (
            <header>
              <h2 id={titleId}>{title}</h2>
              <button type="button" className="alloy-icon" onClick={close} aria-label="Close">
                <X size={18} />
              </button>
            </header>
          )}
          {children}
        </div>
      </div>
    </div>,
    host
  );
}
