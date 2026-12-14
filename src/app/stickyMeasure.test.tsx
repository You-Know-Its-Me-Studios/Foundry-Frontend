// @vitest-environment jsdom
import { act, createElement, useCallback, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pinStickyTabBar, useSyncStickyHeight } from "./stickyMeasure";

type ResizeCallback = () => void;

describe("useSyncStickyHeight", () => {
  let root: Root;
  let host: HTMLDivElement;
  let originalResizeObserver: typeof ResizeObserver | undefined;
  let resizeCallbacks: ResizeCallback[] = [];

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    resizeCallbacks = [];
    originalResizeObserver = globalThis.ResizeObserver;
    class FakeResizeObserver {
      private cb: ResizeCallback;
      constructor(cb: ResizeCallback) {
        this.cb = cb;
        resizeCallbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {
        resizeCallbacks = resizeCallbacks.filter(fn => fn !== this.cb);
      }
    }
    globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.documentElement.style.removeProperty("--site-header-height");
    if (originalResizeObserver) globalThis.ResizeObserver = originalResizeObserver;
    else delete (globalThis as Record<string, unknown>).ResizeObserver;
    vi.restoreAllMocks();
  });

  it("writes the measured navbar height to :root and updates when ResizeObserver triggers", async () => {
    let measuredHeight = 49.2;

    function HeaderProbe() {
      const ref = useRef<HTMLElement>(null);
      useSyncStickyHeight(ref, "--site-header-height");
      return createElement("header", {
        ref: (el: HTMLElement | null) => {
          (ref as { current: HTMLElement | null }).current = el;
          if (el) {
            el.getBoundingClientRect = () =>
              ({ height: measuredHeight } as DOMRect);
          }
        }
      });
    }

    await act(async () => {
      root.render(createElement(HeaderProbe));
    });
    expect(document.documentElement.style.getPropertyValue("--site-header-height")).toBe("49.2px");

    measuredHeight = 64;
    await act(async () => {
      resizeCallbacks.forEach(cb => cb());
    });
    expect(document.documentElement.style.getPropertyValue("--site-header-height")).toBe("64px");
  });

  it("writes scoped subnav heights onto the resolved container and cleans up on unmount", async () => {
    let subnavHeight = 80;

    function ScopedSubnavProbe({ show }: { show: boolean }) {
      const navRef = useRef<HTMLDivElement>(null);
      const resolveSite = useCallback((el: HTMLElement) => el.closest<HTMLElement>(".glint-site"), []);
      useSyncStickyHeight(navRef, "--glint-embedded-nav-height", resolveSite);
      return createElement(
        "div",
        { className: "glint-site" },
        show
          ? createElement("div", {
              className: "glint-embedded-header",
              ref: (el: HTMLDivElement | null) => {
                (navRef as { current: HTMLDivElement | null }).current = el;
                if (el) {
                  el.getBoundingClientRect = () => ({ height: subnavHeight } as DOMRect);
                }
              }
            })
          : null
      );
    }

    await act(async () => {
      root.render(createElement(ScopedSubnavProbe, { show: true }));
    });
    const site = host.querySelector<HTMLElement>(".glint-site")!;
    expect(site.style.getPropertyValue("--glint-embedded-nav-height")).toBe("80px");

    subnavHeight = 96;
    await act(async () => {
      resizeCallbacks.forEach(cb => cb());
    });
    expect(site.style.getPropertyValue("--glint-embedded-nav-height")).toBe("96px");

    await act(async () => {
      root.unmount();
    });
    expect(site.style.getPropertyValue("--glint-embedded-nav-height")).toBe("");
  });
});

describe("pinStickyTabBar", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeTabBar(opts: {
    stickyTop: number;
    currentTop: number;
    naturalTopWhenStatic: number;
    scrollY: number;
  }) {
    const el = document.createElement("div");
    el.style.position = "sticky";
    el.style.top = `${opts.stickyTop}px`;
    document.body.append(el);
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      position: "sticky",
      top: `${opts.stickyTop}px`
    } as CSSStyleDeclaration);
    Object.defineProperty(window, "scrollY", { value: opts.scrollY, configurable: true });
    Object.defineProperty(window, "scrollX", { value: 0, configurable: true });
    el.getBoundingClientRect = () =>
      ({
        top: el.style.position === "static" ? opts.naturalTopWhenStatic : opts.currentTop
      }) as DOMRect;
    return el;
  }

  it("leaves scroll untouched when the sticky tab bar is not yet stuck", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const el = makeTabBar({ stickyTop: 129, currentTop: 320, naturalTopWhenStatic: 320, scrollY: 40 });
    try {
      pinStickyTabBar(el);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      el.remove();
    }
  });

  it("snaps cleanly to the stick offset without moving the tab bar when scrolled deep into a tab", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    // Tab bar naturally sits at document y=360, stuck at viewport y=129 while scrolled to scrollY=1400.
    // When momentarily static, its viewport top is 360 - 1400 = -1040.
    const el = makeTabBar({ stickyTop: 129, currentTop: 129, naturalTopWhenStatic: -1040, scrollY: 1400 });
    try {
      pinStickyTabBar(el);
      expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 231, behavior: "instant" });
      expect(el.style.position).toBe("sticky");
    } finally {
      el.remove();
    }
  });

  it("does not scroll when already right at the stick offset", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const el = makeTabBar({ stickyTop: 129, currentTop: 129, naturalTopWhenStatic: 129, scrollY: 231 });
    try {
      pinStickyTabBar(el);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      el.remove();
    }
  });
});
