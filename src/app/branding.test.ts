// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, expect, it } from "vitest";

const script = readFileSync(resolve("public/application-branding.js"), "utf8");
const apply = () =>
  (
    window as Window & {
      applyApplicationBranding?: (path: string, target?: Document, title?: string) => void;
    }
  ).applyApplicationBranding!;
afterEach(() => {
  document.head.innerHTML = "";
  localStorage.clear();
  document.cookie = "foundry_theme=; Path=/; Max-Age=0";
});

it("preserves authorized initial titles and switches between the surfaces", () => {
  document.head.innerHTML = '<title data-foundry-path="/">Projects | Foundry</title>';
  window.eval(script);
  expect(document.title).toBe("Projects | Foundry");
  apply()("/people", document, "People | Foundry");
  expect(document.title).toBe("People | Foundry");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "foundry-mark.svg"
  );
  apply()("/workspace/security", document, "Security | Foundry");
  expect(document.title).not.toContain("People");

  // Alloy uses the unified Foundry mark and title format while keeping compact density
  apply()("/alloy/messages", document, "Ignored Foundry Title");
  expect(document.title).toBe("Alloy | Foundry");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "foundry-mark.svg"
  );
  expect(document.documentElement.dataset.surface).toBe("alloy");
  expect(document.documentElement.dataset.density).toBe("compact");
  expect(document.documentElement.dataset.theme).toBe("light");

  // Glint shares the same unified Foundry mark and theme choice
  apply()("/glint", document, "Glint | Foundry");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "foundry-mark.svg"
  );
  expect(document.documentElement.dataset.surface).toBe("glint");
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(document.documentElement.hasAttribute("data-glint")).toBe(true);

  // Glint Studio shares the same unified Foundry mark and theme choice
  apply()("/glint/studio", document, "Glint Studio | Foundry");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "foundry-mark.svg"
  );
  expect(document.documentElement.dataset.surface).toBe("glint-studio");
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(document.documentElement.hasAttribute("data-glint")).toBe(true);
});

it("starts new visitors in light mode even when OS prefers dark, and persists dark mode only via cookies", () => {
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = (query: string) =>
    ({
      matches: query === "(prefers-color-scheme: dark)",
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false
    }) as MediaQueryList;
  try {
    // Even if legacy localStorage has dark and OS prefers dark, no cookie => light mode
    localStorage.setItem("foundry-theme", "dark");
    document.cookie = "foundry_theme=; Path=/; Max-Age=0";
    window.eval(script);
    expect(document.documentElement.dataset.theme).toBe("light");

    // Saving dark preference writes the foundry_theme cookie and persists across reloads
    window.foundryTheme?.setPreference("dark");
    expect(document.cookie).toContain("foundry_theme=dark");
    expect(document.documentElement.dataset.theme).toBe("dark");

    window.eval(script);
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Clearing cookies returns the user to light mode on next load
    document.cookie = "foundry_theme=; Path=/; Max-Age=0";
    window.eval(script);
    expect(document.documentElement.dataset.theme).toBe("light");
  } finally {
    window.matchMedia = originalMatchMedia;
  }
});
