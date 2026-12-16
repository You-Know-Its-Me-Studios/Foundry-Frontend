import { useEffect } from "react";
import { usePerson } from "../app/state";
import { RequireSession } from "../components/ui";
import { Home } from "../pages/Home";
import { openFirstVisitPicker } from "./tourStore";

/** Dedicated `/welcome` entry route (landed on right after Foundry sign-up).
 * Renders the live Discover canvas underneath and opens the FirstVisitPicker modal/sheet. */
export function WelcomeRoute() {
  const person = usePerson();
  useEffect(() => {
    if (!person?.id) return;
    openFirstVisitPicker({ source: "welcome" });
  }, [person?.id]);

  return (
    <RequireSession>
      <Home />
    </RequireSession>
  );
}
