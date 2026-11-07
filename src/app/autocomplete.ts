/** Apply the same autocomplete policy to native and dynamically mounted controls. */
export function installAutocompletePolicy() {
  const selector = "form,input,textarea,select";
  const disable = (element: Element) => {
    if (
      element.matches(selector) &&
      element.getAttribute("autocomplete") !== "off"
    )
      element.setAttribute("autocomplete", "off");
    element.querySelectorAll(selector).forEach((control) => {
      if (control.getAttribute("autocomplete") !== "off")
        control.setAttribute("autocomplete", "off");
    });
  };
  disable(document.documentElement);
  new MutationObserver((records) =>
    records.forEach((record) => {
      if (record.type === "attributes") {
        const element = record.target as Element;
        if (element.getAttribute("autocomplete") !== "off")
          element.setAttribute("autocomplete", "off");
      } else
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) disable(node);
        });
    }),
  ).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["autocomplete"],
  });
}
