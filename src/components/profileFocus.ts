export function focusProfileField(key?: string, options?: FocusOptions) {
  requestAnimationFrame(() => {
    const fields = [...document.querySelectorAll<HTMLElement>("[data-field]")];
    const field =
      fields.find(el => el.dataset.field === key) ||
      fields.find(el => el.querySelector("[aria-invalid=true]"));
    field?.querySelector<HTMLElement>("input,textarea,select,summary,button")?.focus(options);
  });
}
