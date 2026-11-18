/** Self-contained so the initial document and React measure the same header. */
export function headerNeedsCollapse(header: HTMLElement) {
  const inner = header.querySelector<HTMLElement>(".site-header-inner");
  const navigation = header.querySelector<HTMLElement>("#app-navigation");
  const brand = header.querySelector<HTMLElement>(".brand");
  const account =
    header.querySelector<HTMLElement>(".header-actions") ||
    header.querySelector<HTMLElement>(".header-account-slot");
  if (!inner || !navigation || !brand) return false;
  const style = getComputedStyle(inner);
  if (style.display === "grid") return true;
  const probe = navigation.cloneNode(true) as HTMLElement;
  // The initial document can collapse before React moves these links into navigation.
  const inlineAbout = account?.querySelector(".secondary-navigation");
  if (inlineAbout && getComputedStyle(inlineAbout).display === "none") {
    probe.appendChild(inlineAbout.cloneNode(true));
  }
  if (account && probe.querySelector(".secondary-navigation")) {
    probe.style.columnGap = getComputedStyle(account).columnGap;
  }
  probe.removeAttribute("id");
  probe.dataset.open = "false";
  probe.querySelectorAll("details[open]").forEach(child => child.removeAttribute("open"));
  probe.querySelectorAll("[id]").forEach(child => child.removeAttribute("id"));
  probe.className = "site-navigation site-navigation-measure";
  probe.setAttribute("aria-hidden", "true");
  probe.inert = true;
  inner.appendChild(probe);
  const required =
    probe.getBoundingClientRect().width +
    brand.getBoundingClientRect().width +
    (account?.getBoundingClientRect().width || 0);
  const available =
    inner.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const gaps = parseFloat(style.columnGap || "24") * 2;
  probe.remove();
  return required + gaps > available;
}

/** Runs directly after the initial header, without waiting for the app bundle. */
export function initialHeaderFitScript() {
  return `(function(measure){const header=document.currentScript.previousElementSibling;let observer;const fit=()=>{if(!header.isConnected){observer?.disconnect();return;}header.dataset.navigation=measure(header)?"collapsed":"inline";};fit();observer=new ResizeObserver(fit);observer.observe(header.querySelector(".site-header-inner"));document.fonts.ready.then(fit);})(${headerNeedsCollapse.toString()});`;
}
