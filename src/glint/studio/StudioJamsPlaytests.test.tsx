// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { apiRequest, toastMock } = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  toastMock: vi.fn()
}));

vi.mock("../../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, request: apiRequest };
});
vi.mock("../../app/state", () => ({
  useApp: () => ({ account: { id: "acct-1", email: "host@example.com" }, toast: toastMock })
}));

import { StudioJamsPage } from "./StudioJamsPlaytests";

let root: Root;
let host: HTMLDivElement;

function setInputValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  apiRequest.mockReset().mockResolvedValue({ items: [] });
  toastMock.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("StudioJamsPage", () => {
  it("shows actionable validation instead of silently disabling Publish", async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(StudioJamsPage)));
    });

    const publish = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Publish 7-Day Game Jam")
    );
    expect(publish).toBeTruthy();
    expect(publish?.disabled).toBe(false);

    await act(async () => {
      publish?.click();
    });

    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      "Enter a jam title with at least 4 characters."
    );
    expect(apiRequest).not.toHaveBeenCalledWith("/glint/jams", "POST", expect.anything());
  });

  it("auto-fills the /jams/ web address, preserves manual hyphens while typing, and publishes", async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(StudioJamsPage)));
    });

    const titleInput = host.querySelector(
      'input[placeholder="Winter Browser Jam 2026"]'
    ) as HTMLInputElement;
    const slugInput = host.querySelector(
      'input[placeholder="winter-browser-jam"]'
    ) as HTMLInputElement;

    await act(async () => {
      setInputValue(titleInput, "Spring Arcade Jam");
    });
    expect(slugInput.value).toBe("spring-arcade-jam");

    // Trailing hyphen should not be stripped mid-typing.
    await act(async () => {
      setInputValue(slugInput, "spring-");
    });
    expect(slugInput.value).toBe("spring-");

    await act(async () => {
      setInputValue(slugInput, "spring-jam-26");
    });

    const publish = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Publish 7-Day Game Jam")
    );
    await act(async () => {
      publish?.click();
    });

    expect(apiRequest).toHaveBeenCalledWith(
      "/glint/jams",
      "POST",
      expect.objectContaining({
        title: "Spring Arcade Jam",
        slug: "spring-jam-26",
        theme: "Open Theme"
      })
    );
    expect(toastMock).toHaveBeenCalledWith("Branded Glint Game Jam published!");
  });
});
