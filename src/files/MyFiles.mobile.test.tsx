// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: {} as any,
  page: {} as any,
  change: vi.fn(async () => ({})),
  refresh: vi.fn(async () => {})
}));
vi.mock("../app/state", async () => ({
  useApp: () => mocks.app,
  useTask: () => ({ pending: false, run: async (task: () => Promise<unknown>) => task() }),
  AppContext: (await import("react")).createContext(null)
}));
vi.mock("../app/useResource", () => ({
  useResource: () => ({
    data: mocks.page,
    loading: false,
    refresh: mocks.refresh
  })
}));
vi.mock("../uploads/hooks", () => ({ useUploadPicker: () => vi.fn() }));
vi.mock("../uploads/UploadManager", () => ({
  UploadButton: () => null,
  fileSize: (size: number) => `${size} B`
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<object>()),
  applicationProfile: () => "me"
}));
vi.mock("../components/MembershipTools", () => ({ UsageWarnings: () => null }));
vi.mock("../components/UsageWarnings", () => ({ UsageWarnings: () => null }));
vi.mock("./StorageRetention", () => ({ StorageRetention: () => null }));
vi.mock("../components/ui/core", () => ({
  RequireSession: ({ children }: { children: ReactNode }) => children,
  Modal: ({ children }: { children: ReactNode }) => children
}));
vi.mock("../components/ui/errors", () => ({
  ErrorBox: ({ error }: { error?: Error }) => (error ? <p role="alert">{error.message}</p> : null)
}));
vi.mock("../components/ui", () => ({
  RequireSession: ({ children }: { children: ReactNode }) => children,
  Field: ({ children }: { children: ReactNode }) => children,
  Modal: ({ children }: { children: ReactNode }) => children,
  ErrorBox: ({ error }: { error?: Error }) => (error ? <p role="alert">{error.message}</p> : null)
}));
vi.mock("./api", () => ({
  fileApi: {
    change: mocks.change,
    keep: mocks.change,
    open: vi.fn(async () => {}),
    content: () => "/authorized-file-content"
  }
}));
import { MyFiles } from "./MyFiles";

