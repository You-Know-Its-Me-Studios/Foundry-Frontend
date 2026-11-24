/** Keep browser text-field focus heuristics from adding mouse-click outlines. */
export function installInputModality(target: Document = document) {
  const root = target.documentElement;
  root.dataset.inputMode = "pointer";
  // `data-header-switch` marks a header switch that is pressed or focused (styles.css), the
  // states `:active` and `:focus` give it.
  const headerSwitch = (node: EventTarget | null) => {
    const element = node instanceof Element ? node : null;
    const control = element?.closest("label")?.control || element;
    return !!control?.matches('input[role="switch"]') && !!control.closest(".site-header, .alloy-context-toolbar");
  };
  let pressing = false,
    focused = false;
  const markSwitch = () => {
    if (pressing || focused) root.dataset.headerSwitch = "true";
    else delete root.dataset.headerSwitch;
  };
  const pointer = (event: PointerEvent) => {
    root.dataset.inputMode = "pointer";
    pressing = headerSwitch(event.target);
    markSwitch();
  };
  const released = () => {
    if (!pressing) return;
    pressing = false;
    markSwitch();
  };
  const focusIn = (event: FocusEvent) => {
    focused = headerSwitch(event.target);
    markSwitch();
  };
  const focusOut = (event: FocusEvent) => {
    focused = headerSwitch(event.relatedTarget);
    markSwitch();
  };
  const keyboard = (event: KeyboardEvent) => {
    if (
      ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
    )
      root.dataset.inputMode = "keyboard";
  };
  target.addEventListener("pointerdown", pointer, true);
  target.addEventListener("pointerup", released, true);
  target.addEventListener("pointercancel", released, true);
  target.addEventListener("focusin", focusIn, true);
  target.addEventListener("focusout", focusOut, true);
  target.addEventListener("keydown", keyboard, true);
  return () => {
    target.removeEventListener("pointerdown", pointer, true);
    target.removeEventListener("pointerup", released, true);
    target.removeEventListener("pointercancel", released, true);
    target.removeEventListener("focusin", focusIn, true);
    target.removeEventListener("focusout", focusOut, true);
    target.removeEventListener("keydown", keyboard, true);
    delete root.dataset.inputMode;
    delete root.dataset.headerSwitch;
  };
}
