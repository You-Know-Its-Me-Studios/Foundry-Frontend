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
});

it("preserves authorized initial titles and supports meaningful client titles without changing app icons", () => {
  document.head.innerHTML = '<title data-foundry-path="/">Projects | Foundry</title>';
  window.eval(script);
  expect(document.title).toBe("Projects | Foundry");
  apply()("/people", document, "People | Foundry");
  expect(document.title).toBe("People | Foundry");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "foundry-f.png"
  );
  apply()("/workspace/security", document, "Security | Foundry");
  expect(document.title).not.toContain("People");
  apply()("/alloy/messages", document, "Ignored Foundry Title");
  expect(document.title).toBe("Alloy");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "alloy-mark.svg"
  );
  expect(document.documentElement.dataset.surface).toBe("alloy");
  expect(document.documentElement.dataset.density).toBe("compact");
  expect(document.documentElement.dataset.theme).toBe("dark");
  apply()("/play", document, "Play");
  expect(document.documentElement.dataset.surface).toBe("play");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(document.documentElement.hasAttribute("data-play")).toBe(true);
});
