import { ALLOY_ORIGIN, canonicalDestination, isAlloyHostname } from "../domain/origins";
export const ALLOY_PRODUCTION_URL = ALLOY_ORIGIN;

/** Validate a known destination without consuming the browser's link activation. */
export function alloyDestination(href: string): string | null {
  try {
    const url = new URL(href, window.location.origin);
    return !url.username &&
      !url.password &&
      (url.origin === ALLOY_ORIGIN ||
        (url.origin === window.location.origin &&
          (isAlloyHostname(url.hostname) || /^\/alloy(?:\/|$)/.test(url.pathname))))
      ? canonicalDestination(url.href)
      : null;
  } catch {
    return null;
  }
}

/** Reserve the tab during the user gesture, before an asynchronous mutation. */
export async function openAlloyTab(destination: () => Promise<string>) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups for Foundry, then try opening Alloy again.");
  tab.opener = null;
  const referrer = tab.document.createElement("meta");
  referrer.name = "referrer";
  referrer.content = "no-referrer";
  tab.document.head.appendChild(referrer);
  (
    window as Window & { applyApplicationBranding?: (path: string, target: Document) => void }
  ).applyApplicationBranding?.("/alloy", tab.document);
  tab.document.body.textContent = "Opening your Alloy conversation…";
  try {
    const href = await destination();
    if (!/^\/alloy(?:\/|\?|#|$)/.test(href))
      throw new Error("This Alloy destination is unavailable.");
    if (!tab.closed) {
      const link = tab.document.createElement("a");
      link.href = canonicalDestination(href);
      link.target = "_self";
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
      tab.document.body.appendChild(link);
      link.click();
    }
  } catch (error) {
    tab.close();
    throw error;
  }
}
export function openAlloyConversation(start: () => Promise<{ id: string } | undefined>) {
  return (async () => {
    const conversation = await start();
    if (!conversation) throw new Error("The conversation could not be opened. Please retry.");
    window.location.assign(
      `/workspace/recruitment/conversations/${encodeURIComponent(conversation.id)}`
    );
  })();
}
