// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  annotate: vi.fn(async () => ({})),
  create: vi.fn(),
  refresh: vi.fn(async () => {}),
  receiptStatus: undefined as any,
  person: { id: "author", name: "Author" },
  artifact: {
    id: "work",
    conversationId: "room",
    title: "Garden save compatibility",
    kind: "text",
    ownerId: "author",
    latestVersion: 2,
    intent: "feedback",
    createdAt: "2026-11-01T10:00:00Z"
  },
  versions: [
    {
      id: "v1",
      artifactId: "work",
      version: 1,
      text: "Earlier first line\nEarlier second line",
      notes: "First iteration",
      authorId: "author",
      createdAt: "2026-11-01T10:00:00Z"
    },
    {
      id: "v2",
      artifactId: "work",
      version: 2,
      text: "Current first line\nCurrent second line",
      notes: "Preserved identifiers",
      authorId: "author",
      createdAt: "2026-11-03T10:00:00Z"
    }
  ],
  annotations: [
    {
      id: "a1",
      artifactId: "work",
      versionId: "v1",
      authorId: "author",
      body: "Earlier iteration observation",
      anchor: { kind: "text", startLine: 1, endLine: 1 },
      createdAt: "2026-11-01T10:10:00Z"
    },
    {
      id: "a2",
      artifactId: "work",
      versionId: "v2",
      authorId: "author",
      body: "Current iteration observation",
      anchor: { kind: "text", startLine: 2, endLine: 2 },
      createdAt: "2026-11-03T10:10:00Z"
    }
  ]
}));
vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => ({
    application: "alloy",
    data: { session: { profileId: "author" }, media: [] },
    services: { media: { url: vi.fn() } }
  }),
  usePerson: () => mocks.person
}));
vi.mock("../app/useSessionSelection", async () => {
  const { useState } = await import("react");
  return { useSessionSelection: (_key: string, initial: unknown) => useState(initial) };
});
vi.mock("../uploads/hooks", () => ({
  useUploadDestination: () => vi.fn(),
  useUploadPicker: () => vi.fn(),
  useUploads: () => undefined,
  selectUploadFiles: vi.fn()
}));
vi.mock("../files/MyFiles", () => ({ ExistingFilePicker: () => null }));
vi.mock("./api", () => ({
  alloyApi: { annotate: mocks.annotate, createArtifact: mocks.create, artifact: vi.fn() }
}));
vi.mock("./state", () => ({
  useAlloy: () => ({
    home: { communities: [{ id: "hub", name: "Fixture Hub" }], conversations: [] }
  }),
  useTaskScope: () => () => true,
  humanDate: (value: string) => value.slice(0, 10),
  errorText: (error: Error) => error.message,
  useResource: (_load: unknown, key: string) => ({
    data: key.startsWith("media-url:")
      ? undefined
      : key.startsWith("receipt:")
        ? mocks.receiptStatus
        : { artifact: mocks.artifact, versions: mocks.versions, annotations: mocks.annotations },
    loading: false,
    refresh: mocks.refresh
  }),
  useAction: (after?: () => Promise<void>) => ({
    pending: false,
    error: "",
    clearError: vi.fn(),
    run: async (operation: () => Promise<unknown>) => {
      await operation();
      await after?.();
    }
  })
}));
import { ArtifactCreator, HubWorkbenchCollection, Worktable } from "./Worktable";
let root: Root, container: HTMLDivElement, search: string;
function Location() {
  search = useLocation().search;
  return null;
}
const conversation = {
  id: "room",
  kind: "room" as const,
  subject: "review-room",
  communityId: "hub",
  participantIds: [],
  readAt: {},
  unread: 0,
  permissions: { read: true, send: true }
};
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mocks.annotate.mockClear();
  mocks.receiptStatus = undefined;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});
