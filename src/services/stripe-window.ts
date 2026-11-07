/** Reserve a tab during the click, before awaiting an authorized provider link. */
export async function openStripeWindow(load: () => Promise<{ url?: string }>, active: () => boolean = () => true) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow a new tab to continue Stripe setup, then try again.");
  tab.opener = null;
  try {
    const result = await load();
    if (!active()) { tab.close(); return; }
    if (!result.url) throw new Error("Stripe could not be opened. Refresh payment status and try again.");
    const url = new URL(result.url);
    if (url.protocol !== "https:" || !(url.hostname === "stripe.com" || url.hostname.endsWith(".stripe.com"))) throw new Error("The Stripe destination is unavailable. Please try again.");
    tab.location.replace(url.href);
  } catch (error) { tab.close(); throw error; }
}
