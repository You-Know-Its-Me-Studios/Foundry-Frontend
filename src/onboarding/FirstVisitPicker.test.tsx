// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext, type AppState } from "../app/state";
import { emptyPublicView } from "../app/publicSnapshot";
import type { Profile } from "../domain/models";
import { onboardingApi } from "./api";
import { FirstVisitPicker } from "./FirstVisitPicker";
import {
  openFirstVisitPicker,
  resetOnboardingStoreForTests,
  useOnboardingOverlayState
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
  id: "member-1",
  name: "Maya",
  handle: "maya",
  avatar: ""
} as Profile;

function Probe() {
  const location = useLocation();
  const overlay = useOnboardingOverlayState();
  return (
    <>
      <output data-testid="path">{location.pathname}</output>
      <output data-testid="state">
        {JSON.stringify({
          pickerOpen: overlay.pickerOpen,
          tourOpen: overlay.tourOpen,
          nudgeOpen: overlay.nudgeOpen,
          pendingGoal: overlay.pendingGoal
        })}
      </output>
    </>
  );
}

async function renderPicker(initialPath = "/welcome") {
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
          <FirstVisitPicker />
          <Probe />
        </AppContext.Provider>
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  window.localStorage.clear();
  resetOnboardingStoreForTests();
  vi.mocked(onboardingApi.saveGoal).mockReset().mockResolvedValue({
    application: "foundry",
    onboardingComplete: true,
    hasActiveWork: false,
    primaryGoal: "launch-project",
    heardFrom: null,
    tourStatus: "unseen",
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

it("renders 6 selectable goal cards, keeps Continue disabled until chosen, saves goal, and routes directly", async () => {
  openFirstVisitPicker({ source: "welcome" });
  await renderPicker("/welcome");

  const cards = host.querySelectorAll<HTMLElement>('[role="radio"]');
  expect(cards).toHaveLength(6);

  const continueBtn = host.querySelector<HTMLButtonElement>(".first-visit-continue")!;
  expect(continueBtn.disabled).toBe(true);
  expect(continueBtn.textContent).toContain("Pick one to continue");

  await act(async () => {
    host.querySelector<HTMLElement>('[data-goal="launch-project"]')!.click();
  });

  expect(
    host.querySelector<HTMLElement>('[data-goal="launch-project"]')?.getAttribute("aria-checked")
  ).toBe("true");
  expect(continueBtn.disabled).toBe(false);
  expect(continueBtn.textContent).toContain("Go to New project draft");

  await act(async () => continueBtn.click());

  expect(onboardingApi.saveGoal).toHaveBeenCalledWith({ primaryGoal: "launch-project" });
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/projects/new");
  expect(host.querySelector('[data-testid="first-visit-picker"]')).toBeNull();
});

it("offers Play games vs Publish a game sub-choices on browser games and routes accordingly", async () => {
  openFirstVisitPicker({ source: "welcome" });
  await renderPicker("/welcome");

  await act(async () => {
    host.querySelector<HTMLElement>('[data-goal="glint"]')!.click();
  });

  const continueBtn = host.querySelector<HTMLButtonElement>(".first-visit-continue")!;
  expect(continueBtn.textContent).toContain("Go to Arcade");

  const publishBtn = [...host.querySelectorAll<HTMLButtonElement>(".first-visit-subchoice")].find(
    btn => btn.textContent === "Publish a game"
  )!;
  await act(async () => publishBtn.click());
  expect(publishBtn.getAttribute("aria-pressed")).toBe("true");
  expect(continueBtn.textContent).toContain("Go to Studio & SDK");

  await act(async () => continueBtn.click());
  expect(onboardingApi.saveGoal).toHaveBeenCalledWith({ primaryGoal: "glint" });
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/glint/studio");
});

it("Skip for now dismisses picker, moves off /welcome to /, and opens the Help tour nudge", async () => {
  openFirstVisitPicker({ source: "welcome" });
  await renderPicker("/welcome");

  const skipBtn = host.querySelector<HTMLButtonElement>(".first-visit-skip")!;
  await act(async () => skipBtn.click());

  expect(onboardingApi.saveGoal).toHaveBeenCalledWith({ primaryGoal: "explore" });
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/");
  const state = JSON.parse(host.querySelector('[data-testid="state"]')?.textContent || "{}");
  expect(state).toMatchObject({ pickerOpen: false, tourOpen: false, nudgeOpen: true });
});

it("Take the 1-minute tour preserves the selected goal for the final step", async () => {
  openFirstVisitPicker({ source: "welcome" });
  await renderPicker("/welcome");

  await act(async () => {
    host.querySelector<HTMLElement>('[data-goal="testing"]')!.click();
  });

  const tourBtn = host.querySelector<HTMLButtonElement>(".first-visit-tour-btn")!;
  await act(async () => tourBtn.click());

  const state = JSON.parse(host.querySelector('[data-testid="state"]')?.textContent || "{}");
  expect(state).toMatchObject({
    pickerOpen: false,
    tourOpen: true,
    nudgeOpen: false,
    pendingGoal: {
      goalId: "testing",
      backendGoal: "testing",
      destinationLabel: "New test request",
      destinationPath: "/testing/new"
    }
  });
});

it("shows an inline error and keeps the picker open if saving fails", async () => {
  vi.mocked(onboardingApi.saveGoal).mockRejectedValueOnce(new Error("Network error"));
  openFirstVisitPicker({ source: "welcome" });
  await renderPicker("/welcome");

  await act(async () => {
    host.querySelector<HTMLElement>('[data-goal="sell"]')!.click();
  });
  await act(async () => {
    host.querySelector<HTMLButtonElement>(".first-visit-continue")!.click();
  });

  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Network error");
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/welcome");
});
