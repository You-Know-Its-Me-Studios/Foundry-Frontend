// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
const news = vi.hoisted(() => ({ state: {} as any }));
vi.mock("../app/useNews", () => ({ useNews: () => news.state }));
import { HomeNews, NewsStory } from "./News";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const container = document.createElement("div");
document.body.append(container);
let root: ReturnType<typeof createRoot> | undefined;
afterEach(async () => {
  if (root) await act(() => root!.unmount());
  root = undefined;
});

it.each([
  [
    "chrome-developers",
    "Chrome for Developers",
    "Google",
    "CC BY 4.0",
    "by/4.0",
  ],
  ["web-dev", "web.dev", "Google", "CC BY 4.0", "by/4.0"],
  [
    "android-developers",
    "Android Developers Blog",
    "Android Open Source Project",
    "CC BY 2.5",
    "by/2.5",
  ],
  [
    "mozilla-hacks",
    "Mozilla Hacks",
    "Mozilla and Contributors",
    "CC BY-SA 3.0",
    "by-sa/3.0",
  ],
  ["libre-arts", "Libre Arts", "Libre Arts", "CC BY-SA 3.0", "by-sa/3.0"],
  ["tinqs", "Tinqs Studio", "Tinqs Studio", "CC BY 4.0", "by/4.0"],
])(
  "renders permitted attribution and text-only news from %s through the existing component",
  async (sourceId, publisher, attribution, label, licensePath) => {
    root = createRoot(container);
    const url = "https://publisher.example/original-article";
    await act(() =>
      root!.render(
        createElement(NewsStory, {
          featured: true,
          article: {
            id: `fixture-${sourceId}`,
            sourceId,
            publisher,
            title: "AI-Assisted Game Creation",
            url,
            publishedAt: "2026-10-27T12:00:00Z",
            topics: ["game-development"],
            author: "Article Author",
            excerpt: "A short permitted excerpt.",
            license: {
              attribution,
              attributionUrl: "https://publisher.example/license",
              label,
              url: `https://creativecommons.org/licenses/${licensePath}/`,
              modified: true,
              notice: "Required publisher attribution.",
            },
          },
        }),
      ),
    );
    expect(container.querySelector("img,figure")).toBeNull();
    expect(container.textContent).toContain(publisher);
    expect(container.textContent).toContain("Article Author");
    expect(container.textContent).toContain("Required publisher attribution.");
    expect(container.textContent).toContain("Excerpt Adapted");
    expect(container.querySelector("time")?.getAttribute("datetime")).toBe(
      "2026-10-27T12:00:00Z",
    );
    expect(container.querySelector("h3 a")?.getAttribute("href")).toBe(url);
    for (const anchor of container.querySelectorAll("a")) {
      expect(anchor.target).toBe("_blank");
      expect(anchor.rel).toBe("noopener noreferrer");
    }
  },
);

it("falls back to the same attributed text story when a reviewed image fails", async () => {
  root = createRoot(container);
  await act(() =>
    root!.render(
      createElement(NewsStory, {
        featured: true,
        article: {
          id: "reviewed",
          sourceId: "blender",
          publisher: "Blender Developer Blog",
          title: "Geometry Workflow",
          url: "https://code.blender.org/example/",
          publishedAt: "2026-10-20T12:00:00Z",
          topics: ["game-development"],
          excerpt: "A permitted short description.",
          image: {
            url: "https://code.blender.org/reviewed.png",
            alt: "Reviewed illustration",
            credit: "The Creator",
            licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
          },
        },
      }),
    ),
  );
  expect(container.querySelector("figure")).not.toBeNull();
  const story = container.querySelector("article")!;
  expect(story.children[0].tagName).toBe("FIGURE");
  expect(story.children[1].className).toBe("news-story-copy");
  expect(story.children[1].textContent).toContain("Geometry Workflow");
  expect(story.children[1].textContent).toContain("Blender Developer Blog");
  expect(container.querySelector("img")!.getAttribute("src")).toBe(
    "https://code.blender.org/reviewed.png",
  );
  await act(() =>
    container.querySelector("img")!.dispatchEvent(new Event("error")),
  );
  expect(container.querySelector("figure")).toBeNull();
  expect(container.querySelector("article")!.className).toContain(
    "news-story-text-only",
  );
  expect(container.textContent).toContain("Geometry Workflow");
  expect(container.textContent).toContain("Blender Developer Blog");
  expect(container.textContent).toContain("A permitted short description.");
  expect(container.querySelector(".news-story-copy")).not.toBeNull();
});

it("shows a home lead and two secondary stories while retaining its permitted image and licensing attribution", async () => {
  news.state = {
    loading: false,
    refresh: vi.fn(),
    data: {
      items: [0, 1, 2, 3].map((index) => ({
        id: `home-story-${index}`,
        sourceId: "blender",
        publisher: "Blender Developer Blog",
        title: `Story ${index}`,
        url: `https://code.blender.org/story-${index}/`,
        publishedAt: "2026-10-20T12:00:00Z",
        topics: ["game-development"],
        excerpt: "A permitted short description.",
        image: {
          url: "https://code.blender.org/reviewed.png",
          alt: "Reviewed illustration",
          credit: "The Creator",
          licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
        },
        license: {
          attribution: "Required Attribution",
          attributionUrl: "https://code.blender.org/",
          label: "CC BY-SA 3.0",
          url: "https://creativecommons.org/licenses/by-sa/3.0/",
          modified: true,
        },
      })),
    },
  };
  root = createRoot(container);
  await act(() =>
    root!.render(createElement(MemoryRouter, {}, createElement(HomeNews))),
  );
  expect(container.querySelectorAll("article")).toHaveLength(3);
  expect(container.querySelectorAll(".news-headlines article")).toHaveLength(2);
  expect(container.querySelectorAll("figure img")).toHaveLength(1);
  expect(container.querySelector("figcaption")?.textContent).toContain(
    "The Creator",
  );
  expect(container.textContent).toContain("Blender Developer Blog");
  expect(container.textContent).toContain("Required Attribution");
  expect(container.textContent).toContain("Excerpt Adapted");
  expect(container.textContent).not.toContain("Story 3");
  expect(container.querySelector('a[href="/news"]')).not.toBeNull();
});

it("distinguishes empty news from failed loading and retries the actual request", async () => {
  news.state = { loading: false, refresh: vi.fn(), data: { items: [] } };
  root = createRoot(container);
  await act(() =>
    root!.render(createElement(MemoryRouter, {}, createElement(HomeNews))),
  );
  expect(container.textContent).toContain("No recent stories to show.");
  news.state = { ...news.state, error: new Error("News could not load.") };
  await act(() =>
    root!.render(createElement(MemoryRouter, {}, createElement(HomeNews))),
  );
  expect(container.textContent).not.toContain("No recent stories");
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "News could not load.",
  );
  await act(() => container.querySelector("button")!.click());
  expect(news.state.refresh).toHaveBeenCalledOnce();
});
