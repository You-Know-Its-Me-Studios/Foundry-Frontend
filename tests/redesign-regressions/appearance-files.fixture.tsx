// Isolated browser-test entry. All requests are intercepted by the dedicated spec.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router-dom";
import { AppContext } from "../../src/app/state";
import { PageResourceCache } from "../../src/app/resources";
import { AlloyUnreadBridge } from "../../src/alloy/state";
import { AlloyPreferencesProvider, useAlloyPreferences } from "../../src/alloy/preferences";
import { Modal as AlloyModal, Select } from "../../src/alloy/ui";
import { Modal, Field } from "../../src/components/ui";
import { AccountSettings } from "../../src/pages/AccountSettings";
import { Security } from "../../src/pages/Security";
import { Agreements } from "../../src/pages/Agreements";
import { AlloyMembershipBoundary } from "../../src/alloy/MembershipAccess";
import { MyFiles, ExistingFilePicker } from "../../src/files/MyFiles";
import "../../src/fonts.css";
import "../../src/styles.css";
import "../../src/foundry-theme.css";
import "../../src/foundry-layout.css";
import "../../src/components/page-frame.css";
import "../../src/mobile.css";
import "../../src/alloy/alloy.css";
import "../../src/alloy/alloy-shell.css";
import "../../src/alloy/theme.css";
import "../../src/alloy/settings.css";
import "../../src/alloy/workbench.css";

function DialogFields({ nested }: { nested?: () => void }) {
  const [option, setOption] = useState("one");
  return <>
    <p>Readable overlay description.</p>
    <Field label="Overlay Name"><input /></Field>
    <label><span>Overlay Choice</span><Select aria-label="Overlay Choice" value={option} onChange={event => setOption(event.target.value)}><option value="one">First option</option><option value="two">Second option</option></Select></label>
    <button className="button" onClick={nested}>{nested ? "Open Nested Dialog" : "Overlay Action"}</button>
    <span className="alloy-loading" aria-label="Motion Sample" />
  </>;
}
function Surface() {
  const { preferences: { appearance }, update, error, ready, saving } = useAlloyPreferences();
  const scene = new URLSearchParams(useLocation().search).get("scene") || "overlays";
  const [native, setNative] = useState(false), [shared, setShared] = useState(false), [nested, setNested] = useState(false), [picker, setPicker] = useState(false);
  const change = (patch: Partial<typeof appearance>) => void update({ appearance: patch }).catch(() => {});
  return <>
    <div className="fixture-controls">
      <label>Fixture Text Size<select disabled={!ready || saving} value={appearance.textSize} onChange={event => change({ textSize: event.target.value as typeof appearance.textSize })}><option>small</option><option>standard</option><option>large</option></select></label>
      <label>Fixture Density<select disabled={!ready || saving} value={appearance.density} onChange={event => change({ density: event.target.value as typeof appearance.density })}><option>compact</option><option>comfortable</option></select></label>
      <label>Fixture Motion<input type="checkbox" checked={appearance.reducedMotion} onChange={event => change({ reducedMotion: event.target.checked })} /></label>
      {error && <p role="alert">{error}</p>}
    </div>
    <div className="alloy-app" data-font-scale={appearance.textSize} data-density={appearance.density} data-reduced-motion={String(appearance.reducedMotion)}>
      <main className="alloy-page">
        {scene === "account" ? <AccountSettings /> : scene === "security" ? <Security /> : scene === "agreements" ? <Agreements /> : scene === "restricted" ? <AlloyMembershipBoundary><p>Full-only content</p></AlloyMembershipBoundary> : scene === "files" ? <><MyFiles /><button onClick={() => setPicker(true)}>Existing File Picker</button>{picker && <ExistingFilePicker close={() => setPicker(false)} choose={() => setPicker(false)} accept={[]} />}</> : <>
          <label className="alloy-setting-row alloy-toggle">Enabled Switch<input type="checkbox" role="switch" defaultChecked /></label>
          <label className="alloy-setting-row alloy-toggle">Disabled Switch<input type="checkbox" role="switch" disabled defaultChecked /></label>
          <div style={{ position: "relative", height: 80 }}><button className="alloy-image-pin selected" aria-label="Selected Observation" style={{ left: 40, top: 40 }}>+</button></div>
          <button onClick={() => setNative(true)}>Open Alloy Dialog</button>
          <button onClick={() => setShared(true)}>Open Shared Dialog</button>
          {native && <AlloyModal title="Alloy Dialog" close={() => setNative(false)}><DialogFields nested={() => setNested(true)} />{nested && <Modal title="Nested Shared Dialog" portal onClose={() => setNested(false)}><DialogFields /></Modal>}</AlloyModal>}
          {shared && <Modal title="Shared Dialog" portal onClose={() => setShared(false)}><DialogFields nested={() => setNested(true)} />{nested && <AlloyModal title="Nested Alloy Dialog" close={() => setNested(false)}><DialogFields /></AlloyModal>}</Modal>}
        </>}
      </main>
    </div>
    <div className="public-probe"><button className="button">Public Control</button></div>
  </>;
}
function Fixture() {
  const [resources] = useState(() => new PageResourceCache());
  const data: any = { session: { profileId: "fixture-actor" }, profiles: [{ id: "fixture-actor", name: "Fixture Account", handle: "fixture", visibility: "private", blockedIds: [] }], roles: [], projects: [], saved: [], media: [], blockedPeople: [] };
  const context: any = { application: "alloy", data, resources, services: {}, act: async (fn: () => unknown) => fn(), refresh: async () => {}, refreshAccount: async () => {}, toast: () => {}, appLoading: false, providers: ["google"], account: { profileId: "fixture-actor", email: "fixture@example.test", emailVerified: true, identityVerified: true, identityRevision: 1, providers: ["google"], hasPassword: true }, initializing: false };
  return <AppContext.Provider value={context}><AlloyUnreadBridge><AlloyPreferencesProvider><Surface /></AlloyPreferencesProvider></AlloyUnreadBridge></AppContext.Provider>;
}
createRoot(document.getElementById("fixture")!).render(<RouterProvider router={createBrowserRouter([{ path: "*", element: <Fixture /> }])} />);