// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FamilyBar } from "./FamilyBar";
import { AppearanceMenu } from "./AppearanceMenu";
import { ThemeToggle } from "./ThemeToggle";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root, host: HTMLDivElement;

function installFakeThemeStore(initial: "light" | "dark" = "dark") {
  let snapshot: { preference: "light" | "dark"; value: 0 | 1 } = {
    preference: initial,
    value: initial === "dark" ? 1 : 0
  };
  const listeners = new Set<() => void>();
  const setPreference = vi.fn((next: "light" | "dark") => {
    snapshot = { preference: next, value: next === "dark" ? 1 : 0 };
    listeners.forEach(listener => listener());
  });
  window.foundryTheme = {
    getSnapshot: () => snapshot,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start: () => {},
    setPreference
  };
  return { setPreference };
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  delete window.foundryTheme;
});
afterEach(async () => {
  await act(async () => root.unmount());
  delete window.foundryTheme;
  document.body.replaceChildren();
});

const button = () => host.querySelector<HTMLButtonElement>(".appearance-menu button")!;

it("toggles directly between dark and light mode in one click with no dropdown panel", async () => {
  const { setPreference } = installFakeThemeStore("dark");
  await act(async () =>
    root.render(
      <MemoryRouter>
        <AppearanceMenu buttonClassName="icon-button" />
      </MemoryRouter>
    )
  );
  expect(button().getAttribute("aria-label")).toBe("Switch to light mode");
  expect(button().getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector(".appearance-panel")).toBeNull();

  await act(async () => button().click());
  expect(setPreference).toHaveBeenCalledWith("light");
  expect(button().getAttribute("aria-label")).toBe("Switch to dark mode");
  expect(button().getAttribute("aria-pressed")).toBe("false");
  expect(host.querySelector(".appearance-panel")).toBeNull();

  await act(async () => button().click());
  expect(setPreference).toHaveBeenCalledWith("dark");
  expect(button().getAttribute("aria-label")).toBe("Switch to light mode");
  expect(button().getAttribute("aria-pressed")).toBe("true");
});

it("offers only Light and Dark in ThemeToggle with no System option", async () => {
  installFakeThemeStore("light");
  await act(async () => root.render(<ThemeToggle />));
  const themes = host.querySelector('[role="radiogroup"][aria-label="Theme"]')!;
  expect(Array.from(themes.querySelectorAll("label"), item => item.textContent)).toEqual([
    "Light",
    "Dark"
  ]);
});

it("leads the family bar's controls as a one-click icon button, ahead of the account", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <FamilyBar app="alloy" home="/alloy" actions={<a href="/sign-in">Sign In</a>} />
      </MemoryRouter>
    )
  );
  const actions = host.querySelector(".family-bar-actions")!;
  expect(Array.from(actions.children, child => child.className)).toEqual(["appearance-menu", ""]);
  expect(button().className).toBe("family-bar-icon family-bar-theme");
  expect(button().textContent).toBe("");
  expect(host.querySelector(".appearance-panel")).toBeNull();
});
