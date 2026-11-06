// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CourseFiles, CourseMediaPicker } from "./CourseFiles";
import { CourseImageGalleryEditor } from "./CourseImageGalleryEditor";
import { courseServices } from "../services/courses";
import { uploadManager } from "../uploads/manager";
import type { FileRow } from "../files/api";
import type { CourseData, CourseFile } from "../domain/courses";

const transport = vi.hoisted(() => ({ session: vi.fn(), status: vi.fn(), part: vi.fn() }));
vi.mock("../app/state", async importOriginal => ({ ...await importOriginal<typeof import("../app/state")>(), useApp: () => ({ application: "foundry", data: { session: { profileId: "owner" } } }), useTask: () => ({ pending: false, error: undefined, run: async (work: () => Promise<unknown>) => work(), clearError: vi.fn() }) }));
vi.mock("../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../services/api")>();
  return { ...actual, authClient: { ...actual.authClient, session: transport.session }, request: transport.status };
});
// Isolate the account file browser; CourseOwnedFilePicker still imports, checks and saves the selected file.
vi.mock("../files/MyFiles", () => ({ ExistingFilePicker: ({ choose, feedback }: { choose: (file: FileRow) => void; feedback: import("react").ReactNode }) => createElement("div", {}, feedback, createElement("button", { onClick: () => choose({ key: "course:material", id: "material", source: "course", kind: "file", name: "Workbook.zip", modifiedAt: "2026-10-31T00:00:00Z", createdAt: "2026-10-31T00:00:00Z", folderId: null, starred: false, revision: 1 }) }, "Use Workbook.zip")) }));
vi.mock("../uploads/transport", () => ({ putUploadPart: transport.part }));