async function mount(path = "/alloy/messages/room?artifact=work&iteration=v2", canSend = true) {
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <div className="alloy-app">
          <Worktable
            id="work"
            conversation={{
              ...conversation,
              permissions: { ...conversation.permissions, send: canSend }
            }}
            members={[mocks.person]}
            close={vi.fn()}
          />
        </div>
      </MemoryRouter>
    )
  );
}
async function input(element: HTMLTextAreaElement, text: string) {
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
      element,
      text
    );
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
it("shows and writes observations only for the displayed exact iteration", async () => {
  await mount();
  expect(container.textContent).toContain("Current iteration observation");
  expect(container.textContent).not.toContain("Earlier iteration observation");
  await act(() =>
    container
      .querySelector<HTMLButtonElement>('[aria-label="Add an observation on line 2"]')!
      .click()
  );
  await input(container.querySelector(".alloy-annotation-form textarea")!, "Check the second line");
  await act(async () => {
    container
      .querySelector(".alloy-annotation-form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
  expect(mocks.annotate).toHaveBeenCalledWith("work", {
    versionId: "v2",
    body: "Check the second line",
    anchor: { kind: "text", startLine: 2, endLine: 2 }
  });
});
it("clears stale line selection and input when changing the displayed iteration", async () => {
  await mount();
  await act(() =>
    container
      .querySelector<HTMLButtonElement>('[aria-label="Add an observation on line 2"]')!
      .click()
  );
  await input(
    container.querySelector(".alloy-annotation-form textarea")!,
    "Unsubmitted current-iteration text"
  );
  await act(() =>
    container.querySelector<HTMLButtonElement>('[aria-label="Displayed Iteration"]')!.click()
  );
  await act(() =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(option => option.textContent === "Iteration 1")!
      .click()
  );
  expect(search).toContain("iteration=v1");
  expect(container.textContent).toContain("Earlier iteration observation");
  expect(container.textContent).not.toContain("Current iteration observation");
  expect(container.querySelector(".alloy-text-preview .selected")).toBeNull();
  expect(
    container.querySelector<HTMLTextAreaElement>(".alloy-annotation-form textarea")!.value
  ).toBe("");
});
it("keeps comparison choices in the URL and returns to the full-width contribution", async () => {
  await mount();
  await act(() =>
    [...container.querySelectorAll<HTMLButtonElement>("button")]
      .find(button => button.textContent === "Compare")!
      .click()
  );
  expect(search).toContain("compare=v1");
  // The two iterations are shown as one line-by-line comparison.
  expect(
    container.querySelector("[role=table][aria-label='Iteration 1 compared with Iteration 2']")
  ).not.toBeNull();
  expect(container.querySelectorAll(".alloy-text-comparison .alloy-text-preview")).toHaveLength(0);
  expect(container.textContent).toContain("Current iteration observation");
  await act(() =>
    [...container.querySelectorAll<HTMLButtonElement>("button")]
      .find(button => button.textContent === "Back to Contribution")!
      .click()
  );
  expect(search).not.toContain("compare=");
  expect(container.querySelector("[role=table]")).toBeNull();
  expect(container.querySelectorAll(".alloy-text-comparison .alloy-text-preview")).toHaveLength(1);
});
it("does not expose iteration creation or observation mutation without permission", async () => {
  await mount("/alloy/messages/room?artifact=work&version=new", false);
  expect(container.textContent).toContain(
    "You do not have permission to publish a new iteration here."
  );
  expect(container.querySelector("form")).toBeNull();
  expect(mocks.annotate).not.toHaveBeenCalled();
});
it("uses the full-page creator and type-appropriate editor without requiring a file for Writing", async () => {
  await act(() =>
    root.render(
      <MemoryRouter>
        <div className="alloy-app">
          <ArtifactCreator
            conversationId="room"
            anchor={null}
            open
            initialKind="text"
            roomName="review-room"
            close={vi.fn()}
            done={vi.fn()}
          />
        </div>
      </MemoryRouter>
    )
  );
  expect(container.querySelector(".alloy-contribution-editor h1")?.textContent).toBe(
    "Add to Workbench"
  );
  expect(container.textContent).toContain("Sharing in #review-room");
  expect(container.querySelector('input[type="file"]')).toBeNull();
  expect(container.querySelector("dialog")).toBeNull();
  expect(container.querySelector("textarea[required]")).not.toBeNull();
});
it("keeps a manual contribution type until the requested initial type changes", async () => {
  const renderCreator = (initialKind: "text" | "code") =>
    root.render(
      <MemoryRouter>
        <div className="alloy-app">
          <ArtifactCreator
            conversationId="room"
            anchor={null}
            open
            initialKind={initialKind}
            roomName="review-room"
            close={vi.fn()}
            done={vi.fn()}
          />
        </div>
      </MemoryRouter>
    );
  await act(() => renderCreator("text"));
  const select = container.querySelector<HTMLButtonElement>(
    ".alloy-contribution-fields [role=combobox]"
  )!;
  await act(() => select.click());
  await act(() =>
    [...document.querySelectorAll<HTMLElement>("[role=option]")]
      .find(option => option.textContent === "Image or Spritesheet")!
      .click()
  );
  expect(select.textContent).toContain("Image");
  await act(() => renderCreator("text"));
  expect(select.textContent).toContain("Image");
  await act(() => renderCreator("code"));
  expect(select.textContent).toContain("Code");
});

it("keeps Accept Iteration strictly conditional via Acceptance Receipt ACLs and opens Portfolio Use dialog", async () => {
  mocks.receiptStatus = {
    available: true,
    projectName: "Moss & Mechanics",
    viewer: "owner",
    canAccept: false,
    reason: "You cannot accept your own iteration.",
    portfolioUse: "Portfolio display allowed."
  };
  await mount();
  expect(
    [...container.querySelectorAll<HTMLButtonElement>(".alloy-worktable-bar button")].find(
      button => button.textContent?.includes("Accept Iteration")
    )
  ).toBeUndefined();

  mocks.receiptStatus = {
    available: true,
    projectName: "Moss & Mechanics",
    viewer: "owner",
    canAccept: true,
    portfolioUse: "Contributor may show work after launch."
  };
  await mount();
  const acceptButton = [
    ...container.querySelectorAll<HTMLButtonElement>(".alloy-worktable-bar button")
  ].find(button => button.textContent?.includes("Accept Iteration"))!;
  expect(acceptButton).toBeDefined();
  // jsdom lacks showModal on HTMLDialogElement unless stubbed.
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.removeAttribute("open");
  };
  await act(() => acceptButton.click());
  expect(document.body.textContent).toContain("Agreed Portfolio Use");
  expect(document.body.textContent).toContain("Contributor may show work after launch.");
});

it("defaults HubWorkbenchCollection to a Visual Studio Card Grid with Grid/Table toggle, Accepted badge, and kind filter", async () => {
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={["/alloy/communities/hub?view=work"]}>
        <Location />
        <div className="alloy-app">
          <HubWorkbenchCollection
            communityId="hub"
            hubName="Moss & Mechanics"
            joined
            rooms={[conversation]}
            people={[mocks.person]}
            artifacts={[
              {
                id: "a1",
                conversationId: "room",
                title: "Key Art Lighting Pass",
                kind: "image",
                intent: "ready-review",
                ownerId: "author",
                latestVersion: 2,
                createdAt: "2026-11-01T10:00:00Z",
                observationCount: 3,
                accepted: true
              }
            ]}
          />
        </div>
      </MemoryRouter>
    )
  );
  expect(container.querySelector(".alloy-workbench-grid")).not.toBeNull();
  expect(container.querySelector(".alloy-work-card-accepted")?.textContent).toContain("Accepted");
  expect(container.querySelector(".alloy-contribution-table")).toBeNull();
  const tableToggle = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    button => button.textContent === "Table"
  )!;
  await act(() => tableToggle.click());
  expect(container.querySelector(".alloy-contribution-table")).not.toBeNull();
  expect(container.querySelector(".alloy-accepted-pill")?.textContent).toContain("Accepted");
  const kindTrigger = container.querySelector<HTMLButtonElement>('[aria-label="Filter by Type"]')!;
  await act(() => kindTrigger.click());
  await act(() =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(option => option.textContent === "3D Model")!
      .click()
  );
  expect(search).toContain("kind=model");
});
