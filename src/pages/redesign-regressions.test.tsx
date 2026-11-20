// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider, MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { AlloyAppearanceContext } from "../alloy/appearance";
import { Modal } from "../components/ui";
import { HomePeople } from "../home/HomeView";
import { FoundryTranscript } from "../components/FoundryTranscript";
import { CandidateNote } from "./MembershipWorkspace";
const mock = vi.hoisted(() => ({
  tool: vi.fn(),
  refresh: vi.fn(async () => {})
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: { items: [], total: 0 }, loading: false, refresh: mock.refresh }),
  expansionServices: {}
}));
vi.mock("../components/MembershipTools", async original => ({
  ...(await original<any>()),
  tool: mock.tool,
  useUpgradeDraft: () => {}
}));
let root: ReturnType<typeof createRoot>, host: HTMLDivElement;
const context: any = {
  application: "alloy",
  data: { session: { profileId: "actor" }, profiles: [], roles: [], media: [] },
  act: async (fn: any) => fn(),
  toast: () => {}
};
async function mount(element: any) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const router = createMemoryRouter([
    { path: "*", element: h(AppContext.Provider, { value: context }, element) }
  ]);
  await act(async () => root.render(h(RouterProvider, { router })));
}
async function click(label: string) {
  const b = [...host.querySelectorAll("button")].find(b => b.textContent?.trim() === label);
  expect(b, `button ${label}`).toBeTruthy();
  await act(async () => b!.click());
}
async function enter(control: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      control instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype,
      "value"
    )!.set!.call(control, value);
    control.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  host?.remove();
  mock.tool.mockReset();
});
it("renders explicit empty, loading, populated and retryable people states, including an empty collection", async () => {
  const retry = vi.fn();
  await mount(h(HomePeople, { state: { status: "empty" } }));
  expect(host.textContent).toContain("No public profiles");
  await act(async () =>
    root.render(h(MemoryRouter, {}, h(HomePeople, { state: { status: "loading" } })))
  );
  expect(host.querySelector('[role="status"]')?.textContent).toContain("Loading People");
  await act(async () =>
    root.render(h(MemoryRouter, {}, h(HomePeople, { state: { status: "error", retry } })))
  );
  await click("Retry People");
  expect(retry).toHaveBeenCalledOnce();
  await act(async () =>
    root.render(
      h(HomePeople, {
        state: {
          status: "populated",
          content: h("p", {}, "Authorized profile")
        }
      })
    )
  );
  expect(host.textContent).toBe("Authorized profile");
});
it("hydrates the initial people state without replacement or hydration errors", async () => {
  const element = h(MemoryRouter, {}, h(HomePeople, { state: { status: "loading" } }));
  host = document.createElement("div");
  host.innerHTML = renderToString(element);
  document.body.append(host);
  const original = host.firstChild,
    errors: any[] = [];
  await act(async () => {
    root = hydrateRoot(host, element, {
      onRecoverableError: error => errors.push(error)
    });
  });
  expect(host.firstChild).toBe(original);
  expect(errors).toEqual([]);
});
it("saves a private note against the selected candidate and retains it on failure", async () => {
  const row = {
    id: "note-one",
    personId: "person-one",
    person: { name: "Candidate One" },
    revision: 4,
    note: "Original"
  };
  await mount(h(CandidateNote, { project: "project-one", row, saved: mock.refresh }));
  await click("Edit private note");
  const input = host.querySelector("textarea")!;
  await enter(input, "Retained private edit");
  row.revision = 5;
  row.note = "Changed in another tab";
  mock.tool.mockRejectedValueOnce(new Error("Try again"));
  await act(async () =>
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
  expect(input.value).toBe("Retained private edit");
  expect(mock.tool).toHaveBeenCalledWith("/projects/project-one/shortlists", "POST", {
    personId: "person-one",
    note: "Retained private edit",
    revision: 4
  });
  expect(host.querySelector("form")?.getAttribute("aria-label")).toContain("Candidate One");
  await click("Cancel");
  await act(async () => {
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
  expect(host.querySelector("form")).toBeNull();
  expect(host.querySelector("button")).toBe(document.activeElement);
});
it("carries live Alloy appearance into a stable portaled dialog", async () => {
  const render = (textSize: "small" | "large", density: "compact" | "comfortable") =>
    h(
      AlloyAppearanceContext.Provider,
      { value: { textSize, density } },
      h(Modal, {
        title: "Rename",
        onClose: () => {},
        portal: true,
        children: h("input", { "aria-label": "Name" })
      })
    );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(h(AppContext.Provider, { value: context }, render("small", "compact")))
  );
  const dialog = document.querySelector("dialog")!;
  expect(dialog.dataset.fontScale).toBe("small");
  await act(async () =>
    root.render(h(AppContext.Provider, { value: context }, render("large", "comfortable")))
  );
  expect(document.querySelector("dialog")).toBe(dialog);
  expect(dialog.dataset).toMatchObject({
    fontScale: "large",
    density: "comfortable"
  });
});
it("groups chronological messages without disclosing removed attachments or generic panels", async () => {
  context.data.profiles = [{ id: "other", name: "Actual Participant" }];
  await mount(
    h(FoundryTranscript, {
      messages: [
        {
          id: "a",
          senderId: "other",
          createdAt: "2026-11-08T10:00:00Z",
          body: "First"
        },
        {
          id: "b",
          senderId: "other",
          createdAt: "2026-11-08T10:01:00Z",
          body: "Removed body",
          deletedAt: "2026-11-08T10:02:00Z",
          mediaIds: ["private"]
        }
      ]
    })
  );
  expect(host.querySelectorAll("article.panel")).toHaveLength(0);
  expect(host.querySelectorAll(".is-grouped")).toHaveLength(1);
  expect(host.textContent).toContain("Actual Participant");
  expect(host.textContent).toContain("Message removed");
  expect(host.textContent).not.toContain("Removed body");
  expect(host.querySelectorAll("time[datetime]")).toHaveLength(2);
});