const previous: CourseFile = { id: "previous", name: "Original.png", mime: "image/png", size: 5, state: "inspection_passed", inspectionState: "passed", createdAt: "2026-10-31T00:00:00Z", partCount: 1, partSize: 5 };
const replacement: CourseFile = { ...previous, id: "replacement", name: "New.png", state: "uploading", inspectionState: undefined };
let root: Root, container: HTMLDivElement, records: CourseFile[], prepared: Map<string, CourseFile>, completed: Map<string, CourseFile>;
const changed = vi.fn(), busy = vi.fn();
function Harness() {
  const [files, setFiles] = useState(records), [value, setValue] = useState(previous.id);
  return createElement(CourseMediaPicker, { courseId: "course", path: "thumbnailId", label: "Replace Thumbnail", kind: "image", files, value, change: id => { changed(id); setValue(id || ""); }, refresh: async () => setFiles(records), setBusy: busy });
}
function GalleryHarness({ initialIds = [] }: { initialIds?: string[] }) {
  const [files, setFiles] = useState(records), [ids, setIds] = useState(initialIds);
  return createElement(CourseImageGalleryEditor, { courseId: "course", ids, files, onChange: next => { changed(next); setIds(next); }, persist: async next => { setIds(next); }, refresh: async () => setFiles(records), setBusy: busy });
}
function FilesHarness() {
  const [files, setFiles] = useState(records), [data, setData] = useState<CourseData>({ schemaVersion: 2, materialIds: [], downloadIds: [], downloadNames: {}, outlineOrder: [], lessons: [], imageIds: [] } as unknown as CourseData);
  const change = (update: (value: CourseData) => CourseData) => setData(previous => { const next = update(previous); changed(next.materialIds); return next; });
  return createElement(CourseFiles, { courseId: "course", data, change, persist: async update => change(update), files, refresh: async () => setFiles(records), onBusy: busy });
}
async function choose(files = [new File(["bytes"], "New.png", { type: "image/png" })], singleton = true) {
  await act(async () => Array.from(container.querySelectorAll("button")).find(button => button.textContent === (singleton ? "Upload File(s)" : "Add Images"))!.click());
  const picker = uploadManager.getPicker("foundry", "owner")!;
  expect(picker.hint).toContain(singleton ? "The first file becomes the thumbnail" : "The first image is the thumbnail");
  let failure: unknown;
  await act(async () => { try { await picker.choose(files); } catch (cause) { failure = cause; } });
  return failure;
}
async function filesAction(label: string) {
  await act(async () => container.querySelector<HTMLButtonElement>(".course-files-add button")!.click());
  await act(async () => Array.from(container.querySelectorAll("button")).find(button => button.textContent === label)!.click());
}
async function inspect(id: string, status: Partial<CourseFile>) {
  await act(async () => {
    records = records.map(file => file.id === id ? { ...file, ...status } : file);
    const job = uploadManager.getSnapshot().find(job => (job.result as CourseFile | undefined)?.id === id)!;
    uploadManager.retry(job.id);
  });
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  uploadManager.clearSession("foundry"); uploadManager.close();
  records = [previous]; prepared = new Map(); completed = new Map(); changed.mockClear(); busy.mockClear();
  transport.session.mockReset().mockResolvedValue({ profileId: "owner" });
  transport.part.mockReset().mockResolvedValue("part-one");
  transport.status.mockReset().mockImplementation(async (path: string) => {
    const id = path.match(/\/(?:files\/course|courses\/files)\/([^/]+)/)?.[1], file = records.find(record => record.id === id);
    if (!file) throw new Error(`Unexpected inspection request: ${path}`);
    return file;
  });
  vi.spyOn(courseServices, "beginUpload").mockImplementation(async (_course, _client, file) => {
    const record = { ...replacement, id: file.name === "New.png" ? "replacement" : "extra", name: file.name };
    prepared.set(record.id, record); return record;
  });
  vi.spyOn(courseServices, "uploadPart").mockImplementation(async id => ({ url: `https://test.invalid/upload/${id}` }));
  vi.spyOn(courseServices, "completeUpload").mockImplementation(async id => {
    const file = completed.get(id) || { ...prepared.get(id)!, state: "inspecting" as const, inspectionState: "inspecting" as const };
    records = [...records.filter(record => record.id !== id), file]; return file;
  });
  vi.spyOn(courseServices, "removeFile").mockResolvedValue(undefined);
  vi.spyOn(courseServices, "importFile").mockImplementation(async (_course, _source, id) => records.find(file => file.id === id)!);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn((file: File) => `blob:${file.name}`), revokeObjectURL: vi.fn() }));
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(Harness))));
});
afterEach(async () => { await act(async () => { root.unmount(); uploadManager.clearSession("foundry"); uploadManager.close(); }); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("keeps the previous association through transfer and inspection, replacing only a passed image", async () => {
  await choose(); expect(changed).not.toHaveBeenCalled(); expect(container.querySelector("img")?.src).toContain("previous"); expect(container.textContent).toContain("Inspecting New.png");
  await inspect("replacement", { state: "inspection_passed", inspectionState: "passed" });
  expect(changed).toHaveBeenCalledExactlyOnceWith("replacement"); expect(container.querySelector("img")?.src).toBe("blob:New.png");
  expect(courseServices.removeFile).not.toHaveBeenCalled();
});
it("retries failed transfer without replacing the current media or duplicating the upload identity", async () => {
  transport.part.mockRejectedValueOnce(new TypeError("Network interrupted"));
  expect(await choose()).toBeInstanceOf(Error); expect(changed).not.toHaveBeenCalled(); expect(container.textContent).toContain("Network interrupted");
  await act(async () => Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Retry Upload")!.click());
  expect(courseServices.beginUpload).toHaveBeenCalledTimes(1); expect(courseServices.completeUpload).toHaveBeenCalledTimes(1); expect(changed).not.toHaveBeenCalled();
  await inspect("replacement", { state: "inspection_passed", inspectionState: "passed" }); expect(changed).toHaveBeenCalledExactlyOnceWith("replacement");
});
it("cancels inspection without deleting either the saved media or the uploaded file", async () => {
  await choose(); await act(async () => Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Cancel Upload")!.click());
  expect(courseServices.removeFile).not.toHaveBeenCalled(); expect(changed).not.toHaveBeenCalled(); expect(container.querySelector("img")?.src).toContain("previous");
  expect(uploadManager.getSnapshot()[0].status).toBe("Cancelled"); expect(records.some(file => file.id === "replacement")).toBe(true);
});
it("retains saved media when inspection detects a threat", async () => {
  await choose(); await inspect("replacement", { state: "threat_detected", inspectionState: "threat_detected", validationError: "The file is unsafe." });
  expect(changed).not.toHaveBeenCalled(); expect(container.textContent).toContain("The file is unsafe."); expect(container.querySelector("img")?.src).toContain("previous");
});
it("uploads every selected file, attaches only the first, and keeps earlier-finishing extras in the upload inventory", async () => {
  completed.set("extra", { ...previous, id: "extra", name: "Extra.png" });
  await choose([new File(["first"], "New.png", { type: "image/png" }), new File(["extra"], "Extra.png", { type: "image/png" })]);
  expect(courseServices.beginUpload).toHaveBeenCalledTimes(2); expect(changed).not.toHaveBeenCalled();
  const jobs = uploadManager.getSnapshot();
  expect(jobs.find(job => job.name === "New.png")?.destination).toMatchObject({ key: "course:course:thumbnailId", replace: true });
  expect(jobs.find(job => job.name === "Extra.png")).toMatchObject({ destination: { key: "course:course:files", replace: false }, consumed: true, status: "Uploaded" });
  await inspect("replacement", { state: "inspection_passed", inspectionState: "passed" });
  expect(changed).toHaveBeenCalledExactlyOnceWith("replacement"); expect(records.map(file => file.id)).toEqual(["previous", "replacement", "extra"]);
});
it("keeps successful extra files when the first file fails without using an extra as the thumbnail", async () => {
  completed.set("extra", { ...previous, id: "extra", name: "Extra.png" });
  transport.part.mockImplementation(async (url: string) => { if (url.endsWith("replacement")) throw new Error("First file failed"); return "part-one"; });
  const failure = await choose([new File(["first"], "New.png", { type: "image/png" }), new File(["extra"], "Extra.png", { type: "image/png" })]);
  expect(failure).toBeInstanceOf(Error); expect(String(failure)).toContain("Other files were kept"); expect(changed).not.toHaveBeenCalled();
  expect(records.some(file => file.id === "extra")).toBe(true); expect(container.querySelector("img")?.src).toContain("previous");
  expect(uploadManager.getSnapshot().map(job => job.status)).toEqual(["Failed", "Uploaded"]);
});
it("adds every passed gallery image in selection order even when the second file finishes first", async () => {
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(GalleryHarness, { initialIds: ["previous"] }))));
  completed.set("extra", { ...previous, id: "extra", name: "Extra.png" });
  await choose([new File(["first"], "New.png", { type: "image/png" }), new File(["extra"], "Extra.png", { type: "image/png" })], false);
  expect(changed).toHaveBeenLastCalledWith(["previous", "extra"]);
  await inspect("replacement", { state: "inspection_passed", inspectionState: "passed" });
  expect(changed).toHaveBeenLastCalledWith(["previous", "replacement", "extra"]);
  expect(uploadManager.getSnapshot().every(job => job.destination.key === "course:course:imageIds" && job.destination.replace === false && job.consumed)).toBe(true);
});
it("counts inspecting gallery images toward the ten-image limit before accepting another selection", async () => {
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(GalleryHarness, { initialIds: Array.from({ length: 9 }, (_, index) => `existing-${index}`) }))));
  await choose([new File(["first"], "New.png", { type: "image/png" })], false);
  expect(courseServices.beginUpload).toHaveBeenCalledTimes(1);
  const picker = uploadManager.getPicker("foundry", "owner")!;
  let failure: unknown;
  await act(async () => { try { await picker.choose([new File(["extra"], "Extra.png", { type: "image/png" })]); } catch (cause) { failure = cause; } });
  expect(String(failure)).toContain("Choose at most 0 more images"); expect(courseServices.beginUpload).toHaveBeenCalledTimes(1);
  expect(Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Add Images")?.disabled).toBe(true);
});

