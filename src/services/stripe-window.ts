/** Reserve a tab during the click, before awaiting an authorized provider link. */
export async function openStripeWindow(
  load: () => Promise<{ url?: string }>,
  active: () => boolean = () => true
) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow a new tab to continue Stripe setup, then try again.");
  tab.opener = null;
  const doc = tab.document;
  doc.title = "Opening Stripe — Foundry";
  doc.documentElement.style.colorScheme = "light";
  doc.body.style.cssText =
    "margin:0;min-height:100vh;display:grid;place-items:center;background:#F5F2EB;color:#1F2623;font:16px/1.6 system-ui,sans-serif";
  const panel = doc.createElement("main");
  panel.style.cssText = "max-width:420px;padding:32px";
  const brand = doc.createElement("img");
  brand.src = new URL("/media/foundry-f.png", window.location.origin).href;
  brand.alt = "Foundry";
  // The F is 139 x 144, so its width follows from this height.
  brand.height = 44;
  brand.style.width = "auto";
  const heading = doc.createElement("h1");
  heading.style.cssText = "font-size:24px;margin:20px 0 8px";
  heading.textContent = "Opening Stripe…";
  const message = doc.createElement("p");
  message.textContent = "Preparing your secure Stripe setup.";
  const back = doc.createElement("button");
  back.type = "button";
  back.textContent = "Return to Foundry";
  back.hidden = true;
  back.style.cssText =
    "padding:10px 16px;border:0;border-radius:6px;background:#B5472E;color:#FFFFFF;font:inherit;cursor:pointer";
  back.onclick = () => {
    window.focus();
    tab.close();
  };
  panel.append(brand, heading, message, back);
  doc.body.replaceChildren(panel);
  try {
    if (!active()) throw new Error("Your account changed. Return to Foundry to open Stripe again.");
    const result = await load();
    if (!active()) throw new Error("Your account changed. Return to Foundry to open Stripe again.");
    if (tab.closed) throw new Error("The Stripe tab was closed. Open setup again.");
    if (!result.url)
      throw new Error("Stripe could not be opened. Refresh payment status and try again.");
    const url = new URL(result.url);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !(url.hostname === "stripe.com" || url.hostname.endsWith(".stripe.com"))
    )
      throw new Error("The Stripe destination is unavailable. Please try again.");
    tab.location.replace(url.href);
  } catch (error) {
    if (!tab.closed) {
      doc.title = "Stripe Setup — Foundry";
      heading.textContent = "Couldn’t Open Stripe";
      message.textContent =
        error instanceof Error ? error.message : "Return to Foundry and try again.";
      back.hidden = false;
    }
    throw error;
  }
}
