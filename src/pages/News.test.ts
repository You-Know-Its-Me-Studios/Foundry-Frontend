// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";

vi.mock("../app/state", () => ({
  useApp: () => ({
    data: { session: { profileId: null } },
    account: null,
    application: "foundry",
    appLoading: false,
    resources: mocks.cache
  })
}));
vi.mock("../services", () => ({ expansionServices: {} }));
const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  cache: undefined as unknown as PageResourceCache
}));
vi.mock("../services/news", () => ({ newsService: { list: mocks.list } }));
import { News } from "./News";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.cache = new PageResourceCache();
  mocks.list.mockReset().mockResolvedValue({ items: [], page: 1, pageSize: 12, total: 0 });
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
async function render(path: string) {
  await act(async () =>
    root.render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(News)))
  );
}
function categoryButtons() {
  return Array.from(
    container.querySelectorAll<HTMLButtonElement>('[aria-label="News Topics"] button')
  );
}
it("offers only All and the two development categories, restoring a valid filter", async () => {
  await render("/news?topic=game-development&page=2");
  expect(categoryButtons().map(button => button.textContent)).toEqual([
    "All",
    "Game Development",
    "Software Development"
  ]);
  expect(categoryButtons()[1].getAttribute("aria-pressed")).toBe("true");
  expect(mocks.list).toHaveBeenCalledWith(["game-development"], 2);
});
it.each(["ai-news", "tools-models"])(
  "shows an invalid-filter error for retired %s and recovers through All",
  async topic => {
    await render(`/news?topic=${topic}`);
    expect(mocks.list).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Choose a supported news category."
    );
    expect(categoryButtons().every(button => button.getAttribute("aria-pressed") === "false")).toBe(
      true
    );
    const reset = Array.from(container.querySelectorAll("button")).find(
      button => button.textContent === "View All News"
    )!;
    await act(async () => reset.click());
    expect(mocks.list).toHaveBeenCalledWith([], 1);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(categoryButtons()[0].getAttribute("aria-pressed")).toBe("true");
  }
);
it("recovers a mixed valid/invalid URL by selecting the clicked category rather than All", async () => {
  await render("/news?topic=game-development&topic=ai-news");
  expect(mocks.list).not.toHaveBeenCalled();
  await act(async () => categoryButtons()[1].click());
  expect(mocks.list).toHaveBeenCalledWith(["game-development"], 1);
  expect(categoryButtons()[1].getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelector('[role="alert"]')).toBeNull();
});

it("keeps loaded stories visible when an ordinary background refresh fails", async () => {
  mocks.list
    .mockResolvedValueOnce({
      items: [
        {
          id: "retained",
          sourceId: "source",
          publisher: "Publisher",
          title: "Previously loaded story",
          url: "https://example.test/story",
          publishedAt: "2026-11-01T12:00:00Z",
          topics: ["game-development"]
        }
      ],
      page: 1,
      pageSize: 12,
      total: 1
    })
    .mockRejectedValue(new Error("News refresh failed."));
  await render("/news");
  expect(container.textContent).toContain("Previously loaded story");
  await act(async () => mocks.cache.get("news::1:false").refresh());
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("News refresh failed.");
  expect(container.textContent).toContain("Previously loaded story");
  expect(container.textContent).not.toContain("No News Yet");
});