let root: Root, container: HTMLDivElement, narrow: boolean, listeners: Set<() => void>;
const selections = new Map<string, unknown>();
const file = {
  key: "media:file",
  id: "file",
  source: "media",
  kind: "file",
  name: "A long descriptive diagram.png",
  mime: "image/png",
  size: 1024,
  state: "stored",
  modifiedAt: "2026-11-01T12:00:00Z",
  createdAt: "2026-10-30T12:00:00Z",
  folderId: null,
  keep: false,
  revision: 4
};
const folder = {
  ...file,
  key: "folder:reference",
  id: "reference",
  source: "folder",
  kind: "folder",
  name: "Reference"
};
function Location() {
  const location = useLocation();
  return <output>{location.pathname + location.search}</output>;
}
async function mount() {
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={["/workspace/files?search=diagram&page=2"]}>
        <MyFiles />
        <Location />
      </MemoryRouter>
    )
  );
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  narrow = true;
  listeners = new Set();
  selections.clear();
  mocks.app = {
    application: "foundry",
    data: {},
    services: {},
    resources: {
      epoch: 0,
      selection: (key: string, initial: unknown) =>
        selections.has(key) ? selections.get(key) : initial,
      select: (key: string, value: unknown) => selections.set(key, value),
      invalidate: () => {}
    }
  };
  mocks.page = {
    items: [file, folder],
    total: 55,
    page: 2,
    pageSize: 50,
    folder: null,
    breadcrumbs: []
  };
  mocks.change.mockReset().mockResolvedValue({});
  mocks.refresh.mockClear();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return narrow;
    },
    addEventListener: (_name: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_name: string, listener: () => void) => listeners.delete(listener)
  }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("uses compact authorized file cards and keeps folder, sort and view navigation in the existing query", async () => {
  await mount();
  expect(container.querySelectorAll(".my-files-mobile-cards > li")).toHaveLength(2);
  expect(container.querySelector("table")).toBeNull();
  expect(container.querySelector(".my-files-sidebar")).toBeNull();
  const sort = container.querySelector<HTMLSelectElement>(".my-files-mobile-list-controls select")!;
  await act(() => {
    sort.value = "modified:desc";
    sort.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.querySelector("output")?.textContent).toContain("sort=modified&direction=desc");
  expect(container.querySelector("output")?.textContent).not.toContain("page=2");
  const openFolder = [
    ...container.querySelectorAll<HTMLButtonElement>(".my-files-mobile-open")
  ].find(button => button.textContent?.includes("Reference"))!;
  await act(() => openFolder.click());
  expect(container.querySelector("output")?.textContent).toContain("folder=reference");
  expect(container.querySelector("output")?.textContent).not.toContain("search=");
  const view = container.querySelector<HTMLSelectElement>(".my-files-mobile-locations select")!;
  await act(() => {
    view.value = "kept";
    view.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.querySelector("output")?.textContent).toContain("view=kept");
  expect(container.querySelector("output")?.textContent).not.toContain("folder=");
});

it("keeps selection and the saved desktop grid preference through breakpoint transitions", async () => {
  selections.set("file-layout", true);
  await mount();
  const checkbox = container.querySelector<HTMLInputElement>(
    '[aria-label="Select A long descriptive diagram.png"]'
  )!;
  await act(() => checkbox.click());
  expect(container.querySelector(".my-files-bulk")?.textContent).toContain("1 Selected");
  await act(() => {
    narrow = false;
    listeners.forEach(listener => listener());
  });
  expect(container.querySelector(".my-files-mobile-cards")).toBeNull();
  expect(container.querySelector(".my-files-grid-table")).not.toBeNull();
  expect(
    container.querySelector<HTMLInputElement>(
      '[aria-label="Select A long descriptive diagram.png"]'
    )?.checked
  ).toBe(true);
  expect(selections.get("file-layout")).toBe(true);
});

it("uses the same revision-bound bulk action and preserves errors instead of claiming a failed action saved", async () => {
  await mount();
  await act(() =>
    container.querySelector<HTMLInputElement>('[aria-label="Select This Page"]')!.click()
  );
  mocks.change.mockRejectedValueOnce(new Error("The files changed. Refresh and retry."));
  const keep = [...container.querySelectorAll<HTMLButtonElement>(".my-files-bulk button")].find(
    button => button.textContent === "Keep"
  )!;
  await act(() => keep.click());
  // Folders have no storage of their own, so only files are kept.
  expect(mocks.change).toHaveBeenCalledWith([file], true);
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("The files changed.");
  expect(container.querySelector(".my-files-bulk")?.textContent).toContain("2 Selected");
});

it("dismisses file actions with Escape and returns focus to the same file's summary", async () => {
  await mount();
  const menu = container.querySelector<HTMLDetailsElement>(".my-files-row-menu")!;
  await act(() => {
    menu.open = true;
    menu.dispatchEvent(new Event("toggle"));
  });
  await act(() =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(menu.open).toBe(false);
  expect(document.activeElement).toBe(menu.querySelector("summary"));
});

it("opens one contextual details pane beside the file list that releases its column when closed", async () => {
  narrow = false;
  await mount();
  expect(container.querySelector(".my-files-views")).not.toBeNull();
  expect(container.querySelector(".my-files-sidebar")).toBeNull();
  expect(container.querySelector(".my-files-details")).toBeNull();
  const open = [...container.querySelectorAll<HTMLButtonElement>(".my-files-name > button")].find(
    button => button.textContent?.includes(file.name)
  )!;
  await act(() => {
    open.focus();
    open.click();
  });
  expect(container.querySelector(".my-files-details h3")?.textContent).toBe(file.name);
  expect(container.querySelector(".my-files")?.classList.contains("has-file-details")).toBe(true);
  expect(container.querySelectorAll(".my-files-table th")).toHaveLength(6);
  // Opening a file's details leaves the selection, and its toolbar, as they were.
  expect(
    container.querySelector<HTMLInputElement>(`[aria-label="Select ${file.name}"]`)?.checked
  ).toBe(false);
  await act(() =>
    container.querySelector<HTMLButtonElement>('[aria-label="Close File Details"]')!.click()
  );
  expect(container.querySelector(".my-files-details")).toBeNull();
  expect(container.querySelector(".my-files")?.classList.contains("has-file-details")).toBe(false);
});

it("makes narrow details a labelled dialog and clears the underlying inert state on dismissal", async () => {
  await mount();
  const open = [...container.querySelectorAll<HTMLButtonElement>(".my-files-mobile-open")].find(
    button => button.textContent?.includes(file.name)
  )!;
  await act(() => {
    open.focus();
    open.click();
  });
  expect(
    container.querySelector('.my-files-details[role="dialog"][aria-modal="true"]')
  ).not.toBeNull();
  expect(container.querySelector(".my-files-main")?.hasAttribute("inert")).toBe(true);
  await act(() =>
    container
      .querySelector(".my-files-details")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(container.querySelector(".my-files-details")).toBeNull();
  expect(container.querySelector(".my-files-main")?.hasAttribute("inert")).toBe(false);
});

it("shows a bounded contextual image-preview retry without removing the authorized Download action", async () => {
  narrow = false;
  await mount();
  const open = [...container.querySelectorAll<HTMLButtonElement>(".my-files-name > button")].find(
    button => button.textContent?.includes(file.name)
  )!;
  await act(() => open.click());
  for (let attempt = 0; attempt < 3; attempt++) {
    await act(() =>
      container.querySelector(".my-files-details img")!.dispatchEvent(new Event("error"))
    );
    expect(container.querySelector(".my-files-preview-unavailable")?.textContent).toContain(
      "Preview couldn't load"
    );
    expect(
      container.querySelector<HTMLAnchorElement>(".my-files-detail-download")?.getAttribute("href")
    ).toBe("/authorized-file-content");
    const retry = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      button => button.textContent === "Retry Preview"
    )!;
    if (attempt < 2) {
      expect(retry.disabled).toBe(false);
      await act(() => retry.click());
    } else expect(retry.disabled).toBe(true);
  }
});
