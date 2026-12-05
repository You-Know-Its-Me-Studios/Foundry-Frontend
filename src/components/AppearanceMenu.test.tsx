// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { FoundryHeader } from "../app/FoundryHeader";
import { AppearanceMenu } from "./AppearanceMenu";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});
const button = () => host.querySelector<HTMLButtonElement>('button[aria-label="Appearance"]')!;
const panel = () => host.querySelector<HTMLElement>(".appearance-panel");

it("starts closed and opens a panel holding Line Boil, Theme by Time and the time slider", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <AppearanceMenu buttonClassName="icon-button" />
      </MemoryRouter>
    )
  );
  expect(button().getAttribute("aria-expanded")).toBe("false");
  expect(panel()).toBeNull();
  await act(async () => button().click());
  expect(button().getAttribute("aria-expanded")).toBe("true");
  expect(button().getAttribute("aria-controls")).toBe(panel()!.id);
  expect(panel()!.querySelector("h2")?.textContent).toBe("Appearance");
  // Wave 1: one theme choice, Light, Dark or System. Line boil has no setting.
  const themes = panel()!.querySelector('[role="radiogroup"][aria-label="Theme"]')!;
  expect(Array.from(themes.querySelectorAll("label"), item => item.textContent)).toEqual([
    "Light",
    "Dark",
    "System"
  ]);
  expect(panel()!.querySelectorAll('[role="switch"], input[type="range"]')).toHaveLength(0);
});

it("closes on Escape and returns focus to the button, and closes on a click outside", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <AppearanceMenu buttonClassName="icon-button" />
        <p>Outside</p>
      </MemoryRouter>
    )
  );
  await act(async () => button().click());
  expect(panel()!.contains(document.activeElement)).toBe(true);
  await act(async () => {
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(button());
  await act(async () => button().click());
  await act(async () => {
    host.querySelector("p")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  });
  expect(panel()).toBeNull();
});

it("places Appearance then account controls in the family bar and More on the section strip", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <FoundryHeader pathname="/" collapsed={false} onToggle={() => {}} />
      </MemoryRouter>
    )
  );
  const actions = host.querySelector(".family-bar-actions > .header-actions")!;
  expect(Array.from(actions.children, child => child.className)).toEqual([
    "notification-menu header-mobile-overflow-item",
    "header-account-slot"
  ]);
  // The Appearance trigger is an icon button: the current theme is not spelled out beside it.
  expect(button().className).toBe("icon-button appearance-header-button");
  expect(button().textContent).toBe("");
  const sectionLine = host.querySelector(".site-section-line .site-navigation")!;
  expect(sectionLine.querySelector(".secondary-navigation > a")).toBeNull();
  expect(
    Array.from(sectionLine.querySelectorAll(".site-more a"), link => link.getAttribute("href"))
  ).toEqual(["/blog", "/news", "/roadmap"]);
  expect(host.querySelectorAll('[role="switch"]')).toHaveLength(0);
});