it("keeps promotional uploads out of Course Files until explicitly attached and removes only the attachment", async () => {
  records = [previous, { ...previous, id: "material", name: "Workbook.zip", mime: "application/zip" }];
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(FilesHarness))));
  expect(container.querySelector(".course-file-list")).toBeNull(); expect(container.textContent).toContain("No course files attached yet.");
  await filesAction("Attach Existing Upload");
  await act(async () => Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Use Workbook.zip")!.click());
  expect(courseServices.importFile).toHaveBeenCalledWith("course", "course", "material", expect.objectContaining({ application: "foundry", signal: expect.any(AbortSignal) }));
  expect(changed).toHaveBeenLastCalledWith(["material"]); expect(container.querySelector(".course-file-list")?.textContent).toContain("Workbook.zip");
  expect(container.querySelector(".course-file-list")?.textContent).not.toContain("Original.png");
  await act(async () => Array.from(container.querySelectorAll("button")).find(button => button.textContent === "Remove From Course")!.click());
  await act(async () => Array.from(container.querySelectorAll<HTMLButtonElement>("dialog button")).find(button => button.textContent === "Remove From Course")!.click());
  expect(changed).toHaveBeenLastCalledWith([]); expect(courseServices.removeFile).not.toHaveBeenCalled();
  expect(records.map(file => file.id)).toEqual(["previous", "material"]);
});
it("attaches all Course Files only after inspection and preserves batch selection order", async () => {
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(FilesHarness))));
  await filesAction("Upload From Device");
  const picker = uploadManager.getPicker("foundry", "owner")!;
  expect(picker.hint).toContain("uploaded, inspected and then attached to this course");
  await act(async () => picker.choose([new File(["first"], "New.png", { type: "image/png" }), new File(["extra"], "Extra.png", { type: "image/png" })]));
  expect(changed).not.toHaveBeenCalled(); expect(container.querySelector(".course-file-list")).toBeNull();
  expect(uploadManager.getSnapshot().every(job => job.destination.key === "course:course:downloadIds" && job.destination.replace === false && !job.consumed)).toBe(true);
  await inspect("extra", { state: "inspection_passed", inspectionState: "passed" });
  expect(changed).toHaveBeenLastCalledWith(["extra"]);
  await inspect("replacement", { state: "inspection_passed", inspectionState: "passed" });
  expect(changed).toHaveBeenLastCalledWith(["replacement", "extra"]);
  expect(Array.from(container.querySelectorAll(".course-file-heading strong")).map(link => link.textContent)).toEqual(["New.png", "Extra.png"]);
  expect(uploadManager.getSnapshot().every(job => job.consumed)).toBe(true);
});
it("does not attach Course Files that require review or fail inspection", async () => {
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(FilesHarness))));
  await filesAction("Upload From Device");
  await act(async () => uploadManager.getPicker("foundry", "owner")!.choose([new File(["file"], "New.png", { type: "image/png" })]));
  await inspect("replacement", { state: "review_required", inspectionState: "review_required", validationError: "Review this file." });
  expect(changed).not.toHaveBeenCalled(); expect(container.querySelector(".course-file-list")).toBeNull();
  expect(container.textContent).toContain("Review this file."); expect(records.some(file => file.id === "replacement")).toBe(true);
});
