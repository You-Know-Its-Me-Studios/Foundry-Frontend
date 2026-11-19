// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { BusinessCardFace, displayWebsite } from "./BusinessCardFace";
import { CARD_TEMPLATES } from "./CardArt";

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

it("shows only the details given, in every design", async () => {
  for (const template of CARD_TEMPLATES) {
    await act(async () =>
      root.render(
        createElement(BusinessCardFace, {
          template,
          details: { name: "Jamie Rivers", title: "Software Engineer", company: "Northwind", phone: "+1 202 555 0148", website: "https://www.portfolio.example/" }
        })
      )
    );
    const card = host.querySelector(`[data-template="${template}"]`)!;
    expect(card.textContent).toContain("Jamie Rivers");
    expect(card.textContent).toContain("Software Engineer · Northwind");
    expect(card.textContent).toContain("Phone: +1 202 555 0148");
    expect(card.textContent).toContain("Website: portfolio.example");
    expect(card.textContent).not.toContain("Email");
    expect(card.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  }
});

it("leaves out the title line and contact list when there is nothing to show", async () => {
  await act(async () => root.render(createElement(BusinessCardFace, { template: "sketchbook", details: { name: "Prince" }, heading: "h1" })));
  expect(host.querySelector("h1")!.textContent).toBe("Prince");
  expect(host.querySelector("ul")).toBeNull();
  expect(host.querySelectorAll("p")).toHaveLength(0);
});

it("shortens website addresses the way a card prints them", () => {
  expect(displayWebsite("https://www.studio.example/")).toBe("studio.example");
  expect(displayWebsite("http://studio.example/work")).toBe("studio.example/work");
});
