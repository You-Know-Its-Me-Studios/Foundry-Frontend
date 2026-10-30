import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { FLUX_AVATAR } from "./ui";

/** Focus stays in the message input; the portal only supplies command choices. */
export function useSlashCommands(
  input: RefObject<HTMLTextAreaElement | null>,
  body: string,
  enabled: boolean,
  change: (body: string) => void,
) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState(0);
  const [composing, setComposing] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const token = body.match(/^\/[a-z]*/)?.[0];
  const matching =
    !!token &&
    "/flux".startsWith(token) &&
    (body.length === token.length || /\s/.test(body[token.length]));
  const open =
    enabled &&
    focused &&
    matching &&
    caret <= token!.length &&
    !dismissed &&
    !composing;
  useEffect(() => {
    if (!body.startsWith("/")) setDismissed(false);
  }, [body]);
  useEffect(() => {
    if (!enabled) setDismissed(false);
  }, [enabled]);
  const host = input.current?.closest(".alloy-app");
  function choose() {
    if (!open || !token) return;
    const rest = body.slice(token.length);
    change(`/flux${rest.startsWith(" ") ? rest : ` ${rest}`}`);
    setDismissed(true);
    requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true });
      input.current?.setSelectionRange(6, 6);
    });
  }
  useLayoutEffect(() => {
    if (!open || !surface.current || !input.current) return;
    const node = surface.current,
      anchor = input.current.closest(".alloy-composer") || input.current;
    function place() {
      const box = anchor.getBoundingClientRect(),
        viewport = window.visualViewport;
      const x = (viewport?.offsetLeft || 0) + 16,
        y = (viewport?.offsetTop || 0) + 16;
      const right = x + (viewport?.width || innerWidth) - 32,
        bottom = y + (viewport?.height || innerHeight) - 32;
      const width = Math.max(0, Math.min(360, right - x));
      node.style.width = `${width}px`;
      const above = Math.max(0, box.top - y - 8),
        below = Math.max(0, bottom - box.bottom - 8);
      const useAbove = above >= 64 || above >= below;
      node.style.maxHeight = `${useAbove ? above : below}px`;
      const height = node.getBoundingClientRect().height;
      node.style.left = `${Math.max(x, Math.min(box.left, right - width))}px`;
      node.style.top = `${Math.max(y, useAbove ? box.top - 8 - height : box.bottom + 8)}px`;
    }
    function outside(event: PointerEvent) {
      if (
        !node.contains(event.target as Node) &&
        event.target !== input.current
      )
        setDismissed(true);
    }
    place();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(place);
    observer?.observe(anchor);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer?.disconnect();
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open, host, input]);
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composing || event.nativeEvent.isComposing || event.keyCode === 229)
      return true;
    if (!open) return false;
    if (event.key === "Enter" && event.shiftKey) return false;
    if (
      ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key)
    ) {
      event.preventDefault();
      if (event.key === "Escape") setDismissed(true);
      else if (event.key === "Enter" || event.key === "Tab") choose();
      return true;
    }
    return false;
  }
  return {
    onKeyDown,
    inputProps: {
      ref: input,
      "aria-autocomplete": "list" as const,
      "aria-controls": open ? id : undefined,
      "aria-activedescendant": open ? `${id}-flux` : undefined,
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
      onSelect: () => setCaret(input.current?.selectionStart || 0),
      onCompositionStart: () => setComposing(true),
      onCompositionEnd: () => setComposing(false),
    },
    popup:
      open && host
        ? createPortal(
            <div
              ref={surface}
              id={id}
              role="listbox"
              aria-label="Commands"
              className="alloy-slash-commands"
            >
              <div
                role="option"
                id={`${id}-flux`}
                aria-selected="true"
                aria-label="/flux — Ask Flux AI"
                onPointerDown={(event) => event.preventDefault()}
                onClick={choose}
              >
                <img src={FLUX_AVATAR} width={24} height={24} alt="" />
                <span>
                  <strong>/flux</strong>
                  <small>Ask Flux AI</small>
                </span>
              </div>
            </div>,
            host,
          )
        : null,
  };
}
