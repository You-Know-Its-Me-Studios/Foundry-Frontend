// @vitest-environment jsdom
import { act, type ReactNode } from "react";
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

function StubShell({
  showXRay = true,
  showProofline = false,
  unearnedProofline = false,
  extra
}: {
  showXRay?: boolean;
  showProofline?: boolean;
  unearnedProofline?: boolean;
  extra?: ReactNode;
} = {}) {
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
      {showXRay && <span className="xray-badge xray-small">X-Ray</span>}
      {showProofline && (
        <span className="proofline-mark proofline-mark-icon" data-earned="true">
          Proofline
        </span>
      )}
      {unearnedProofline && (
        <span className="proofline-mark proofline-mark-icon" data-earned="false">
          Proofline Progress
        </span>
      )}
      {extra}
    </>
  );
}

async function renderHost(
  initialPath = "/",
  shellOptions?: {
    showXRay?: boolean;
    showProofline?: boolean;
    unearnedProofline?: boolean;
    extra?: ReactNode;
  }
) {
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
          <StubShell {...shellOptions} />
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

it("walks through all 7 tour steps and routes to a preserved picker goal on Step 7", async () => {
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
  expect(popover().textContent).toContain("Quick tour · 1 of 7");
  expect(popover().textContent).toContain("Four spaces, one account");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 2 of 7");
  expect(popover().textContent).toContain("Projects");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 3 of 7");
  expect(popover().textContent).toContain("Workspace");
  expect(popover().textContent).toContain("Separate from Glint Studio & SDK");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 4 of 7");
  expect(popover().textContent).toContain("Publishing & testing builds");

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 5 of 7");
  expect(popover().textContent).toContain("Package X-Ray");
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/");
  expect(host.querySelector(".guided-tour-ring")).not.toBeNull();
  expect(host.querySelector('[data-testid="tour-inline-mark-xray"]')).toBeNull();

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 6 of 7");
  expect(popover().textContent).toContain("Proofline");
  expect(popover().textContent).toContain("Verified identity");
  expect(popover().textContent).toContain("Earned automatically and cannot be bought.");
  expect(host.querySelector('[data-testid="tour-inline-mark-proofline"] .proofline-mark')).not.toBeNull();

  await act(async () => popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!.click());
  expect(popover().textContent).toContain("Quick tour · 7 of 7");
  expect(popover().textContent).toContain("Help & search");
  const finishBtn = popover().querySelector<HTMLButtonElement>(".guided-tour-btn-next")!;
  expect(finishBtn.textContent).toContain("Go to New project draft");

  await act(async () => finishBtn.click());
  expect(onboardingApi.saveTourState).toHaveBeenCalledWith("completed");
  expect(onboardingApi.saveGoal).toHaveBeenCalledWith({ primaryGoal: "launch-project" });
  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/projects/new");
  expect(host.querySelector(".guided-tour-popover")).toBeNull();
});

it("navigates to /marketplace on Step 5 when the current page has no Package X-Ray icon and locks onto async badges", async () => {
  function RouteAwareMarketplaceStub() {
    const location = useLocation();
    return location.pathname === "/marketplace" ? (
      <article className="market-studio-card">
        <span className="xray-badge xray-small" data-testid="market-card-xray">
          X-Ray
        </span>
      </article>
    ) : null;
  }

  await renderHost("/creators", {
    showXRay: false,
    extra: <RouteAwareMarketplaceStub />
  });

  await act(async () => {
    startGuidedTour({ source: "manual", stepIndex: 4 });
  });

  expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/marketplace");
  expect(host.querySelector(".guided-tour-ring")).not.toBeNull();
  expect(host.querySelector('[data-testid="tour-inline-mark-xray"]')).toBeNull();
});

it("shows the Package X-Ray icon inside the tour card when no badge exists on the page and switches to spotlight once one mounts", async () => {
  await renderHost("/marketplace", { showXRay: false });

  await act(async () => {
    startGuidedTour({ source: "manual", stepIndex: 4 });
  });

  expect(host.querySelector(".guided-tour-ring")).toBeNull();
  expect(host.querySelector('[data-testid="tour-inline-mark-xray"] .xray-badge')).not.toBeNull();

  // Simulate async Marketplace card mounting after initial render.
  const card = document.createElement("article");
  card.className = "market-studio-card";
  const badge = document.createElement("span");
  badge.className = "xray-badge xray-small";
  card.append(badge);

  await act(async () => {
    host.append(card);
    await new Promise(resolve => window.requestAnimationFrame(() => resolve(undefined)));
  });

  expect(host.querySelector(".guided-tour-ring")).not.toBeNull();
  expect(host.querySelector('[data-testid="tour-inline-mark-xray"]')).toBeNull();
});

it("spotlights an earned on-page Proofline badge on Step 6 and ignores unearned muted marks", async () => {
  await renderHost("/workspace/settings", { showXRay: false, unearnedProofline: true });

  await act(async () => {
    startGuidedTour({ source: "manual", stepIndex: 5 });
  });

  expect(host.querySelector(".guided-tour-ring")).toBeNull();
  expect(
    host.querySelector('[data-testid="tour-inline-mark-proofline"] .proofline-mark[data-earned="true"]')
  ).not.toBeNull();

  // Mount an earned Proofline badge on the page and confirm the spotlight locks onto it.
  const earned = document.createElement("span");
  earned.className = "proofline-mark proofline-mark-icon";
  earned.setAttribute("data-earned", "true");

  await act(async () => {
    host.append(earned);
    await new Promise(resolve => window.requestAnimationFrame(() => resolve(undefined)));
  });

  expect(host.querySelector(".guided-tour-ring")).not.toBeNull();
  expect(host.querySelector('[data-testid="tour-inline-mark-proofline"]')).toBeNull();
});

it("shows Done on Step 7 when launched manually without a pending goal", async () => {
  await renderHost("/");
  await act(async () => {
    startGuidedTour({ source: "manual", stepIndex: 6 });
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
  expect(nudge.textContent).toContain("Tour available in Help");

  const startBtn = [...nudge.querySelectorAll<HTMLButtonElement>("button")].find(
    btn => btn.textContent === "Start tour"
  )!;
  await act(async () => startBtn.click());

  expect(host.querySelector('[data-testid="help-tour-nudge"]')).toBeNull();
  expect(host.querySelector(".guided-tour-popover")?.textContent).toContain("Quick tour · 1 of 7");
});
