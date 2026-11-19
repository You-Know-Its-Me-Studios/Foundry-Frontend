// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const market = vi.hoisted(() => ({ exploreContents: vi.fn(), exploreText: vi.fn(), exploreImage: vi.fn() }));
vi.mock("../services/marketplace", () => ({ marketplaceServices: market }));

import { isZipPackage, PackageExplorer } from "./PackageExplorer";

const contents = {
  session: "11111111-2222-4333-8444-555555555555",
  expiresAt: "2026-11-20T00:00:00Z",
  name: "kit.zip",
  entries: [
    { path: "src/main.ts", size: 20, kind: "text" },
    { path: "docs/README.txt", size: 9, kind: "text" },
    { path: "README.md", size: 12, kind: "text" },
    { path: "bin/tool.exe", size: 4, kind: "other" }
  ]
};
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  Object.values(market).forEach(fn => fn.mockReset());
  market.exploreContents.mockResolvedValue(contents);
  market.exploreText.mockImplementation(async (_id: string, _session: string, path: string) => ({ kind: "text", text: `contents of ${path}`, size: 12, truncated: false }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const mount = (paid: boolean) =>
  act(async () => root.render(createElement(PackageExplorer, { file: { id: "file-1", name: "kit.zip" }, paid, onClose: () => {} })));

it("opens a free package at once with its top-level README and only previewable files as buttons", async () => {
  await mount(false);
  expect(market.exploreContents).toHaveBeenCalledWith("file-1", false, false);
  expect(market.exploreText).toHaveBeenCalledWith("file-1", contents.session, "README.md");
  expect(host.querySelector("[aria-current='true']")?.textContent).toContain("README.md");
  const buttons = [...host.querySelectorAll("nav button")].map(button => button.textContent);
  expect(buttons.some(text => text?.includes("tool.exe"))).toBe(false);
  expect(host.textContent).toContain("tool.exe");
});

it("asks for immediate-delivery consent before opening a paid package", async () => {
  await mount(true);
  expect(market.exploreContents).not.toHaveBeenCalled();
  const open = [...host.querySelectorAll("button")].find(button => button.textContent === "Explore Contents")!;
  expect(open.disabled).toBe(true);
  await act(async () => (host.querySelector("input[type=checkbox]") as HTMLInputElement).click());
  await act(async () => open.click());
  expect(market.exploreContents).toHaveBeenCalledWith("file-1", true, false);
});

it("recognizes ZIP packages by name or type", () => {
  expect(isZipPackage({ name: "Kit.ZIP" })).toBe(true);
  expect(isZipPackage({ name: "kit", mime: "application/zip" })).toBe(true);
  expect(isZipPackage({ name: "kit.tar.gz", mime: "application/gzip" })).toBe(false);
});
