import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { publicIndexCandidate } from "../domain/public-routes";
import {
  getClientPreviewOverrides,
  subscribeClientPreviewOverrides,
  type ClientPreviewOverrides
} from "../debug/bridge";
import { Link } from "./ApplicationNavigation";

const EMPTY_CLIENT_PREVIEW: Readonly<ClientPreviewOverrides> = Object.freeze({});
const readClientPreview = () => getClientPreviewOverrides();
const subscribeClientPreview = (listener: () => void) =>
  subscribeClientPreviewOverrides(listener);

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
const SECONDARY_VISIT_KEY = "foundry:analytics-consent:seen-landing";
export const openAnalyticsSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

function hasSeenLandingVisit(): boolean {
  try {
    return window.sessionStorage.getItem(SECONDARY_VISIT_KEY) === "1";
  } catch {
    return false;
  }
}

function markLandingVisit() {
  try {
    window.sessionStorage.setItem(SECONDARY_VISIT_KEY, "1");
  } catch {
    // Storage unavailable; navigating to a second page still unlocks the prompt in-session.
  }
}

/**
 * Asks whether Clarity may use cookies (analytics storage); declining is one click, like accepting.
 * Clarity stays cookie-free by default until accepted. To avoid covering mobile hero CTAs or
 * interrupting cold first paint, the prompt waits until a secondary visit/navigation unless the
 * visitor explicitly opens Analytics Settings from the footer.
 */
export function AnalyticsConsent() {
  const { pathname } = useLocation();
  const [undecided, setUndecided] = useState(false);
  const [requested, setRequested] = useState(false);
  const [eligibleVisit, setEligibleVisit] = useState(() => hasSeenLandingVisit());
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const initialPathRef = useRef<string | null>(null);
  const clientPreview = useSyncExternalStore(
    subscribeClientPreview,
    readClientPreview,
    () => EMPTY_CLIENT_PREVIEW
  );

  useEffect(() => {
    setPreviewDismissed(false);
  }, [clientPreview.analyticsConsent]);

  useEffect(() => {
    setUndecided(!!window.foundryAnalytics?.available && !window.foundryAnalytics.choice());
    const reopen = () => setRequested(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);

  useEffect(() => {
    if (!publicIndexCandidate(pathname)) return;
    if (initialPathRef.current === null) {
      initialPathRef.current = pathname;
      if (hasSeenLandingVisit()) {
        setEligibleVisit(true);
      } else {
        markLandingVisit();
      }
      return;
    }
    if (pathname !== initialPathRef.current) {
      markLandingVisit();
      setEligibleVisit(true);
    }
  }, [pathname]);

  const previewUndecided = clientPreview.analyticsConsent === "undecided" && !previewDismissed;
  if (!requested && !previewUndecided && !(undecided && eligibleVisit && publicIndexCandidate(pathname)))
    return null;
  const decide = (value: Choice) => {
    if (previewUndecided) {
      setPreviewDismissed(true);
      return;
    }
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
