function validatedHttpUrl(raw: string): string {
  const url = new URL(raw, window.location.href);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new Error("This link isn't available.");
  return url.href;
}

/** Save a protected file without opening an about:blank pop-up tab. The server
 * responds with Content-Disposition: attachment so the browser downloads in place
 * without leaving the current page. */
export async function downloadResult(
  destination: () => Promise<{ url: string }>,
  filename?: string
) {
  const result = await destination();
  const href = validatedHttpUrl(result.url);
  const link = document.createElement("a");
  link.href = href;
  link.rel = "noopener noreferrer";
  link.referrerPolicy = "no-referrer";
  if (filename) link.download = filename;
  else link.setAttribute("download", "");
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Reserve a window in the click handler before requesting a protected external web page URL. */
export async function openResult(destination: () => Promise<{ url: string }>) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups for Foundry and try again.");
  tab.opener = null;
  tab.document.body.textContent = "Opening…";
  try {
    const result = await destination();
    const href = validatedHttpUrl(result.url);
    if (tab.closed) return;
    const link = tab.document.createElement("a");
    link.href = href;
    link.rel = "noopener noreferrer";
    link.referrerPolicy = "no-referrer";
    tab.document.body.appendChild(link);
    link.click();
  } catch (error) {
    tab.close();
    throw error;
  }
}
