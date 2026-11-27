if (typeof window !== "undefined") {
  if (typeof ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserverStub implements ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  // jsdom evaluates no media queries. Nothing matches, as on a wide screen with no reduced-motion or
  // color preference; a test that needs a match replaces window.matchMedia itself.
  if (typeof window.matchMedia !== "function") {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false
      }) as MediaQueryList;
  }
  // jsdom lays nothing out, so there is nothing to scroll into view.
  Element.prototype.scrollIntoView ||= function () {};
  if (typeof HTMLDialogElement !== "undefined") {
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.open = false; };
  }
}
