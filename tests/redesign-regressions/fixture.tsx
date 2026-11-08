// Browser-test entry only. Never imported by a production entry point.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  useLocation,
} from "react-router-dom";
import { PageResourceCache } from "../../src/app/resources";
import { AppContext } from "../../src/app/state";
import { AlloyAppearanceContext } from "../../src/alloy/appearance";
import {
  TemplateLibrary,
  CandidateNote,
} from "../../src/pages/MembershipWorkspace";
import { CourseExerciseContent } from "../../src/courses/CourseExerciseContent";
import { LearningInstruction as CourseInstruction } from "../../src/courses/LearningInstruction";
import { MyFiles, ExistingFilePicker } from "../../src/files/MyFiles";
import { MarketplaceProduct } from "../../src/pages/MarketplaceProduct";
import {
  FoundryConversation,
  SupportConversation,
  CollaborationHistory,
} from "../../src/pages/FoundryConversation";
import { FluxBillingScreen } from "../../src/alloy/Flux";
import { Modal } from "../../src/components/ui";
import "../../src/fonts.css";
import "../../src/styles.css";
import "../../src/foundry-theme.css";
import "../../src/foundry-layout.css";
import "../../src/components/page-frame.css";
import "../../src/foundry-commerce.css";
import "../../src/mobile.css";
import "../../src/alloy/alloy.css";
import "../../src/alloy/alloy-shell.css";
import "../../src/alloy/theme.css";
import "../../src/alloy/workbench.css";
import "../../src/courses/foundry-learning.css";
function Fixture() {
  const path = useLocation().pathname,
    [appearance, setAppearance] = useState({
      textSize: "standard" as "small" | "standard" | "large",
      density: "compact" as "compact" | "comfortable",
      reducedMotion: false,
    }),
    [dialog, setDialog] = useState(false),
    [picker, setPicker] = useState(false);
  const [resources] = useState(() => new PageResourceCache());
  const application =
    new URLSearchParams(location.search).get("app") === "foundry"
      ? "foundry"
      : "alloy";
  const data: any = {
    session: { profileId: "fixture-actor" },
    profiles: [
      { id: "fixture-actor", name: "Local Test Account", blockedIds: [] },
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
    services: {},
    act: async (fn: any) => fn(),
    refresh: async () => {},
    toast: () => {},
    appLoading: false,
    providers: [],
    account: { profileId: "fixture-actor", emailVerified: true },
    initializing: false,
  };
  const controls = (
    <div className="fixture-controls">
      <label>
        Fixture Text Size
        <select
          aria-label="Fixture Text Size"
          value={appearance.textSize}
          onChange={(e) =>
            setAppearance({ ...appearance, textSize: e.target.value as any })
          }
        >
          <option>small</option>
          <option>standard</option>
          <option>large</option>
        </select>
      </label>
      <label>
        Fixture Density
        <select
          aria-label="Fixture Density"
          value={appearance.density}
          onChange={(e) =>
            setAppearance({ ...appearance, density: e.target.value as any })
          }
        >
          <option>compact</option>
          <option>comfortable</option>
        </select>
      </label>
      <button
        onClick={() =>
          setAppearance({
            ...appearance,
            reducedMotion: !appearance.reducedMotion,
          })
        }
      >
        Fixture Motion
      </button>
    </div>
  );
  let content: React.ReactNode;
  if (path.includes("templates")) content = <TemplateLibrary />;
  else if (path.includes("notes"))
    content = (
      <>
        <CandidateNote
          project="fixture-project"
          row={{
            id: "note-one",
            personId: "candidate-one",
            person: { name: "First Candidate" },
            note: "First private note",
            revision: 1,
          }}
          saved={async () => {}}
        />
        <CandidateNote
          project="fixture-project"
          row={{
            id: "note-two",
            personId: "candidate-two",
            person: { name: "Second Candidate" },
            note: "Second private note",
            revision: 2,
          }}
          saved={async () => {}}
        />
      </>
    );
  else if (path.includes("products")) content = <MarketplaceProduct />;
  else if (path.includes("recruitment")) content = <FoundryConversation />;
  else if (path.includes("support"))
    content = <SupportConversation caseId="test-case" />;
  else if (path.includes("history")) content = <CollaborationHistory />;
  else if (path.includes("files"))
    content = (
      <>
        {controls}
        <MyFiles />
        <button onClick={() => setPicker(true)}>Fixture Existing Files</button>
        {picker && (
          <ExistingFilePicker
            close={() => setPicker(false)}
            choose={() => setPicker(false)}
            accept={[]}
          />
        )}
      </>
    );
  else if (path.includes("reading"))
    content = (
      <div className="learning-reader-page">
        <main className="course-reader-content">
          <CourseInstruction
            text={
              "A reading paragraph with meaningful prose. ".repeat(30) +
              "\n\n```js\n" +
              "long_code_without_wrapping_".repeat(40) +
              "\n```"
            }
          />
          <CourseExerciseContent
            exercise={
              {
                id: "exercise",
                title: "Instruction Exercise",
                instructions:
                  "1. Inspect the current work.\n2. Complete the next contribution.",
                expectedResult: "A readable result",
                hints: "",
                checkingCriteria: "",
                solution: "",
              } as any
            }
          />
        </main>
      </div>
    );
  else
    content = (
      <>
        {controls}
        <label className="alloy-setting-row alloy-toggle">
          Enabled Switch
          <input type="checkbox" role="switch" defaultChecked />
        </label>
        <label className="alloy-setting-row alloy-toggle">
          Disabled Switch
          <input type="checkbox" role="switch" disabled defaultChecked />
        </label>
        <div style={{ position: "relative", height: 80 }}>
          <button
            className="alloy-image-pin selected"
            style={{ left: 40, top: 40 }}
          >
            +
          </button>
        </div>
        <button onClick={() => setDialog(true)}>Fixture Dialog</button>
        {dialog && (
          <Modal
            title="Preference Dialog"
            portal
            onClose={() => setDialog(false)}
          >
            <label>
              Dialog Name
              <input aria-label="Dialog Name" />
            </label>
            <button>Dialog Action</button>
          </Modal>
        )}
      </>
    );
  return (
    <AppContext.Provider value={context}>
      <AlloyAppearanceContext.Provider value={appearance}>
        <div
          className={application === "alloy" ? "alloy-app" : "app-content"}
          data-font-scale={appearance.textSize}
          data-density={appearance.density}
          data-reduced-motion={String(appearance.reducedMotion)}
        >
          <main className="page-frame" style={{ padding: 24 }}>
            {content}
          </main>
        </div>
      </AlloyAppearanceContext.Provider>
    </AppContext.Provider>
  );
}
const router = createBrowserRouter([
  { path: "*", element: <Fixture /> },
  { path: "/test/products/:id", element: <Fixture /> },
  { path: "/test/recruitment/:id", element: <Fixture /> },
]);
createRoot(document.getElementById("fixture")!).render(
  <RouterProvider router={router} />,
);
