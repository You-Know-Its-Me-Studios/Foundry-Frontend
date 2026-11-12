/** Keep browser text-field focus heuristics from adding mouse-click outlines. */
export function installInputModality(target: Document = document) {
  target.documentElement.dataset.inputMode = "pointer";
  const pointer = () => {
    target.documentElement.dataset.inputMode = "pointer";
  };
  const keyboard = (event: KeyboardEvent) => {
    if (
      ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
    )
      target.documentElement.dataset.inputMode = "keyboard";
  };
  target.addEventListener("pointerdown", pointer, true);
  target.addEventListener("keydown", keyboard, true);
  return () => {
    target.removeEventListener("pointerdown", pointer, true);
    target.removeEventListener("keydown", keyboard, true);
    delete target.documentElement.dataset.inputMode;
  };
}
