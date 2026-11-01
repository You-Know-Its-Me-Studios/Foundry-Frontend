// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CourseMediaPicker } from "./CourseFiles";
import { courseServices } from "../services/courses";
import type { CourseFile } from "../domain/courses";

const previous: CourseFile = { id: "previous", name: "Original.png", mime: "image/png", size: 5, state: "clean", createdAt: "2026-10-31T00:00:00Z", partCount: 1, partSize: 5 };
const replacement: CourseFile = { ...previous, id: "replacement", name: "New.png", state: "uploading" };
let root: Root, container: HTMLDivElement, records: CourseFile[], updateFiles: (files: CourseFile[]) => void;
const changed = vi.fn(), busy = vi.fn();
function Harness({ kind = "image" }: { kind?: "image" | "video" }) {
  const [files, setFiles] = useState(records), [value, setValue] = useState(previous.id); updateFiles = setFiles;
  return createElement(CourseMediaPicker, { courseId: "course", path: "thumbnailId", label: "Replace Thumbnail", kind, files, value, change: id => { changed(id); setValue(id || ""); }, refresh: async () => setFiles(records), setBusy: busy });
}
async function choose() {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, "files", { configurable: true, value: [new File(["bytes"], "New.png", { type: "image/png" })] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); records = [previous]; changed.mockClear(); busy.mockClear();
  vi.spyOn(courseServices, "beginUpload").mockResolvedValue(replacement);
  vi.spyOn(courseServices, "uploadPart").mockResolvedValue({ url: "https://test.invalid/upload" });
  vi.spyOn(courseServices, "completeUpload").mockImplementation(async () => { const file = { ...replacement, state: "quarantined" as const }; records = [previous, file]; return file; });
  vi.spyOn(courseServices, "removeFile").mockResolvedValue(undefined);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, headers: new Headers({ ETag: "part-one" }) }));
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:replacement"), revokeObjectURL: vi.fn() }));
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(createElement(Harness)));
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("keeps the previous association through transfer and quarantine, replacing only a validated image", async () => {
  await choose(); expect(changed).not.toHaveBeenCalled(); expect(container.querySelector("img")?.src).toContain("previous"); expect(container.textContent).toContain("Validating New.png");
  await act(async () => updateFiles([previous, { ...replacement, state: "clean" }]));
  expect(changed).toHaveBeenCalledExactlyOnceWith("replacement"); expect(container.querySelector("img")?.src).toBe("blob:replacement");
  expect(courseServices.removeFile).not.toHaveBeenCalled();
});
it("retries failed upload without replacing the current media or duplicating the upload identity", async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Network interrupted"));
  await choose(); expect(changed).not.toHaveBeenCalled(); expect(container.textContent).toContain("Network interrupted");
  const retry = Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Retry Upload")!;
  await act(async () => retry.click());
  expect(courseServices.beginUpload).toHaveBeenCalledTimes(1); expect(courseServices.completeUpload).toHaveBeenCalledTimes(1); expect(changed).not.toHaveBeenCalled();
  await act(async () => updateFiles([previous, { ...replacement, state: "clean" }])); expect(changed).toHaveBeenCalledExactlyOnceWith("replacement");
});
it("cancels a quarantined replacement without deleting or clearing previously saved media", async () => {
  await choose(); const cancel = Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Cancel Upload")!;
  await act(async () => cancel.click());
  expect(courseServices.removeFile).toHaveBeenCalledExactlyOnceWith("replacement"); expect(changed).not.toHaveBeenCalled(); expect(container.querySelector("img")?.src).toContain("previous");
  await act(async () => updateFiles([previous, { ...replacement, state: "clean" }])); expect(changed).not.toHaveBeenCalled();
});
it("retains saved media when the replacement is rejected", async () => {
  await choose(); await act(async () => updateFiles([previous, { ...replacement, state: "rejected", validationError: "The file is unsafe." }]));
  expect(changed).not.toHaveBeenCalled(); expect(container.textContent).toContain("The file is unsafe."); expect(container.querySelector("img")?.src).toContain("previous");
});
