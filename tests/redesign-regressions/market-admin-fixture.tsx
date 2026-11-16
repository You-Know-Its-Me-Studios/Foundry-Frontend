// Test-only component boundary. Authentication/authorization gates are not bypassed in production.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router-dom";
import { AppContext } from "../../src/app/state";
import { PageResourceCache } from "../../src/app/resources";
import { makeSeed } from "../fixtures/domain-data";
import { MarketplaceStudio } from "../../src/pages/MarketplaceStudio";
import { MarketplaceEditor } from "../../src/pages/MarketplaceEditor";
import { MarketplaceLibrary } from "../../src/pages/MarketplaceLibrary";
import { MarketplaceAdministration } from "../../src/pages/MarketplaceAdministration";
import { Administration } from "../../src/pages/Administration";
import { MarketCheckout } from "../../src/components/MarketplaceUI";
import { quote } from "./market-admin-data";
import "../../src/fonts.css";
import "../../src/styles.css";
import "../../src/foundry-theme.css";
import "../../src/foundry-layout.css";
import "../../src/components/page-frame.css";
import "../../src/foundry-commerce.css";
import "../../src/mobile.css";
function Fixture() {
  const location = useLocation();
  const [resources] = useState(() => new PageResourceCache()), [checkout, setCheckout] = useState(true), [notice, setNotice] = useState("");
  const seed = makeSeed(), actor = { ...seed.profiles[0], id: "fixture-actor", name: "Local Browser Account", moderator: true, blockedIds: [] };
  const context: any = { application: "foundry", data: { ...seed, profiles: [actor], session: { profileId: actor.id }, blockedPeople: [], media: [] }, resources, services: {}, appLoading: false, initializing: false, providers: [], account: { profileId: actor.id, emailVerified: true, identityVerified: true }, refreshAccount: async () => {}, act: async (fn: any, message?: string) => { const result = await fn(); if (message) setNotice(message); return result; }, refresh: async () => {}, toast: setNotice };
  const content = location.pathname.includes("owner-controls") ? <Administration /> : location.pathname.includes("products/") ? <MarketplaceEditor /> : location.pathname.includes("library") ? <MarketplaceLibrary /> : location.pathname.includes("administration") ? <MarketplaceAdministration /> : location.pathname.includes("checkout") ? <>{checkout && <MarketCheckout quote={quote as any} paidAvailable={false} onClose={() => setCheckout(false)} onComplete={async () => { setCheckout(false); setNotice("Fixture acquisition completed"); }} />}</> : <MarketplaceStudio />;
  return <AppContext.Provider value={context}><div className="app-content"><main className="page-frame" style={{ padding: 24 }}><p role="note">Isolated visual fixture. No real payments, seller identities or moderation actions.</p>{notice && <p role="status">{notice}</p>}{content}</main></div></AppContext.Provider>;
}
const router = createBrowserRouter([{ path: "/verify-market/products/:id", element: <Fixture /> }, { path: "*", element: <Fixture /> }]);
createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />);
