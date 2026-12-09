// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  person: null as { id: string; name: string } | null,
  appLoading: false,
  mfaChallenge: false
}));

vi.mock("../app/state", () => ({
  usePerson: () => state.person,
  useApp: () => ({
    appLoading: state.appLoading,
    mfaChallenge: state.mfaChallenge,
    application: "foundry"
  })
}));

vi.mock("./BusinessCardSettings", () => ({
  BusinessCardSettings: () => createElement("div", { "data-testid": "signed-in-card-studio" }, "Saved Card Studio")
}));

vi.mock("./CanvasCardStudio", () => ({
  CanvasCardStudio: () => createElement("div", { "data-testid": "mock-canvas-studio" }, "Canvas Studio")
}));

vi.mock("./Card3DPreviewModal", () => ({
  Card3DPreviewModal: () => null
}));

vi.mock("./cardTemplates", () => ({
  getPreset: () => ({}),
  buildFrontTemplateJson: () => ({}),
  buildBackTemplateJson: async () => ({})
}));

import { BusinessCardStudio } from "./BusinessCardStudio";
import { publicPermanentRedirect } from "../../worker/permanent-redirects";

let root: Root;
let host: HTMLDivElement;
let currentLocation = "";

function LocationTracker() {
  const loc = useLocation();
  currentLocation = `${loc.pathname}${loc.search}`;
  return null;
}

async function renderStudio() {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: ["/business-card"] },
        createElement(LocationTracker),
        createElement(
          Routes,
          null,
          createElement(Route, { path: "/business-card", element: createElement(BusinessCardStudio) }),
          createElement(Route, { path: "/register", element: createElement("div", null, "Register Page") })
        )
      )
    );
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  window.sessionStorage.clear();
  state.person = null;
  state.appLoading = false;
  state.mfaChallenge = false;
  currentLocation = "";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("BusinessCardStudio unified /business-card route", () => {
  it("opens the signed-in saved studio directly without showing the guest tryout or writing a demo draft", async () => {
    state.person = { id: "person-1", name: "Josh" };
    await renderStudio();

    expect(host.querySelector('[data-testid="signed-in-card-studio"]')).not.toBeNull();
    expect(host.textContent).not.toContain("You are already signed in");
    expect(host.textContent).not.toContain("Alex Rivera");
    expect(window.localStorage.getItem("foundry:guest-business-card-draft:v1")).toBeNull();
  });

  it("waits while session state loads instead of flashing the guest sandbox", async () => {
    state.appLoading = true;
    await renderStudio();

    expect(host.textContent).toContain("Loading 3D Business Card Studio");
    expect(host.textContent).not.toContain("Alex Rivera");
    expect(window.localStorage.getItem("foundry:guest-business-card-draft:v1")).toBeNull();
  });

  it("renders the guest tryout for signed-out visitors, never writes default demo data on mount, and routes claim to /register?next=/business-card", async () => {
    await import("./GuestCardTryout");
    vi.useFakeTimers();
    await renderStudio();
    await act(async () => {
      await Promise.resolve();
    });

    expect(host.querySelector('[data-testid="signed-in-card-studio"]')).toBeNull();
    expect(host.textContent).toContain("Save & Publish QR Card");
    expect(host.textContent).not.toContain("You are already signed in");

    // Merely visiting the guest studio must not persist Alex Rivera into localStorage.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(window.localStorage.getItem("foundry:guest-business-card-draft:v1")).toBeNull();

    // Only one Name input exists (no duplicate top Card Details vs lower Contact Details form).
    const nameInputs = host.querySelectorAll<HTMLInputElement>('input[autoComplete="name"], input[autocomplete="name"]');
    expect(nameInputs).toHaveLength(1);

    // Editing a field persists the visitor's real draft after the debounce without leaking fake demo contact info.
    const nameInput = host.querySelector<HTMLInputElement>('input[placeholder="Alex Rivera"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(nameInput, "Sam Builder");
      nameInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    const stored = window.localStorage.getItem("foundry:guest-business-card-draft:v1");
    expect(stored).not.toBeNull();
    const parsedCard = JSON.parse(stored!).card;
    expect(parsedCard.name).toBe("Sam Builder");
    expect(parsedCard.fields.email.value).toBe("");
    expect(parsedCard.fields.email.include).toBe(false);
    expect(parsedCard.fields.website.value).toBe("");
    expect(parsedCard.links).toEqual([]);
    expect(stored).not.toContain("alex@northstar.studio");
    expect(stored).not.toContain("northstar.studio");

    // Clicking Save & Publish QR Card routes to /register?next=/business-card.
    const claimButton = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      button => button.textContent?.includes("Save & Publish QR Card")
    )!;
    await act(async () => {
      claimButton.click();
    });
    expect(currentLocation).toBe("/register?next=/business-card");
    const claimed = window.localStorage.getItem("foundry:guest-business-card-draft:v1");
    expect(claimed).not.toContain("alex@northstar.studio");
    expect(claimed).not.toContain("northstar.studio");
  });

  it("permanently redirects legacy /try/business-card and /workspace/business-card URLs at the edge", () => {
    expect(publicPermanentRedirect(new URL("https://joinfoundry.xyz/try/business-card"))).toBe("/business-card");
    expect(publicPermanentRedirect(new URL("https://joinfoundry.xyz/try/business-card.md"))).toBe("/business-card.md");
    expect(publicPermanentRedirect(new URL("https://joinfoundry.xyz/workspace/business-card"))).toBe("/business-card");
    expect(publicPermanentRedirect(new URL("https://joinfoundry.xyz/business-card"))).toBeUndefined();
  });
});
