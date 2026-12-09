// @vitest-environment jsdom
import { StrictMode, act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";
import type { Briefing, Community } from "./api";

const mocks = vi.hoisted(() => ({
  resources: null as unknown as PageResourceCache,
  startBriefingVisit: vi.fn(),
  briefing: vi.fn(),
  boardList: vi.fn()
}));

vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => ({
    resources: mocks.resources,
    data: { session: { profileId: "me" } }
  })
}));

vi.mock("./api", async importOriginal => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    alloyApi: {
      ...actual.alloyApi,
      startBriefingVisit: mocks.startBriefingVisit,
      briefing: mocks.briefing
    }
  };
});

vi.mock("./boardApi", async importOriginal => {
  const actual = await importOriginal<typeof import("./boardApi")>();
  return {
    ...actual,
    boardApi: {
      ...actual.boardApi,
      list: mocks.boardList
    }
  };
});

import { HubBriefing } from "./Briefing";

const community: Community = {
  id: "hub-1",
  name: "Signal Forge",
  description: "Shared build review hub.",
  visibility: "private",
  ownerId: "me",
  roles: [],
  joined: true
};

const populatedBriefing: Briefing = {
  visit: { id: "visit-1", since: "2026-12-08T12:00:00Z", through: "2026-12-08T12:05:00Z" },
  people: [{ id: "me", name: "Morgan Lee" }],
  sections: {
    problems: [],
    work: [],
    catchUp: [
      {
        id: "entry-1",
        kind: "decision",
        title: "Shipped shader pipeline v2",
        excerpt: "Verified on mobile and desktop.",
        href: "/alloy/messages/room-1",
        authorId: "me",
        at: "2026-12-08T12:03:00Z"
      }
    ],
    discussions: [],
    decisions: []
  }
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.resources = new PageResourceCache();
  mocks.startBriefingVisit.mockReset();
  mocks.briefing.mockReset();
  mocks.boardList.mockReset().mockResolvedValue({
    columns: {
      backlog: { items: [], total: 0 },
      todo: { items: [], total: 0 },
      in_progress: { items: [], total: 0 },
      review: { items: [], total: 0 },
      done: { items: [], total: 0 }
    },
    people: [],
    rooms: []
  });
  container = document.createElement("div");
  container.className = "alloy-app";
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

it("loads Catch Up under StrictMode and concurrent invalidation without surfacing an abort error banner", async () => {
  let resolveVisit!: () => void;
  mocks.startBriefingVisit.mockImplementation(
    (_id: string, _visitId: string, signal?: AbortSignal) =>
      new Promise<void>((resolve, reject) => {
        signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError"))
        );
        resolveVisit = () => resolve();
      })
  );
  mocks.briefing.mockResolvedValue(populatedBriefing);

  await act(async () => {
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(
          MemoryRouter,
          null,
          createElement(HubBriefing, {
            community,
            controls: null,
            purpose: "Core engine",
            visitId: "visit-1"
          })
        )
      )
    );
  });

  // Trigger a hub resource invalidation mid-visit to simulate a live refresh racing initial mount.
  await act(async () => {
    void mocks.resources.invalidate(key => key.startsWith("briefing-catchup:"));
    resolveVisit();
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(mocks.startBriefingVisit).toHaveBeenCalledTimes(1);
  expect(container.textContent).not.toContain("Catch Up Is Unavailable");
  expect(container.textContent).not.toContain("The request was interrupted");
  expect(container.textContent).toContain("Shipped shader pipeline v2");
});
