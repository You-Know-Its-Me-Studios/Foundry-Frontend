// @vitest-environment jsdom
import { act, createElement } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { BrowseLayout } from "./BrowseLayout";

const layout = () =>
  createElement(BrowseLayout, {
    filters: createElement("p", null, "Filter controls"),
    open: false,
    onClose: () => undefined,
    children: createElement("p", null, "Results")
  });

afterEach(() => vi.unstubAllGlobals());

it("keeps the server's page on a phone-width screen, then switches to the filter dialog", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  host.innerHTML = renderToString(layout());
  expect(host.querySelector(".browse-sidebar")).not.toBeNull();
  vi.stubGlobal("matchMedia", (media: string) => ({ matches: true, media, addEventListener: () => undefined, removeEventListener: () => undefined }));
  const discarded: unknown[] = [];
  let root: Root;
  await act(async () => {
    root = hydrateRoot(host, layout(), { onRecoverableError: error => discarded.push(error) });
  });
  expect(discarded).toEqual([]);
  expect(host.querySelector(".browse-sidebar")).toBeNull();
  expect(host.textContent).toContain("Results");
  await act(async () => root.unmount());
  host.remove();
});
