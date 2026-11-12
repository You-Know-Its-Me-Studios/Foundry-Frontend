import { useEffect, useRef, useState, type RefObject } from "react";

type KeyModifiers = { altKey: boolean; ctrlKey: boolean; metaKey: boolean };

export function hasCommandModifier(event: KeyModifiers) {
  return event.altKey || event.ctrlKey || event.metaKey;
}

/** Read the runtime platform; the binding never depends on a rendered key label. */
function primaryModifier() {
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
    ? "Meta"
    : "Control";
}

function isAvailable(element: Element) {
  return (
    !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
    element.getClientRects().length > 0
  );
}

/** A background menu must not consume Escape intended for a nested/top-layer surface. */
export function shouldDismissOnEscape(event: KeyboardEvent, surface: HTMLElement | null) {
  if (
    !surface ||
    event.key !== "Escape" ||
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229 ||
    hasCommandModifier(event)
  )
    return false;
  const modal = document.querySelector("dialog[open]");
  if (modal && !modal.contains(surface)) return false;
  const target = event.composedPath().find((entry): entry is Element => entry instanceof Element);
  const focusedSurface = target?.closest(
    'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-shortcut-boundary]'
  );
  return !focusedSurface || focusedSurface.contains(surface);
}

/** Application actions yield to editors and open interaction surfaces. */
export function usePrimaryShortcut({
  key,
  scope,
  allowFrom,
  enabled = true,
  invoke
}: {
  key: string;
  scope: RefObject<HTMLElement | null>;
  allowFrom?: RefObject<HTMLElement | null>;
  enabled?: boolean;
  invoke: () => boolean;
}) {
  const action = useRef(invoke);
  const [ariaShortcut, setAriaShortcut] = useState<string>();
  useEffect(() => {
    action.current = invoke;
  }, [invoke]);
  useEffect(() => {
    const modifier = primaryModifier();
    setAriaShortcut(`${modifier}+${key.toUpperCase()}`);
    if (!enabled) return;
    const handle = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== key.toLowerCase()
      )
        return;
      if (modifier === "Meta" ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey)
        return;
      const root = scope.current;
      if (!root || !isAvailable(root)) return;
      const target = event
        .composedPath()
        .find((entry): entry is Element => entry instanceof Element);
      if (
        target &&
        target !== document.body &&
        target !== document.documentElement &&
        !root.contains(target)
      )
        return;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]'
        ) &&
        !allowFrom?.current?.contains(target)
      )
        return;
      if (
        [
          ...document.querySelectorAll(
            'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], details[open][data-shortcut-boundary], [data-shortcut-boundary]:not(details)'
          )
        ].some(isAvailable)
      )
        return;
      if (action.current()) event.preventDefault();
    };
    // Bubble after the focused control/React handler has had the first opportunity.
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [key, scope, allowFrom, enabled]);
  return ariaShortcut;
}
