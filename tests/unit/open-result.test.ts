// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { openResult } from "../../src/services/open-result";

afterEach(() => vi.restoreAllMocks());

function reserveTab() {
  const page = document.implementation.createHTMLDocument("Pending download");
  const tab = { document: page, opener: window, closed: false, close: vi.fn() };
  const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return { tab, open, click };
}

it("reserves the destination synchronously before waiting for authorization", async () => {
  const { tab, open, click } = reserveTab();
  let resolve!: (value: { url: string }) => void;
  const authorize = vi.fn(
    () =>
      new Promise<{ url: string }>(done => {
        resolve = done;
      })
  );
  const pending = openResult(authorize);
  expect(open).toHaveBeenCalledWith("about:blank", "_blank");
  expect(tab.opener).toBeNull();
  expect(click).not.toHaveBeenCalled();
  resolve({ url: "https://downloads.example.test/file" });
  await pending;
  const link = tab.document.querySelector("a");
  expect(link?.href).toBe("https://downloads.example.test/file");
  expect(link?.referrerPolicy).toBe("no-referrer");
  expect(click).toHaveBeenCalledOnce();
});

it("reports a blocked popup before requesting protected access", async () => {
  vi.spyOn(window, "open").mockReturnValue(null);
  const authorize = vi.fn();
  await expect(openResult(authorize)).rejects.toThrow("Allow pop-ups");
  expect(authorize).not.toHaveBeenCalled();
});

it.each(["javascript:alert(1)", "https://user:password@example.test/file"])(
  "closes an unsafe destination: %s",
  async url => {
    const { tab, click } = reserveTab();
    await expect(openResult(async () => ({ url }))).rejects.toThrow("isn't available");
    expect(tab.close).toHaveBeenCalledOnce();
    expect(click).not.toHaveBeenCalled();
  }
);

it("closes the reserved tab and preserves authorization errors", async () => {
  const { tab } = reserveTab();
  await expect(
    openResult(async () => {
      throw new Error("Access expired");
    })
  ).rejects.toThrow("Access expired");
  expect(tab.close).toHaveBeenCalledOnce();
});

it("respects closing the tab while the protected URL is loading", async () => {
  const { tab, click } = reserveTab();
  tab.closed = true;
  await openResult(async () => ({ url: "https://downloads.example.test/file" }));
  expect(click).not.toHaveBeenCalled();
});
