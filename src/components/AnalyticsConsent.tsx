import { useEffect, useState } from "react";
import { Link } from "./ApplicationNavigation";

type Choice = "granted" | "denied";
declare global {
  interface Window {
    /** Set by /clarity.js, which loads Microsoft Clarity on public pages only. */
    foundryAnalytics?: { choice(): Choice | null; setChoice(value: Choice): void; route(path: string): void };
  }
}
const OPEN_EVENT = "foundry:analytics-settings";
export const openAnalyticsSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

/** Asks once whether Clarity may use cookies (analytics storage); declining is one click, like accepting. */
export function AnalyticsConsent() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (window.foundryAnalytics && !window.foundryAnalytics.choice()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);
  if (!open) return null;
  const decide = (value: Choice) => {
    window.foundryAnalytics?.setChoice(value);
    setOpen(false);
  };
  return (
    <section className="analytics-consent" role="region" aria-label="Analytics Choice">
      <p>
        Foundry uses Microsoft Clarity to see how visitors use public pages. Text and inputs are
        masked, and private areas are never recorded. Accepting lets Clarity use cookies that connect
        your visits; declining keeps it cookie-free.{" "}
        <Link to="/privacy">Privacy Policy</Link>
      </p>
      <div className="actions">
        <button type="button" className="button" onClick={() => decide("granted")}>
          Accept analytics
        </button>
        <button type="button" className="button" onClick={() => decide("denied")}>
          Decline
        </button>
      </div>
    </section>
  );
}
