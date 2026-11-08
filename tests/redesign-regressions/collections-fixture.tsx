// Isolated browser entry. No production entry imports these local fixtures.
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  useLocation,
  Link,
} from "react-router-dom";
import { AppContext } from "../../src/app/state";
import { PageResourceCache } from "../../src/app/resources";
import { Templates, Shortlists } from "../../src/pages/MembershipWorkspace";
import {
  FoundryConversation,
  SupportConversation,
  CollaborationHistory,
} from "../../src/pages/FoundryConversation";
import "../../src/fonts.css";
import "../../src/styles.css";
import "../../src/foundry-theme.css";
import "../../src/foundry-layout.css";
import "../../src/components/page-frame.css";
import "../../src/mobile.css";
import "../../src/alloy/alloy.css";
import "../../src/alloy/alloy-shell.css";
import "../../src/alloy/theme.css";

function Fixture() {
  const location = useLocation();
  const application =
    new URLSearchParams(location.search).get("app") === "alloy"
      ? "alloy"
      : "foundry";
  const [resources] = useState(() => new PageResourceCache());
  useEffect(() => {
    const refresh = () => {
      void resources.invalidate((key) => key.startsWith("foundry-"));
    };
    window.addEventListener("collections:refresh", refresh);
    return () => window.removeEventListener("collections:refresh", refresh);
  }, [resources]);
  const [notice, setNotice] = useState("");
  const [services] = useState(() => ({
    media: {
      url: async () =>
        URL.createObjectURL(
          new Blob(["Local attachment fixture"], { type: "text/plain" }),
        ),
    },
  }));
  const data: any = {
    session: { profileId: "fixture-actor" },
    profiles: [
      { id: "fixture-actor", name: "Local Account", blockedIds: [] },
      { id: "participant", name: "Casey Collaborator" },
    ],
    roles: [],
    projects: [],
    saved: [],
    media: [],
    blockedPeople: [],
  };
  const context: any = {
    application,
    data,
    resources,
    services,
    act: async (work: () => Promise<unknown>, message?: string) => {
      const result = await work();
      if (message) setNotice(message);
      return result;
    },
    refresh: async () => {},
    toast: setNotice,
    appLoading: false,
    providers: [],
    account: { profileId: "fixture-actor", emailVerified: true },
    initializing: false,
  };
  const path = location.pathname;
  return (
    <AppContext.Provider value={context}>
      <div className={application === "alloy" ? "alloy-app" : "app-content"}>
        <main className="page-frame" style={{ padding: 24 }}>
          <Link to="/collection-test/elsewhere">Leave fixture workflow</Link>
          {notice && <p role="status">{notice}</p>}
          {path.includes("templates") ? (
            <Templates />
          ) : path.includes("shortlists") ? (
            <Shortlists />
          ) : path.includes("recruitment") ? (
            <FoundryConversation />
          ) : path.includes("support") ? (
            <SupportConversation caseId="test-case" />
          ) : path.includes("history") ? (
            <CollaborationHistory />
          ) : (
            <h1>Other workspace page</h1>
          )}
        </main>
      </div>
    </AppContext.Provider>
  );
}
createRoot(document.getElementById("fixture")!).render(
  <RouterProvider
    router={createBrowserRouter([
      { path: "/collection-test/recruitment/:id", element: <Fixture /> },
      { path: "*", element: <Fixture /> },
    ])}
  />,
);
