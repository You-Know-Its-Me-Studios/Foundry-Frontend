import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";

const controls = 'button, a[href], [role="button"], label.alloy-upload, [data-tooltip]';
function labelFor(control: HTMLElement) {
  return (control.dataset.tooltip || control.getAttribute("aria-label") ||
    control.querySelector("strong, h2, h3")?.textContent || control.textContent || "")
    .replace(/\s+/g, " ").trim();
}

/** One scoped tooltip owner also covers Alloy's portaled menus and dialogs. */
export function AlloyTooltips() {
  const id = useId(), location = useLocation();
  const [active, setActive] = useState<{ anchor: HTMLElement; label: string } | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const dismiss = useRef<() => void>(() => {});

  useEffect(() => {
    let candidate: HTMLElement | null = null;
    let suppressed: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clearTimer = () => { if (timer) clearTimeout(timer); };
    function hide() { clearTimer(); setActive(null); }
    dismiss.current = () => { suppressed = candidate; hide(); };
    function find(target: EventTarget | null) {
      if (!(target instanceof Element)) return null;
      const control = target.closest<HTMLElement>(controls);
      return control?.closest(".alloy-app") && control.dataset.tooltip !== "off" ? control : null;
    }
    function show(control: HTMLElement, delay: number) {
      clearTimer();
      if (candidate !== control) setActive(null);
      candidate = control;
      if (suppressed === control) return;
      suppressed = null;
      const label = labelFor(control);
      if (!label) { hide(); return; }
      timer = setTimeout(() => {
        if (control.isConnected) setActive({ anchor: control, label: labelFor(control) });
      }, delay);
    }
    function pointerOver(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      if (surface.current?.contains(event.target as Node)) { clearTimer(); return; }
      const control = find(event.target);
      if (control && !control.contains(event.relatedTarget as Node)) show(control, 350);
    }
    function pointerOut(event: PointerEvent) {
      const target = event.target as Node, next = event.relatedTarget as Node;
      if (candidate?.contains(next) || surface.current?.contains(next)) return;
      if (candidate?.contains(target) || surface.current?.contains(target)) {
        suppressed = null;
        if (candidate?.contains(document.activeElement)) return;
        clearTimer(); timer = setTimeout(hide, 120);
      }
    }
    function focusIn(event: FocusEvent) { const control = find(event.target); if (control) show(control, 0); }
    function focusOut(event: FocusEvent) {
      if (candidate?.contains(event.relatedTarget as Node)) return;
      suppressed = null; hide();
    }
    function keyDown(event: KeyboardEvent) { if (event.key === "Escape") dismiss.current(); }
    function pointerDown() { dismiss.current(); }
    document.addEventListener("pointerover", pointerOver);
    document.addEventListener("pointerout", pointerOut);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", focusOut);
    document.addEventListener("keydown", keyDown, true);
    document.addEventListener("pointerdown", pointerDown);
    return () => {
      clearTimer();
      document.removeEventListener("pointerover", pointerOver);
      document.removeEventListener("pointerout", pointerOut);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", focusOut);
      document.removeEventListener("keydown", keyDown, true);
      document.removeEventListener("pointerdown", pointerDown);
    };
  }, []);

  useEffect(() => dismiss.current(), [location.key]);
  useLayoutEffect(() => {
    if (!active || !surface.current) return;
    const { anchor } = active, node = surface.current;
    const describedBy = new Set((anchor.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    describedBy.add(id); anchor.setAttribute("aria-describedby", [...describedBy].join(" "));
    function place() {
      if (!anchor.isConnected) { dismiss.current(); return; }
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft || 0) + 16, top = (viewport?.offsetTop || 0) + 16;
      const right = left + (viewport?.width || innerWidth) - 32;
      const bottom = top + (viewport?.height || innerHeight) - 32;
      const box = anchor.getBoundingClientRect(), tip = node.getBoundingClientRect();
      if (box.bottom < top || box.top > bottom || box.right < left || box.left > right) { dismiss.current(); return; }
      node.style.left = `${Math.max(left, Math.min(box.left + (box.width - tip.width) / 2, right - tip.width))}px`;
      const y = box.top - tip.height - 8 >= top ? box.top - tip.height - 8 : box.bottom + 8;
      node.style.top = `${Math.max(top, Math.min(y, bottom - tip.height))}px`;
    }
    const observer = new MutationObserver(() => setActive(current => current?.anchor === anchor ? { anchor, label: labelFor(anchor) } : current));
    observer.observe(anchor, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-label", "data-tooltip"] });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    resize?.observe(node); resize?.observe(anchor);
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect(); resize?.disconnect();
      const remaining = (anchor.getAttribute("aria-describedby") || "").split(/\s+/).filter(value => value && value !== id);
      if (remaining.length) anchor.setAttribute("aria-describedby", remaining.join(" ")); else anchor.removeAttribute("aria-describedby");
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [active?.anchor, id]);
  const host = active?.anchor.closest("dialog") || active?.anchor.closest(".alloy-app");
  return active && host ? createPortal(<div id={id} ref={surface} role="tooltip" className="alloy-tooltip">{active.label}</div>, host) : null;
}
