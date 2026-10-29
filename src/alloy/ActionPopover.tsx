import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "@phosphor-icons/react";

/** Non-modal composer surface. Form state stays in its mounted caller. */
export function ActionPopover({
  anchor,
  title,
  close,
  children,
}: {
  anchor: HTMLButtonElement | null;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null),
    scroller = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null),
    closeAction = useRef(close),
    titleId = useId();
  closeAction.current = close;
  const host = anchor?.closest(".alloy-app");

  useLayoutEffect(() => {
    const node = surface.current, body = content.current, scroll = scroller.current;
    if (!anchor || !node || !body || !scroll) return;
    let restoreFocus = true;
    function place() {
      if (!anchor!.isConnected) {
        closeAction.current();
        return;
      }
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 16;
      const minY = (viewport?.offsetTop || 0) + 16;
      const maxX = minX + (viewport?.width || window.innerWidth) - 32;
      const maxY = minY + (viewport?.height || window.innerHeight) - 32;
      const width = Math.max(0, Math.min(360, maxX - minX));
      node!.style.width = `${width}px`;
      const box = anchor!.getBoundingClientRect();
      const above = Math.max(0, box.top - 8 - minY);
      const below = Math.max(0, maxY - box.bottom - 8);
      const fullHeight = body!.getBoundingClientRect().height + 2;
      // Prefer above; flip only when it clips and the other side has more room.
      const useAbove = fullHeight <= above || above >= below;
      const available = Math.min(maxY - minY, useAbove ? above : below);
      const height = Math.min(fullHeight, Math.max(0, available));
      const top = useAbove ? box.top - 8 - height : box.bottom + 8;
      node!.style.left = `${Math.max(minX, Math.min(box.left, maxX - width))}px`;
      node!.style.top = `${Math.max(minY, Math.min(top, maxY - height))}px`;
      scroll!.style.maxHeight = `${Math.max(0, available - 2)}px`;
    }
    function outside(event: PointerEvent) {
      const target = event.target as Node;
      if (!node!.contains(target) && !anchor!.contains(target)) {
        restoreFocus = false;
        closeAction.current();
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        closeAction.current();
      }
    }
    place();
    node.querySelector<HTMLElement>("input:not([disabled]), textarea:not([disabled]), [role=combobox]")?.focus({ preventScroll: true });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    resize?.observe(body);
    resize?.observe(anchor);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      resize?.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
      if (restoreFocus && node.contains(document.activeElement) && anchor.isConnected)
        anchor.focus({ preventScroll: true });
    };
  }, [anchor, host]);

  if (!anchor || !host) return null;
  return createPortal(
    <div ref={surface} className="alloy-action-popover" role="dialog" aria-modal="false" aria-labelledby={titleId}>
      <div ref={scroller} className="alloy-action-popover-scroll">
        <div ref={content} className="alloy-action-popover-content">
          <header>
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="alloy-icon" onClick={close} aria-label="Close">
              <X size={18} />
            </button>
          </header>
          {children}
        </div>
      </div>
    </div>,
    host,
  );
}
