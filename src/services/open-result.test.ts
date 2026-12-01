// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadResult } from "./open-result";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("downloadResult", () => {
  it("triggers an in-page download anchor without opening an about:blank tab", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const clicked: Array<{ href: string; download: string | null; target: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      clicked.push({
        href: this.href,
        download: this.getAttribute("download"),
        target: this.target
      });
    });

    await downloadResult(
      async () => ({ url: "https://api.joinfoundry.xyz/api/community/resources/r1/download/v1/content" }),
      "The Hive-Coding Playbook.zip"
    );

    expect(openSpy).not.toHaveBeenCalled();
    expect(clicked).toEqual([
      {
        href: "https://api.joinfoundry.xyz/api/community/resources/r1/download/v1/content",
        download: "The Hive-Coding Playbook.zip",
        target: ""
      }
    ]);
    expect(document.querySelectorAll("a")).toHaveLength(0);
  });

  it("rejects unsafe protocols without clicking or opening a window", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    await expect(
      downloadResult(async () => ({ url: "javascript:alert(1)" }))
    ).rejects.toThrow("This link isn't available.");

    expect(openSpy).not.toHaveBeenCalled();
    expect(clickSpy).not.toHaveBeenCalled();
  });
});
