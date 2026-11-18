import type { MouseEvent } from "react";

export function focusSwitchWithoutScroll(event: MouseEvent<HTMLInputElement>) {
  if (event.button !== 0) return;
  // Replace the press's default focus so the sticky toolbar cannot pull the page toward it.
  event.preventDefault();
  event.currentTarget.focus({ preventScroll: true });
}
