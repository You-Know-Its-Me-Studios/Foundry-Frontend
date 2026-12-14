// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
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

it("renders the Block Sequencer and Module Shuffle loaders without legacy glow filters", async () => {
  vi.useFakeTimers();
  try {
    await act(async () =>
      root.render(
        <>
          <PageLoader label="Opening Alloy…" />
          <SectionLoader label="Loading activity…" />
          <BlockLoader label="Loading sidebar…" />
          <InlineLoader label="Saving…" size={16} />
        </>
      )
    );
    // PageLoader mounts the 16-pad Block Sequencer track (decorative inside Wide's status region).
    expect(container.querySelectorAll(".foundry-sequencer")).toHaveLength(1);
    expect(container.querySelectorAll(".foundry-sequencer__pad")).toHaveLength(16);
    expect(container.querySelectorAll(".foundry-sequencer__lamp")).toHaveLength(1);

    // Narrow fallback inside PageLoader + SectionLoader + BlockLoader + compact InlineLoader.
    const icons = container.querySelectorAll("svg.foundry-loading-icon");
    expect(icons).toHaveLength(4);
    expect(container.querySelectorAll("svg.foundry-loading-icon--compact")).toHaveLength(1);

    // Old aurora Light Ribbon, cyan Comet, circular CSS spinner, and blur filters are completely gone.
    expect(container.querySelector(".foundry-ribbon-svg")).toBeNull();
    expect(container.querySelector(".foundry-comet-svg")).toBeNull();
    expect(container.querySelector(".foundry-spinner")).toBeNull();
    expect(container.querySelector("feGaussianBlur")).toBeNull();

    // Hand-inked 3-frame line boil filters are mounted and cycle data-boil-frame while loaders are active.
    for (const frame of [0, 1, 2]) {
      const loaderBoil = document.getElementById(`fleeting-boil-loader-${frame}`);
      const compactBoil = document.getElementById(`fleeting-boil-loader-xs-${frame}`);
      expect(loaderBoil).not.toBeNull();
      expect(compactBoil).not.toBeNull();
      expect(loaderBoil?.querySelector("feDisplacementMap")?.getAttribute("scale")).toBe("3.2");
      expect(compactBoil?.querySelector("feDisplacementMap")?.getAttribute("scale")).toBe("2.2");
    }
    const startFrame = Number(document.documentElement.dataset.boilFrame);
    expect([0, 1, 2]).toContain(startFrame);
    vi.advanceTimersByTime(170);
    expect(document.documentElement.dataset.boilFrame).toBe(String((startFrame + 1) % 3));
    vi.advanceTimersByTime(170);
    expect(document.documentElement.dataset.boilFrame).toBe(String((startFrame + 2) % 3));
    await act(async () => root.render(null));
    expect(document.documentElement.dataset.boilFrame).toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});
