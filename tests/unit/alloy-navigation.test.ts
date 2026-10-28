// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  openAlloyConversation,
  openAlloyTab,
} from "../../src/alloy/navigation";

afterEach(() => vi.restoreAllMocks());
function popup() {
  const tab = {
    opener: window as Window | null,
    document: document.implementation.createHTMLDocument(),
    closed: false,
    location: { replace: vi.fn() },
    close: vi.fn(),
  };
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const open = vi
    .spyOn(window, "open")
    .mockReturnValue(tab as unknown as Window);
  return { tab, open };
}
describe("Foundry actions opening Alloy", () => {
  it("reserves the new tab before mutation and removes its opener and referrer", async () => {
    const { tab, open } = popup();
    let finish!: (value: { id: string }) => void;
    const start = vi.fn(() => {
      expect(open).toHaveBeenCalledWith("about:blank", "_blank");
      expect(tab.opener).toBeNull();
      return new Promise<{ id: string }>((resolve) => {
        finish = resolve;
      });
    });
    const pending = openAlloyConversation(start);
    expect(start).toHaveBeenCalledOnce();
    expect(
      tab.document
        .querySelector('meta[name="referrer"]')
        ?.getAttribute("content"),
    ).toBe("no-referrer");
    expect(tab.location.replace).not.toHaveBeenCalled();
    finish({ id: "conversation with spaces" });
    await pending;
    const link = tab.document.querySelector("a")!;
    expect(link.getAttribute("href")).toBe(
      "/alloy/messages/conversation%20with%20spaces",
    );
    expect(link.rel).toBe("noopener noreferrer");
    expect(link.referrerPolicy).toBe("no-referrer");
  });
  it("does not spend an introduction when the browser blocks the new tab", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const start = vi.fn();
    await expect(openAlloyConversation(start)).rejects.toThrow("Allow pop-ups");
    expect(start).not.toHaveBeenCalled();
  });
  it("closes the temporary tab and preserves the backend error", async () => {
    const { tab } = popup(),
      error = new Error("Introduction limit reached");
    await expect(
      openAlloyConversation(async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    expect(tab.close).toHaveBeenCalledOnce();
    expect(tab.location.replace).not.toHaveBeenCalled();
  });
  it("rejects non-Alloy navigation and does not reopen a tab the user closed", async () => {
    const { tab } = popup();
    await expect(
      openAlloyTab(async () => "https://example.test/"),
    ).rejects.toThrow("unavailable");
    tab.closed = true;
    await openAlloyConversation(async () => ({ id: "closed" }));
    expect(tab.location.replace).not.toHaveBeenCalled();
    expect(tab.document.querySelector("a")).toBeNull();
  });
  it("closes the reserved tab if creation did not return a conversation", async () => {
    const { tab } = popup();
    await expect(openAlloyConversation(async () => undefined)).rejects.toThrow(
      "could not be opened",
    );
    expect(tab.close).toHaveBeenCalledOnce();
    expect(tab.document.querySelector("a")).toBeNull();
  });
});
