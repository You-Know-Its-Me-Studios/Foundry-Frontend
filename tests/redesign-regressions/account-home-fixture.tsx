// Isolated browser fixtures, never imported by an application entry point.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router-dom";
import { AppContext } from "../../src/app/state";
import { RouteDataContext } from "../../src/app/data";
import { PageResourceCache } from "../../src/app/resources";
import { emptyPublicView } from "../../src/app/publicSnapshot";
import { HttpFoundry, request } from "../../src/services/api";
import { AlloyUnreadBridge } from "../../src/alloy/AlloyApp";
import { AlloyAppearanceContext } from "../../src/alloy/appearance";
import { Home } from "../../src/pages/Home";
import { Billing } from "../../src/pages/Billing";
import { AmityBillingScreen } from "../../src/alloy/Amity";
import "../../src/fonts.css";
import "../../src/styles.css";
import "../../src/shell.css";
import "../../src/home.css";
import "../../src/foundry-theme.css";
import "../../src/foundry-layout.css";
import "../../src/components/browse/browse.css";
import "../../src/mobile.css";
import "../../src/alloy/alloy.css";
import "../../src/alloy/theme.css";
import "../../src/alloy/alloy-shell.css";
function Fixture() {
  const path = useLocation().pathname;
  const amity = path.includes("amity"),
    home = path.includes("home");
  const [resources] = useState(() => new PageResourceCache());
  const [appearance, setAppearance] = useState({
    textSize: "standard" as "small" | "standard" | "large",
    density: "compact" as "compact" | "comfortable",
    reducedMotion: false
  });
  const data = emptyPublicView();
  if (!home) {
    data.session.profileId = "fixture-account";
    data.profiles = [{ id: "fixture-account", name: "Local Account", blockedIds: [] } as never];
  }
  const app: any = {
    application: amity ? "alloy" : "foundry",
    data,
    resources,
    services: new HttpFoundry(),
    appLoading: false,
    initializing: false,
    account: home ? undefined : { profileId: "fixture-account", emailVerified: true },
    refresh: async () => {},
    act: async (fn: any) => fn(),
    toast: () => {},
    providers: []
  };
  return (
    <AppContext.Provider value={app}>
      <RouteDataContext.Provider
        value={{ loading: true, hasData: false, pages: {}, refresh: async () => {} }}
      >
        <AlloyAppearanceContext.Provider value={appearance}>
          <div
            className={amity ? "alloy-app" : "app-content"}
            data-application={amity ? "alloy" : "foundry"}
            data-font-scale={appearance.textSize}
            data-density={appearance.density}
            data-reduced-motion={String(appearance.reducedMotion)}
          >
            {amity && (
              <div>
                <label>
                  Text Size
                  <select
                    aria-label="Text Size"
                    value={appearance.textSize}
                    onChange={e =>
                      setAppearance({ ...appearance, textSize: e.target.value as any })
                    }
                  >
                    <option>small</option>
                    <option>standard</option>
                    <option>large</option>
                  </select>
                </label>
                <label>
                  Density
                  <select
                    aria-label="Density"
                    value={appearance.density}
                    onChange={e => setAppearance({ ...appearance, density: e.target.value as any })}
                  >
                    <option>compact</option>
                    <option>comfortable</option>
                  </select>
                </label>
              </div>
            )}
            <main>
              {home ? (
                <Home />
              ) : amity ? (
                <AlloyUnreadBridge>
                  <AmityBillingScreen />
                </AlloyUnreadBridge>
              ) : (
                <Billing />
              )}
            </main>
          </div>
        </AlloyAppearanceContext.Provider>
      </RouteDataContext.Provider>
    </AppContext.Provider>
  );
}
createRoot(document.getElementById("fixture")!).render(
  <RouterProvider router={createBrowserRouter([{ path: "*", element: <Fixture /> }])} />
);
