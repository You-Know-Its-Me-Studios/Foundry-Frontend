/** Marks `data-input-mode` on the root: "keyboard" after Tab or arrow-key movement and "pointer"
 * after a click or tap. Focus rings show only in keyboard mode (styles.css). */
export function installKeyboardFocus(target: Document = document) {
  const root = target.documentElement;
  root.dataset.inputMode = "pointer";
  const pointer = () => {
    root.dataset.inputMode = "pointer";
  };
  const keyboard = (event: KeyboardEvent) => {
    if (["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
      root.dataset.inputMode = "keyboard";
  };
  target.addEventListener("pointerdown", pointer, true);
  target.addEventListener("keydown", keyboard, true);
  return () => {
    target.removeEventListener("pointerdown", pointer, true);
    target.removeEventListener("keydown", keyboard, true);
    delete root.dataset.inputMode;
  };
}
