// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext, type AppState } from "../app/state";
import { emptyPublicView } from "../app/publicSnapshot";
import type { Profile } from "../domain/models";
import { onboardingApi } from "./api";
import { GuidedTourHost } from "./GuidedTour";
import {
  resetOnboardingStoreForTests,
  showHelpNudge,
  startGuidedTour
} from "./tourStore";

vi.mock("./api", () => ({
  onboardingApi: {
    status: vi.fn(),
    saveGoal: vi.fn(),
    saveTourState: vi.fn()
  }
}));

let root: Root;
let host: HTMLDivElement;

const member = {
  id: "member-tour",
  name: "Maya",
  handle: "maya",
  avatar: ""
} as Profile;

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

function StubShell() {
  return (
    <>
      <header className="family-bar">
        <button type="button" className="family-bar-icon family-bar-help" aria-label="Help">
          ?
        </button>
      </header>
      <nav className="app-rail foundry-rail">
        <div className="app-rail-scroll">
          <a href="/projects">Projects</a>
          <a href="/workspace">Workspace</a>
          <a href="/glint/studio">Studio &amp; SDK</a>
        </div>
      </nav>
      <span className="xray-badge xray-small">X-Ray</span>
    </>
  );
}

async function renderHost(initialPath = "/") {
  const app = {
    application: "foundry",
    data: { ...emptyPublicView(), profiles: [member], session: { profileId: member.id } },
    appLoading: false,
    account: null,
    resources: { invalidate: vi.fn(), epoch: 0 },
    act: async <T,>(task: () => Promise<T>) => task()
  } as unknown as AppState;

  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialPath]}>
        <AppContext.Provider value={app}>
          <StubShell />
          <GuidedTourHost />
          <LocationProbe />
        </AppContext.Provider>
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  window.localStorage.clear();
  resetOnboardingStoreForTests();
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({
      top: 120,
      left: 16,
      width: 180,
      height: 36,
      right: 196,
      bottom: 156,
      x: 16,
      y: 120,
      toJSON: () => {}
    })
  });
  vi.mocked(onboardingApi.status).mockReset().mockResolvedValue({
    application: "foundry",
    onboardingComplete: true,
    hasActiveWork: true,
    primaryGoal: null,
    heardFrom: null,
    tourStatus: "completed",
    tourUpdatedAt: null
  });
  vi.mocked(onboardingApi.saveGoal).mockReset().mockResolvedValue({
    application: "foundry",
    onboardingComplete: true,
    hasActiveWork: false,
    primaryGoal: "launch-project",
    heardFrom: null,
    tourStatus: "completed",
    tourUpdatedAt: null
  });
  vi.mocked(onboardingApi.saveTourState).mockReset().mockResolvedValue({
    application: "foundry",
    onboardingComplete: true,
    hasActiveWork: false,
    primaryGoal: null,
    heardFrom: null,
    tourStatus: "completed",
    tourUpdatedAt: null
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  resetOnboardingStoreForTests();
});

it("walks through all 6 tour steps and routes to a preserved picker goal on Step 6", async () => {
  await renderHost("/");
  await act(async () => {
    startGuidedTour({
      source: "picker",
      pendingGoal: {
        goalId: "launch-project",
        backendGoal: "launch-project",
        destinationLabel: "New project draft",
        destinationPath: "/projects/new"
      }
    });
  });

  const popover = () => host.querySelector<HTMLElement>(".guided-tour-popover")!;
  expect(popover().textContent).toContain("Quick tour · 1 of 6");
  expect(popover().textContent).toContain("One account, four spaces");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 2 of 6");
  expect(popover().textContent).toContain("A Project is a team page, not a game");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 3 of 6");
  expect(popover().textContent).toContain("Make things in Workspace");
  expect(popover().textContent).toContain("Not the same as Studio & SDK.");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 4 of 6");
  expect(popover().textContent).toContain("Got a build? Pick the right door");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 5 of 6");
  expect(popover().textContent).toContain("Package X-Ray looks inside first");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 6 of 6");
  expect(popover().textContent).toContain("Replay this tour anytime");
  const finishBtn = popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!;
  expect(finishBtn.textContent).toContain("Go to New project draft");

  await act(async () => finishBtn.click());
  expect(onboardingApi.saveTourState).toHaveBeenCalledWith("completed");
  expect(onboardingApi.saveGoal).toHaveBeenCalledWith({ primaryGoal: "launch-project" });
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/projects/new");
  expect(host.querySelector(".guided-tour-popover")).toBeNull();
});

it("shows Done on Step 6 when launched manually without a pending goal", async () => {
  await renderHost("/");
  await act(async () => {
    startGuidedTour({ source: "manual", stepIndex: 5 });
  });

  const finishBtn = host.querySelector<HTMLButtonElement>(".guided-tour-btn-next")!;
  expect(finishBtn.textContent).toBe("Done");

  await act(async () => finishBtn.click());
  expect(onboardingApi.saveTourState).toHaveBeenCalledWith("completed");
  expect(onboardingApi.saveGoal).not.toHaveBeenCalled();
  expect(host.querySelector(".guided-tour-popover")).toBeNull();
});

it("auto-opens the first-visit picker on / only for brand-new accounts with no active work", async () => {
  vi.mocked(onboardingApi.status).mockResolvedValueOnce({
    application: "foundry",
    onboardingComplete: false,
    hasActiveWork: false,
    primaryGoal: null,
    heardFrom: null,
    tourStatus: "unseen",
    tourUpdatedAt: null
  });

  await renderHost("/");
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(host.querySelector('[data-testid="first-visit-picker"]')).not.toBeNull();
});

it("does not interrupt existing active members on /", async () => {
  vi.mocked(onboardingApi.status).mockResolvedValueOnce({
    application: "foundry",
    onboardingComplete: false,
    hasActiveWork: true,
    primaryGoal: null,
    heardFrom: null,
    tourStatus: "unseen",
    tourUpdatedAt: null
  });

  await renderHost("/");
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(host.querySelector('[data-testid="first-visit-picker"]')).toBeNull();
  expect(host.querySelector(".guided-tour-popover")).toBeNull();
});

it("renders the post-skip Help nudge and lets the user dismiss or start the tour", async () => {
  await renderHost("/");
  await act(async () => showHelpNudge());

  const nudge = host.querySelector<HTMLElement>('[data-testid="help-tour-nudge"]')!;
  expect(nudge).not.toBeNull();
  expect(nudge.textContent).toContain("The tour lives in Help");

  const startBtn = [...nudge.querySelectorAll<HTMLButtonElement>("button")].find(
    btn => btn.textContent === "Start tour"
  )!;
  await act(async () => startBtn.click());

  expect(host.querySelector('[data-testid="help-tour-nudge"]')).toBeNull();
  expect(host.querySelector(".guided-tour-popover")?.textContent).toContain("Quick tour · 1 of 6");
});
