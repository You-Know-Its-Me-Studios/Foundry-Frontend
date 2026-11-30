import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";

const surfaces = "dialog, .alloy-action-popover";
function labelFor(control: HTMLElement) {
  return (control.dataset.tooltip || "").replace(/\s+/g, " ").trim();
}
/** The wide spine shows each entry's name beside its icon, so a tooltip would only repeat it,
 * unless the name is cut short. */
function named(control: HTMLElement) {
  const name = control.querySelector<HTMLElement>(":scope > .alloy-spine-name");
  return !!name?.offsetParent && name.scrollWidth <= name.clientWidth;
}
function available(control: HTMLElement) {
  return (
    control.isConnected &&
    !!labelFor(control) &&
    !control.closest('dialog:not([open]), [hidden], [aria-hidden="true"]') &&
    !named(control)
  );
}

/** One scoped tooltip owner also covers Alloy's portaled menus and dialogs. */
export function AlloyTooltips() {
  const id = useId(),
    location = useLocation();
  const [active, setActive] = useState<{ anchor: HTMLElement; label: string } | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const dismiss = useRef<() => void>(() => {});

  useEffect(() => {
    let candidate: HTMLElement | null = null;
    let suppressed: HTMLElement | null = null;
    let source: "pointer" | "keyboard" | null = null;
    let hoverTimer: ReturnType<typeof setTimeout> | undefined;
    let navigationTimer: ReturnType<typeof setTimeout> | undefined;
    const clearHover = () => {
      clearTimeout(hoverTimer);
      hoverTimer = undefined;
    };
    const clearNavigation = () => {
      clearTimeout(navigationTimer);
      navigationTimer = undefined;
    };
    function hide() {
      clearHover();
      candidate = null;
      source = null;
      setActive(null);
    }
    dismiss.current = () => {
      suppressed = candidate;
      clearNavigation();
      hide();
    };
    function find(target: EventTarget | null) {
      if (!(target instanceof Element)) return null;
      const control = target.closest<HTMLElement>("[data-tooltip]");
      return control?.closest(".alloy-app") && available(control) ? control : null;
    }
    function show(control: HTMLElement, origin: "pointer" | "keyboard") {
      clearHover();
      if (candidate !== control) setActive(null);
      candidate = control;
      source = origin;
      if (suppressed === control) return;
      suppressed = null;
      if (origin === "keyboard") setActive({ anchor: control, label: labelFor(control) });
      else
        hoverTimer = setTimeout(() => {
          if (available(control)) setActive({ anchor: control, label: labelFor(control) });
        }, 350);
    }
    function pointerOver(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      clearNavigation();
      if (surface.current?.contains(event.target as Node)) {
        clearHover();
        return;
      }
      const control = find(event.target);
      if (control && !control.contains(event.relatedTarget as Node)) show(control, "pointer");
    }
    function pointerOut(event: PointerEvent) {
      const target = event.target as Node,
        next = event.relatedTarget as Node;
      if (suppressed?.contains(target) && !suppressed.contains(next)) suppressed = null;
      if (candidate?.contains(next) || surface.current?.contains(next)) return;
      if (
        source === "pointer" &&
        (candidate?.contains(target) || surface.current?.contains(target))
      ) {
        // Pointer hints end on pointer leave, even if the button still has focus.
        clearHover();
        hoverTimer = setTimeout(hide, 120);
      }
    }
    function focusIn(event: FocusEvent) {
      if (source === "keyboard" && !candidate?.contains(event.target as Node)) hide();
    }
    function focusOut(event: FocusEvent) {
      if (source === "keyboard" && !candidate?.contains(event.relatedTarget as Node)) hide();
    }
    function keyDown(event: KeyboardEvent) {
      clearNavigation();
      if (["Escape", "Enter", " "].includes(event.key)) {
        dismiss.current();
        return;
      }
      if (
        !["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(
          event.key
        ) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const before = document.activeElement;
      const existingSurfaces = new Set(
        [...document.querySelectorAll(surfaces)].filter(
          node => !node.closest('dialog:not([open]), [hidden], [aria-hidden="true"]')
        )
      );
      hide();
      suppressed = null;
      // Read the final focus after this navigation key's handlers and default action.
      // Opening a new surface or restoring focus outside such a key never opts in.
      navigationTimer = setTimeout(() => {
        const control = find(document.activeElement);
        const containingSurface = control?.closest(surfaces);
        if (
          control &&
          document.activeElement !== before &&
          (!containingSurface || existingSurfaces.has(containingSurface))
        )
          show(control, "keyboard");
      }, 0);
    }
    function activate() {
      dismiss.current();
    }
    const observer = new MutationObserver(() => {
      if (candidate && !available(candidate)) dismiss.current();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "hidden", "aria-hidden", "data-tooltip"]
    });
    document.addEventListener("pointerover", pointerOver);
    document.addEventListener("pointerout", pointerOut);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", focusOut);
    document.addEventListener("keydown", keyDown, true);
    document.addEventListener("pointerdown", activate, true);
    document.addEventListener("click", activate, true);
    window.addEventListener("blur", activate);
    return () => {
      clearHover();
      clearNavigation();
      observer.disconnect();
      document.removeEventListener("pointerover", pointerOver);
      document.removeEventListener("pointerout", pointerOut);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", focusOut);
      document.removeEventListener("keydown", keyDown, true);
      document.removeEventListener("pointerdown", activate, true);
      document.removeEventListener("click", activate, true);
      window.removeEventListener("blur", activate);
    };
  }, []);

  useLayoutEffect(() => dismiss.current(), [location.key]);
  const activeAnchor = active?.anchor;
  useLayoutEffect(() => {
    if (!activeAnchor || !surface.current) return;
    const anchor = activeAnchor,
      node = surface.current;
    const describedBy = new Set(
      (anchor.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean)
    );
    describedBy.add(id);
    anchor.setAttribute("aria-describedby", [...describedBy].join(" "));
    function place() {
      if (!available(anchor)) {
        dismiss.current();
        return;
      }
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft || 0) + 16,
        top = (viewport?.offsetTop || 0) + 16;
      const right = left + (viewport?.width || innerWidth) - 32;
      const bottom = top + (viewport?.height || innerHeight) - 32;
      const box = anchor.getBoundingClientRect(),
        tip = node.getBoundingClientRect();
      if (box.bottom < top || box.top > bottom || box.right < left || box.left > right) {
        dismiss.current();
        return;
      }
      node.style.left = `${Math.max(left, Math.min(box.left + (box.width - tip.width) / 2, right - tip.width))}px`;
      const y = box.top - tip.height - 8 >= top ? box.top - tip.height - 8 : box.bottom + 8;
      node.style.top = `${Math.max(top, Math.min(y, bottom - tip.height))}px`;
    }
    const observer = new MutationObserver(() => {
      if (!available(anchor)) dismiss.current();
      else
        setActive(current =>
          current?.anchor === anchor ? { anchor, label: labelFor(anchor) } : current
        );
    });
    observer.observe(anchor, { attributes: true, attributeFilter: ["data-tooltip"] });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    resize?.observe(node);
    resize?.observe(anchor);
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      resize?.disconnect();
      const remaining = (anchor.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter(value => value && value !== id);
      if (remaining.length) anchor.setAttribute("aria-describedby", remaining.join(" "));
      else anchor.removeAttribute("aria-describedby");
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [activeAnchor, id]);
  const host = active?.anchor.closest("dialog") || active?.anchor.closest(".alloy-app");
  return active && host
    ? createPortal(
        <div id={id} ref={surface} role="tooltip" className="alloy-tooltip">
          {active.label}
        </div>,
        host
      )
    : null;
}
