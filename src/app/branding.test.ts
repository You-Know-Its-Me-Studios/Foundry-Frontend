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

  // Product B · Alloy follows OS system preference by default (light in jsdom unless dark)
  apply()("/alloy/messages", document, "Ignored Foundry Title");
  expect(document.title).toBe("Alloy");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toContain(
    "alloy-mark.svg"
  );
  expect(document.documentElement.dataset.surface).toBe("alloy");
  expect(document.documentElement.dataset.density).toBe("compact");
  expect(document.documentElement.dataset.theme).toBe("light");

  // The Glint arcade follows the same theme choice as every surface (light in jsdom unless dark)
  apply()("/glint", document, "Glint");
  expect(document.documentElement.dataset.surface).toBe("glint");
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(document.documentElement.hasAttribute("data-glint")).toBe(true);

  // Product C Publisher Portal (Glint Studio) is a separate surface following OS system preference
  apply()("/glint/studio", document, "Glint Studio");
  expect(document.documentElement.dataset.surface).toBe("glint-studio");
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(document.documentElement.hasAttribute("data-glint")).toBe(true);
});
