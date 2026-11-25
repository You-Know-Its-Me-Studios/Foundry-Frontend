/** Marks `data-header-switch` on the root while a header switch is pressed or focused (styles.css), the
 * states `:active` and `:focus` give it. */
export function installHeaderSwitchState(target: Document = document) {
  const root = target.documentElement;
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
  target.addEventListener("pointerdown", pointer, true);
  target.addEventListener("pointerup", released, true);
  target.addEventListener("pointercancel", released, true);
  target.addEventListener("focusin", focusIn, true);
  target.addEventListener("focusout", focusOut, true);
  return () => {
    target.removeEventListener("pointerdown", pointer, true);
    target.removeEventListener("pointerup", released, true);
    target.removeEventListener("pointercancel", released, true);
    target.removeEventListener("focusin", focusIn, true);
    target.removeEventListener("focusout", focusOut, true);
    delete root.dataset.headerSwitch;
  };
}
