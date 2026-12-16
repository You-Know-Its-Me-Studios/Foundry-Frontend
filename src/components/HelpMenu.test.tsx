// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { HelpMenu } from "./HelpMenu";
import {
  OPEN_PICKER_EVENT,
  resetOnboardingStoreForTests,
  showHelpNudge,
  START_TOUR_EVENT,
  useOnboardingOverlayState
} from "../onboarding/tourStore";

let root: Root;
let host: HTMLDivElement;

function LocationOutput() {
  const location = useLocation();
  const overlay = useOnboardingOverlayState();
  return (
    <>
      <output data-testid="path">{location.pathname}</output>
      <output data-testid="nudge">{String(overlay.nudgeOpen)}</output>
    </>
  );
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  resetOnboardingStoreForTests();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  resetOnboardingStoreForTests();
});

async function renderMenu(initialPath = "/") {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialPath]}>
        <HelpMenu />
        <LocationOutput />
      </MemoryRouter>
    );
  });
}

it("opens the Help menu, launches the tour or picker, dismisses any active nudge, and navigates to /help", async () => {
  const tourEvents: CustomEvent[] = [];
  const pickerEvents: CustomEvent[] = [];
  const onTour = (event: Event) => tourEvents.push(event as CustomEvent);
  const onPicker = (event: Event) => pickerEvents.push(event as CustomEvent);
  window.addEventListener(START_TOUR_EVENT, onTour);
  window.addEventListener(OPEN_PICKER_EVENT, onPicker);

  try {
    await renderMenu("/projects");
    await act(async () => showHelpNudge());
    expect(host.querySelector('[data-testid="nudge"]')?.textContent).toBe("true");

    const trigger = host.querySelector<HTMLButtonElement>(".family-bar-help")!;
    expect(trigger.getAttribute("aria-label")).toBe("Help");
    expect(trigger.getAttribute("data-nudge-active")).toBe("true");

    await act(async () => trigger.click());
    expect(host.querySelector('[data-testid="nudge"]')?.textContent).toBe("false");
    const panel = host.querySelector<HTMLElement>(".help-menu-panel")!;
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain("Take the 1-minute tour");
    expect(panel.textContent).toContain("Choose a starting point");
    expect(panel.textContent).toContain("Help & Docs");
    expect(panel.textContent).toContain("Send Feedback");

    const tourBtn = [...panel.querySelectorAll<HTMLButtonElement>("button")].find(
      btn => btn.textContent?.includes("Take the 1-minute tour")
    )!;
    await act(async () => tourBtn.click());
    expect(tourEvents).toHaveLength(1);
    expect(tourEvents[0].detail).toEqual({ source: "manual", targetPath: null });
    expect(host.querySelector(".help-menu-panel")).toBeNull();

    await act(async () => trigger.click());
    const pickerBtn = [...host.querySelectorAll<HTMLButtonElement>(".help-menu-panel button")].find(
      btn => btn.textContent?.includes("Choose a starting point")
    )!;
    await act(async () => pickerBtn.click());
    expect(pickerEvents).toHaveLength(1);
    expect(pickerEvents[0].detail).toEqual({ source: "manual" });

    await act(async () => trigger.click());
    const docsLink = host.querySelector<HTMLAnchorElement>('.help-menu-panel a[href="/help"]')!;
    await act(async () => docsLink.click());
    expect(host.querySelector('[data-testid="path"]')?.textContent).toBe("/help");
  } finally {
    window.removeEventListener(START_TOUR_EVENT, onTour);
    window.removeEventListener(OPEN_PICKER_EVENT, onPicker);
  }
});
