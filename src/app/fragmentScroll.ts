/** Follow a route fragment after its lazy content is visible, without pulling
 * someone back after they have started interacting with the page. */
let firstDocumentLoad = true;
export function followPageFragment(root: HTMLElement, hash: string) {
  // On the first load the browser has already scrolled for the URL: to a passage link's
  // highlighted text (#section:~:text=…, whose directive never reaches location.hash), to a plain
  // anchor, or back to a reloaded position. Scrolling again to the section top would undo that.
  const initial = firstDocumentLoad;
  firstDocumentLoad = false;
  if (initial && window.scrollY > 0) return;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return;
  }
  if (!id) return;
  let stopped = false;
  let frame = 0;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("keydown", stop);
  };
  const reveal = () => {
    frame = 0;
    if (stopped) return;
    const target = document.getElementById(id);
    if (
      !target ||
      !root.contains(target) ||
      target.closest('[hidden], [data-covered="true"]') ||
      !target.getClientRects().length
    )
      return;
    target.scrollIntoView({ block: "start" });
    stop();
  };
  const schedule = () => {
    if (!stopped && !frame) frame = requestAnimationFrame(reveal);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden", "data-covered"]
  });
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("keydown", stop);
  schedule();
  return stop;
}
