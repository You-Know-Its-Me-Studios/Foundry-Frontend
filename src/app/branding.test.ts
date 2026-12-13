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
