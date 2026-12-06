// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { BusinessCardFace, displayWebsite } from "./BusinessCardFace";
import { CARD_TEMPLATES, DEFAULT_CUSTOM_DESIGN } from "./CardArt";
import { buildExportSvgDocument } from "./exportCardPng";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it("shows only the details given, in every starter and custom design", async () => {
  for (const template of CARD_TEMPLATES) {
    await act(async () =>
      root.render(
        createElement(BusinessCardFace, {
          template,
          custom: template === "custom" ? { ...DEFAULT_CUSTOM_DESIGN, finish: "carbon-weave", layout: "centered", accentColor: "#E6C474" } : undefined,
          details: { name: "Jamie Rivers", title: "Software Engineer", company: "Northwind", phone: "+1 202 555 0148", website: "https://www.portfolio.example/" }
        })
      )
    );
    const card = host.querySelector(`[data-template="${template}"]`)!;
    expect(card.textContent).toContain("Jamie Rivers");
    expect(card.textContent).toContain("Software Engineer");
    expect(card.textContent).toContain("Northwind");
    expect(card.textContent).toContain("Phone: +1 202 555 0148");
    expect(card.textContent).toContain("Website: portfolio.example");
    expect(card.textContent).not.toContain("Email");
    expect(card.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  }
});

it("leaves out the title line and contact list when there is nothing to show", async () => {
  await act(async () => root.render(createElement(BusinessCardFace, { template: "obsidian-press", details: { name: "Prince" }, heading: "h1" })));
  expect(host.querySelector("h1")!.textContent).toBe("Prince");
  expect(host.querySelector("ul")).toBeNull();
  expect(host.querySelectorAll("p")).toHaveLength(0);
});

it("generates a self-contained 300-DPI vector export SVG with no platform branding", () => {
  const svg = buildExportSvgDocument({
    template: "custom",
    custom: { ...DEFAULT_CUSTOM_DESIGN, finish: "raised-emboss", markMode: "custom", monogramText: "JB" },
    details: { name: "Josh Bradford", title: "Founder", company: "You Know Its Me Studios", email: "josh.bradford@joinfoundry.xyz", phone: "386-276-6877", website: "https://joinfoundry.xyz/" }
  });
  expect(svg).toContain('width="2100" height="1200"');
  expect(svg).toContain("Josh Bradford");
  expect(svg).toContain("josh.bradford@joinfoundry.xyz");
  expect(svg).toContain(">JB<");
});

it("shortens website addresses the way a card prints them", () => {
  expect(displayWebsite("https://www.studio.example/")).toBe("studio.example");
  expect(displayWebsite("http://studio.example/work")).toBe("studio.example/work");
});
