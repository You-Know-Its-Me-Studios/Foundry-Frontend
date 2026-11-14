// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { followPageFragment } from "./fragmentScroll";

let root: HTMLElement;
let stop: (() => void) | undefined;
const scroll = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    setTimeout(() => callback(0), 16)
  );
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  root = document.createElement("main");
  document.body.append(root);
  scroll.mockClear();
});
afterEach(() => {
  stop?.();
  stop = undefined;
  root.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function target(id = "application") {
  const element = document.createElement("section");
  element.id = id;
  element.scrollIntoView = scroll;
  element.getClientRects = () => [{ width: 300, height: 200 }] as unknown as DOMRectList;
  return element;
}
async function frame() {
  await Promise.resolve();
  await vi.advanceTimersByTimeAsync(17);
}

it("waits for delayed content and the loading cover to clear, then scrolls only once", async () => {
  stop = followPageFragment(root, "#application");
  await vi.advanceTimersByTimeAsync(1500);
  const pending = document.createElement("div");
  pending.dataset.covered = "true";
  pending.append(target());
  root.append(pending);
  await frame();
  expect(scroll).not.toHaveBeenCalled();
  delete pending.dataset.covered;
  await frame();
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: "start" });
  root.append(document.createElement("p"));
  await frame();
  expect(scroll).toHaveBeenCalledOnce();
});

it.each(["wheel", "touchstart", "keydown"])(
  "does not steal the user's position after %s",
  async event => {
    stop = followPageFragment(root, "#application");
    window.dispatchEvent(new Event(event));
    root.append(target());
    await frame();
    expect(scroll).not.toHaveBeenCalled();
  }
);

it("cancels pending scrolling when the route changes", async () => {
  stop = followPageFragment(root, "#application");
  stop?.();
  root.append(target());
  await frame();
  expect(scroll).not.toHaveBeenCalled();
});

it("supports encoded anchors and ignores malformed fragments", async () => {
  root.append(target("work sample"));
  stop = followPageFragment(root, "#work%20sample");
  await frame();
  expect(scroll).toHaveBeenCalledOnce();
  expect(() => followPageFragment(root, "#%broken")).not.toThrow();
});
