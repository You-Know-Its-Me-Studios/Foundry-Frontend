// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { BlockLoader, InlineLoader, PageLoader, PageLoadingScope, SectionLoader } from "./Loaders";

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
