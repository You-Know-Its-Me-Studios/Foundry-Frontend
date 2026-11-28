// @vitest-environment jsdom
import { act, createElement } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { BrowseLayout } from "./BrowseLayout";

const layout = (open = false) =>
  createElement(BrowseLayout, {
    filters: createElement("p", null, "Filter controls"),
    open,
    onClose: () => undefined,
    children: createElement("p", null, "Results")
  });

afterEach(() => vi.unstubAllGlobals());

it("keeps the server's anchored filter panel on wide screens and hydrates cleanly on phone-width screens", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const host = document.createElement("div");
  document.body.append(host);
  host.innerHTML = renderToString(layout(true));
  expect(host.querySelector(".browse-filter-panel")).not.toBeNull();
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: true,
    media,
    addEventListener: () => undefined,
    removeEventListener: () => undefined
  }));
  const discarded: unknown[] = [];
  let root: Root;
  await act(async () => {
    root = hydrateRoot(host, layout(true), {
      onRecoverableError: error => discarded.push(error)
    });
  });
  expect(discarded).toEqual([]);
  expect(host.querySelector(".browse-filter-panel")).toBeNull();
  expect(host.textContent).toContain("Results");
  await act(async () => root.unmount());
  host.remove();
});
