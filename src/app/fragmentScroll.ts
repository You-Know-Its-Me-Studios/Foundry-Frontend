/** Follow a route fragment after its lazy content is visible, without pulling
 * someone back after they have started interacting with the page. */
export function followPageFragment(root: HTMLElement, hash: string) {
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
