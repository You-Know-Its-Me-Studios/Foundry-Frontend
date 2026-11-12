import type { KeyboardEvent } from "react";
import { hasCommandModifier } from "../app/keyboardShortcuts";

/** Use the form's real submit control so validation and pending-state guards apply. */
export function submitMessageOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (
    event.defaultPrevented ||
    event.key !== "Enter" ||
    event.shiftKey ||
    hasCommandModifier(event) ||
    event.nativeEvent.isComposing ||
    event.keyCode === 229
  )
    return;
  event.preventDefault();
  if (event.repeat) return;
  const form = event.currentTarget.form;
  const submit =
    form &&
    Array.from(form.elements).find(
      (element): element is HTMLButtonElement =>
        element instanceof HTMLButtonElement && element.type === "submit"
    );
  if (submit && !submit.matches(":disabled")) form.requestSubmit(submit);
}
