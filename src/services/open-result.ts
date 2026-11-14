/** Reserve a window in the click handler before requesting a protected URL. */
export async function openResult(destination: () => Promise<{ url: string }>) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups for Foundry and try again.");
  tab.opener = null;
  tab.document.body.textContent = "Opening…";
  try {
    const result = await destination();
    const url = new URL(result.url, window.location.href);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
      throw new Error("This destination is unavailable.");
    if (tab.closed) return;
    const link = tab.document.createElement("a");
    link.href = url.href;
    link.rel = "noopener noreferrer";
    link.referrerPolicy = "no-referrer";
    tab.document.body.appendChild(link);
    link.click();
  } catch (error) {
    tab.close();
    throw error;
  }
}
