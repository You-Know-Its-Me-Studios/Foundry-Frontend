import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { publicIndexCandidate } from "../domain/public-routes";
import { Link } from "./ApplicationNavigation";

type Choice = "granted" | "denied";
declare global {
  interface Window {
    /** Set by /clarity.js, which runs Microsoft Clarity only on pages the app reports as public. */
    foundryAnalytics?: {
      available: boolean;
      choice(): Choice | null;
      setChoice(value: Choice): void;
      route(isPublic: boolean): void;
    };
  }
}
const OPEN_EVENT = "foundry:analytics-settings";
export const openAnalyticsSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

/**
 * Asks once whether Clarity may use cookies (analytics storage); declining is one click, like accepting.
 * The question appears only on pages Clarity can record, so it never covers sign-in, registration or
 * member pages. The footer's settings link opens it anywhere.
 */
export function AnalyticsConsent() {
  const { pathname } = useLocation();
  const [undecided, setUndecided] = useState(false);
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    setUndecided(!!window.foundryAnalytics?.available && !window.foundryAnalytics.choice());
    const reopen = () => setRequested(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);
  if (!requested && !(undecided && publicIndexCandidate(pathname))) return null;
  const decide = (value: Choice) => {
    window.foundryAnalytics?.setChoice(value);
    setUndecided(false);
    setRequested(false);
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
        <button type="button" className="button subtle" onClick={() => decide("denied")}>
          Decline
        </button>
      </div>
    </section>
  );
}
