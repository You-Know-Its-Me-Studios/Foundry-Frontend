// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MarketProductDetail } from "../domain/marketplace";

const market = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("../services/marketplace", () => ({ marketplaceServices: market }));
vi.mock("../app/state", async () => {
  const React = await import("react");
  return {
    useTask: () => {
      const [error, setError] = React.useState<Error>();
      const [pending, setPending] = React.useState(false);
      return {
        pending,
        error,
        clearError: () => setError(undefined),
        run: async (task: () => Promise<unknown>): Promise<unknown> => {
          setPending(true);
          setError(undefined);
          try {
            return await task();
          } catch (reason) {
            setError(reason as Error);
            return undefined;
          } finally {
            setPending(false);
          }
        }
      };
    }
  };
});
// Stands in for Cloudflare's widget: a button that yields a token, which resets after each use.
vi.mock("./Turnstile", () => ({
  Turnstile: ({ onToken, resetKey }: { onToken: (token: string | null) => void; resetKey: number }) =>
    createElement("button", { type: "button", "data-reset": resetKey, onClick: () => onToken("pass") }, "Verify")
}));

import { MarketFreeDownload } from "./MarketFreeDownload";
import { readPendingSave } from "../domain/pending-library-save";

const acceptanceText = "I accept the displayed product, license, update and refund terms.";
const detail = {
  product: { id: "product-1" },
  freeDownload: {
    siteKey: "site",
    acceptanceText,
    files: [{ id: "file-1", name: "hooks.zip", size: 2048, agent: "claude-code", windows: ["windows-11"] }]
  }
} as unknown as MarketProductDetail;
let host: HTMLDivElement, root: Root;
const button = (text: string) =>
  [...host.querySelectorAll<HTMLElement>("button, a")].find(item => item.textContent?.trim() === text)!;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  market.access.mockReset();
  localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});
async function render() {
  await act(() =>
    root.render(
      createElement(MemoryRouter, { initialEntries: ["/marketplace/products/product-1"] },
        createElement(MarketFreeDownload, { detail, licenseId: "personal" }))
    )
  );
}

it("downloads only after verification, then offers the library prompt with the acceptance to tick", async () => {
  market.access.mockResolvedValue({ url: "https://downloads.example.test/download/token/hooks.zip", expiresAt: "", kind: "download" });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await render();
  expect(host.textContent).toContain("Claude Code · Windows 11 · 2.05 KB");
  expect((button("Download") as HTMLButtonElement).disabled).toBe(true);
  await act(async () => button("Verify").click());
  await act(async () => button("Download").click());
  expect(market.access).toHaveBeenCalledWith("file-1", "download", false, false, "pass");
  expect(click).toHaveBeenCalled();
  click.mockRestore();
  expect(host.querySelector("[data-reset]")?.getAttribute("data-reset")).toBe("1");
  expect(host.textContent).toContain("Create a free account to save this in your library.");
  expect((button("Create a Free Account") as HTMLButtonElement).disabled).toBe(true);
  await act(async () => host.querySelector<HTMLInputElement>(".market-save-prompt input[type=checkbox]")!.click());
  const link = button("Create a Free Account") as HTMLAnchorElement;
  expect(link.getAttribute("href")).toContain("/register");
  await act(async () => link.click());
  expect(readPendingSave("product-1")).toMatchObject({ productId: "product-1", licenseId: "personal", acceptanceText });
  expect(readPendingSave("product-1")?.profileId).toBeUndefined();
  expect(readPendingSave("another-product")).toBeNull();
});

it("shows the server's refusal and asks for a fresh check", async () => {
  market.access.mockRejectedValue(new Error("Too many attempts. Try again later."));
  await render();
  await act(async () => button("Verify").click());
  await act(async () => button("Download").click());
  expect(host.textContent).toContain("Too many attempts. Try again later.");
  expect(host.textContent).not.toContain("Create a free account to save this in your library.");
  expect((button("Download") as HTMLButtonElement).disabled).toBe(true);
});
