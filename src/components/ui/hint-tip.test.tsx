// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FirstVisitTip, HintTip } from "./hint-tip";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("HintTip & FirstVisitTip onboarding clarity helpers", () => {
  it("opens a plain-English glossary popover on click and closes on Escape", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <HintTip term="identity-verification" />
        </MemoryRouter>
      );
    });

    const trigger = host.querySelector<HTMLButtonElement>(".hint-tip-trigger")!;
    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelector(".hint-tip-popover")).toBeNull();

    act(() => {
      trigger.click();
    });

    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const popover = host.querySelector(".hint-tip-popover");
    expect(popover?.textContent).toContain("Identity Verification");
    expect(popover?.textContent).toContain("Verified checkmark");
    expect(popover?.querySelector('a[href="/help/foundry/security-and-trust"]')).toBeTruthy();

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(host.querySelector(".hint-tip-popover")).toBeNull();
  });

  it("renders a dismissible workspace first-visit tip and remembers dismissal in localStorage", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <FirstVisitTip id="portfolio" />
        </MemoryRouter>
      );
    });

    expect(host.textContent).toContain("Your Public Presence Hub");
    const dismiss = host.querySelector<HTMLButtonElement>(".first-visit-tip-dismiss")!;
    expect(dismiss).toBeTruthy();

    act(() => {
      dismiss.click();
    });

    expect(host.querySelector(".first-visit-tip")).toBeNull();

    // Remounting keeps the tip hidden because localStorage recorded the dismissal.
    act(() => {
      root.render(
        <MemoryRouter>
          <FirstVisitTip id="portfolio" />
        </MemoryRouter>
      );
    });
    expect(host.querySelector(".first-visit-tip")).toBeNull();
  });
});
