// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { BlockLoader, InlineLoader, PageLoader, PageLoadingScope, SectionLoader } from "./Loaders";
import { DataState } from "../ExpansionUI";

let container: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
async function show(primary: boolean, secondary: boolean) {
  await act(async () =>
    root.render(
      <PageLoadingScope resetKey="page">
        <h1>Available content</h1>
        {primary && <PageLoader label="Loading required data…" />}
        {secondary && (
          <>
            <SectionLoader label="Loading chart…" />
            <BlockLoader label="Loading recommendations…" />
            <InlineLoader status label="Loading activity…" />
          </>
        )}
      </PageLoadingScope>
    )
  );
}
it("reveals essential content without waiting for secondary sections", async () => {
  await show(true, true);
  expect(container.querySelector("[data-covered] h1")).not.toBeNull();
  expect(container.querySelectorAll("[role=status]")).toHaveLength(1);
  await show(false, true);
  expect(container.querySelector("[data-covered]")).toBeNull();
  expect(container.querySelector(".foundry-loader-page")).toBeNull();
  expect(container.querySelectorAll("[role=status]")).toHaveLength(3);
  expect(document.documentElement.dataset.pageLoading).toBeUndefined();
});
it("never covers an already visible page during subsequent loads", async () => {
  await show(false, false);
  const heading = container.querySelector("h1");
  await show(true, true);
  expect(container.querySelector("h1")).toBe(heading);
  expect(container.querySelector("[data-covered]")).toBeNull();
});

it("holds the page through dependent reads and retains content on refresh", async () => {
  async function render(overviewReady: boolean, lessonReady: boolean, refreshing = false) {
    await act(async () =>
      root.render(
        <PageLoadingScope resetKey="lesson">
          <DataState
            variant="page"
            loading={!overviewReady}
            hasData={overviewReady}
            retry={() => {}}
          >
            {overviewReady && (
              <DataState
                variant="page"
                loading={!lessonReady || refreshing}
                hasData={lessonReady}
                retry={() => {}}
              >
                {lessonReady && <h1>Ready lesson</h1>}
              </DataState>
            )}
          </DataState>
        </PageLoadingScope>
      )
    );
  }
  await render(false, false);
  expect(document.documentElement.dataset.pageLoading).toBe("1");
  await render(true, false);
  expect(document.documentElement.dataset.pageLoading).toBe("1");
  expect(container.querySelectorAll("[role=status]")).toHaveLength(1);
  await render(true, true);
  const heading = container.querySelector("h1");
  expect(heading?.textContent).toBe("Ready lesson");
  expect(document.documentElement.dataset.pageLoading).toBeUndefined();
  await render(true, true, true);
  expect(container.querySelector("h1")).toBe(heading);
  expect(container.querySelector("[data-covered]")).toBeNull();
});

it("renders the Light Ribbon and Comet SVGs with unique gradient and filter IDs", async () => {
  await act(async () =>
    root.render(
      <>
        <PageLoader label="Opening Alloy…" />
        <SectionLoader label="Loading activity…" />
        <BlockLoader label="Loading sidebar…" />
      </>
    )
  );
  expect(container.querySelectorAll("svg.foundry-ribbon-svg")).toHaveLength(1);
  // PageLoader includes a narrow fallback comet SVG plus SectionLoader and BlockLoader.
  expect(container.querySelectorAll("svg.foundry-comet-svg")).toHaveLength(3);
  const defsIds = Array.from(
    container.querySelectorAll("svg defs [id]"),
    el => el.getAttribute("id")
  );
  expect(defsIds.length).toBeGreaterThanOrEqual(12);
  expect(new Set(defsIds).size).toBe(defsIds.length);
  // Legacy line-boil SVG filter is no longer attached by loaders.
  expect(document.getElementById("fleeting-boil-lg")).toBeNull();
});
