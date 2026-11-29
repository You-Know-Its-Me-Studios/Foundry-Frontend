/** Self-contained so the initial document and React measure the same section line.
 * The sections collapse into the Sections drawer on phones, and whenever the sections and the
 * account controls no longer fit on one line. */
export function headerNeedsCollapse(header: HTMLElement) {
  const inner = header.querySelector<HTMLElement>(".site-header-inner");
  const navigation = header.querySelector<HTMLElement>("#app-navigation");
  if (!inner || !navigation) return false;
  if (typeof window !== "undefined" && window.innerWidth > 0 && window.innerWidth < 720) return true;
  const style = getComputedStyle(inner);
  const available =
    inner.clientWidth - parseFloat(style.paddingLeft || "0") - parseFloat(style.paddingRight || "0");
  if (available <= 0) return false;
  const account =
    header.querySelector<HTMLElement>(".header-actions") ||
    header.querySelector<HTMLElement>(".header-account-slot");
  const probe = navigation.cloneNode(true) as HTMLElement;
  probe.removeAttribute("id");
  probe.dataset.open = "false";
  probe.querySelectorAll("details[open]").forEach(child => child.removeAttribute("open"));
  probe.querySelectorAll("[id]").forEach(child => child.removeAttribute("id"));
  probe.className = "site-navigation site-navigation-measure";
  probe.setAttribute("aria-hidden", "true");
  probe.inert = true;
  inner.appendChild(probe);
  // The Appearance control leaves the line while it is collapsed. Measure with it in place, or the
  // answer would flip with the state being measured.
  header.setAttribute("data-measuring", "");
  // 44px keeps room for the mark that appears beside the sections once the page scrolls.
  const required = probe.getBoundingClientRect().width + (account?.getBoundingClientRect().width || 0) + 44;
  header.removeAttribute("data-measuring");
  const gap = parseFloat(style.columnGap || "24");
  probe.remove();
  return required + gap * 2 > available;
}

/** Runs directly after the initial header, without waiting for the app bundle. */
export function initialHeaderFitScript() {
  return `(function(measure){const header=document.currentScript.previousElementSibling;let observer;const fit=()=>{if(!header.isConnected){observer?.disconnect();return;}header.dataset.navigation=measure(header)?"collapsed":"inline";};fit();observer=new ResizeObserver(fit);observer.observe(header.querySelector(".site-header-inner"));document.fonts.ready.then(fit);})(${headerNeedsCollapse.toString()});`;
}
