// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePageScroll } from "./usePageScroll";

const { position } = vi.hoisted(() => ({ position: vi.fn(() => ({ x: 0, y: 420 })) }));
vi.mock("./state", () => ({
  useApp: () => ({ resources: { position, epoch: 0 }, data: { session: { profileId: "reader" } } })
}));

let container: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Page({ selector }: { selector?: string }) {
  usePageScroll(selector);
  return (
    <main id="main">
      <div id="scroll-surface">
        <article>Content</article>
      </div>
    </main>
  );
}

it("restores the document immediately instead of inheriting smooth CSS scrolling", async () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/projects"]}>
        <Page />
      </MemoryRouter>
    )
  );
  expect(scroll).toHaveBeenCalledWith({ left: 0, top: 420, behavior: "instant" });
});

it("uses the same immediate restoration for the Alloy content surface", async () => {
  const scroll = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollTo");
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { value: scroll, configurable: true });
  try {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={["/alloy"]}>
          <Page selector="#scroll-surface" />
        </MemoryRouter>
      )
    );
    expect(scroll).toHaveBeenCalledWith({ left: 0, top: 420, behavior: "instant" });
  } finally {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, "scrollTo", descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
  }
});
