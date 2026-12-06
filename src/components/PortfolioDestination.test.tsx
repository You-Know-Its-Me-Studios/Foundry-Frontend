// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { PageResourceCache } from "../app/resources";
import { emptyPublicView } from "../app/publicSnapshot";
import { ServiceError } from "../domain/models";
import {
  portfolioDestination,
  type PortfolioDestinationState
} from "../services/portfolioDestination";
import { PortfolioDestination } from "./PortfolioDestination";

let root: Root,
  host: HTMLDivElement,
  router: ReturnType<typeof createMemoryRouter>,
  cache: PageResourceCache;
const button = (text: string) =>
  Array.from(host.querySelectorAll("button")).find(item => item.textContent === text)!;
const initial = (): PortfolioDestinationState => ({
  selection: null,
  revision: 0,
  externalUrl: "https://old.example/work",
  selectionRequired: true,
  resolved: {
    mode: "profile",
    profileId: "owner",
    url: "/people/owner",
    selectionRequired: true
  },
  candidates: [
    {
      id: "first",
      title: "First Retained Record",
      state: "published",
      visibility: "public"
    },
    {
      id: "second",
      title: "Second Retained Record",
      state: "published",
      visibility: "public"
    }
  ],
  total: 2,
  page: 1,
  pageSize: 20
});
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    }
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  cache = new PageResourceCache();
});
afterEach(async () => {
  await act(async () => root.unmount());
  router?.dispose();
  host.remove();
  vi.restoreAllMocks();
});
async function render() {
  const data = emptyPublicView();
  data.session.profileId = "owner";
  data.profiles = [{ id: "owner", name: "Owner" } as never];
  const app = {
    data,
    resources: cache,
    application: "foundry",
    appLoading: false,
    act: async (task: () => Promise<unknown>) => task()
  };
  router = createMemoryRouter(
    [
      {
        path: "/workspace/publishing",
        element: createElement(PortfolioDestination)
      }
    ],
    { initialEntries: ["/workspace/publishing"] }
  );
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: app as never },
        createElement(RouterProvider, { router })
      )
    )
  );
}
async function chooseExternal(url: string) {
  await act(async () => {
    const select = host.querySelector("select")!;
    select.value = "external";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await act(async () => {
    const input = host.querySelector<HTMLInputElement>('input[type="url"]')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, url);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("leaves an ambiguous legacy destination unselected and retains every candidate", async () => {
  vi.spyOn(portfolioDestination, "owner").mockResolvedValue(initial());
  await render();
  expect(host.querySelector("select")?.value).toBe("");
  expect(host.textContent).toContain("Nothing else will be deleted.");
  expect(host.querySelector('a[href="/workspace/portfolio/new"]')).toBeNull();
});

it("preserves a dirty external choice across refresh/conflict and adopts the current revision only after deliberate reload", async () => {
  let current = initial();
  vi.spyOn(portfolioDestination, "owner").mockImplementation(async () => current);
  const save = vi
    .spyOn(portfolioDestination, "choose")
    .mockRejectedValue(new ServiceError("CONFLICT", "The saved destination changed."));
  await render();
  await chooseExternal("https://my-unsaved.example/work");
  current = {
    ...initial(),
    revision: 1,
    externalUrl: "https://other-tab.example/work",
    selection: {
      mode: "external",
      revision: 1,
      updatedAt: "2026-11-03T00:00:00Z"
    },
    selectionRequired: false,
    resolved: {
      mode: "external",
      profileId: "owner",
      url: "https://other-tab.example/work",
      selectionRequired: false
    }
  };
  await act(async () => cache.get("portfolio:destination:owner:owner:1").refresh());
  expect(host.querySelector<HTMLInputElement>('input[type="url"]')?.value).toBe(
    "https://my-unsaved.example/work"
  );
  await act(async () => button("Save Portfolio Destination").click());
  expect(save).toHaveBeenCalledWith({
    expectedRevision: 0,
    mode: "external",
    externalUrl: "https://my-unsaved.example/work"
  });
  expect(host.textContent).not.toContain("Portfolio Destination Saved");
  await act(async () => button("Review Saved Destination").click());
  expect(host.querySelector<HTMLInputElement>('input[type="url"]')?.value).toBe(
    "https://my-unsaved.example/work"
  );
  await act(async () => button("Reload Saved Destination").click());
  expect(host.querySelector<HTMLInputElement>('input[type="url"]')?.value).toBe(
    "https://other-tab.example/work"
  );
  await chooseExternal("https://deliberate-new.example/work");
  save.mockImplementation(async input => ({
    ...current,
    revision: 2,
    externalUrl: input.mode === "external" ? input.externalUrl : current.externalUrl
  }));
  await act(async () => button("Save Portfolio Destination").click());
  expect(save.mock.calls.at(-1)?.[0].expectedRevision).toBe(1);
  expect(host.textContent).toContain("Portfolio Destination Saved");
});

it("imports an external portfolio URL to create and activate a populated Foundry portfolio", async () => {
  const emptyExternal: PortfolioDestinationState = {
    selection: { mode: "external", revision: 1, updatedAt: "2026-12-06T00:00:00Z" },
    revision: 1,
    externalUrl: "https://you-know-its-me-studios.github.io/youknowitsmestudios/",
    selectionRequired: false,
    resolved: {
      mode: "external",
      profileId: "owner",
      url: "https://you-know-its-me-studios.github.io/youknowitsmestudios/",
      selectionRequired: false
    },
    candidates: [],
    total: 0,
    page: 1,
    pageSize: 20
  };
  vi.spyOn(portfolioDestination, "owner").mockResolvedValue(emptyExternal);
  const importer = vi.spyOn(portfolioDestination, "importExternal").mockResolvedValue({
    destination: {
      ...emptyExternal,
      revision: 2,
      selection: {
        mode: "foundry",
        portfolioId: "portfolios-imported-1",
        revision: 2,
        updatedAt: "2026-12-06T00:01:00Z"
      },
      resolved: {
        mode: "foundry",
        profileId: "owner",
        portfolioId: "portfolios-imported-1",
        url: "/people/owner/portfolio",
        selectionRequired: false
      },
      candidates: [
        {
          id: "portfolios-imported-1",
          title: "You Know Its Me Studios",
          state: "published",
          visibility: "public"
        }
      ],
      total: 1
    },
    portfolio: {
      id: "portfolios-imported-1",
      title: "You Know Its Me Studios",
      summary: "Independent software studio building thoughtful tools.",
      description: "Imported studio portfolio.",
      contactUrl: "https://you-know-its-me-studios.github.io/youknowitsmestudios/support/",
      state: "published",
      visibility: "public",
      theme: "editorial",
      selectedWorkIds: ["w-1", "w-2", "w-3"]
    },
    imported: {
      sourceUrl: "https://you-know-its-me-studios.github.io/youknowitsmestudios/",
      title: "You Know Its Me Studios",
      summary: "Independent software studio building thoughtful tools.",
      contactUrl: "https://you-know-its-me-studios.github.io/youknowitsmestudios/support/",
      workItemsAdded: 3,
      workItemsMatched: 0,
      totalWorkItems: 3,
      published: true,
      mode: "created"
    }
  });

  await render();
  await act(async () => button("Import & Create Foundry Portfolio").click());

  expect(importer).toHaveBeenCalledWith({
    externalUrl: "https://you-know-its-me-studios.github.io/youknowitsmestudios/",
    expectedRevision: 1,
    activate: true,
    publish: true
  });
  expect(host.textContent).toContain("Foundry portfolio created");
  expect(host.textContent).toContain("You Know Its Me Studios");
  expect(host.textContent).toContain("3 work items");
  expect(host.querySelector('a[href="/workspace/studio-tools?tab=portfolio"]')).toBeTruthy();
});
